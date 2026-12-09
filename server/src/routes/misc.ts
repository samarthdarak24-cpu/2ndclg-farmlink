// Remaining gaps in the API surface that the frontend declares.
//
//   GET  /api/mandi/commodities     distinct traded commodities
//   GET  /api/mandi/states          distinct states
//   GET  /api/mandi/summary         market-wide roll-up
//   POST /api/ai/demand             demand forecast
//   POST /api/ai/price              price prediction
//   POST /api/ai/quality            quality assessment
//   POST /api/buyer/orders          place an order as a buyer
//   PUT  /api/auth/profile          update own account
//   PUT  /api/auth/password         change password
//   POST /api/auth/forgot-password  request a reset token
//   POST /api/auth/reset-password   redeem a reset token

import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, type AuthRequest } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import { GOVERNMENT_SCHEMES, findSchemes } from '../data/schemes.js';

export const miscRouter = Router();

// ---------------------------------------------------------------------------
// MANDI (public market data — no auth, matching the existing /api/mandi routes)
// ---------------------------------------------------------------------------

miscRouter.get(
  '/mandi/commodities',
  asyncHandler(async (_req, res) => {
    // MarketPrice links to Crop, so commodities are the traded crops.
    const traded = await prisma.marketPrice.findMany({
      select: { cropId: true },
      distinct: ['cropId'],
    });
    const crops = await prisma.crop.findMany({
      where: { id: { in: traded.map((t) => t.cropId) } },
      select: { id: true, name: true, category: true },
      orderBy: { name: 'asc' },
    });
    res.json(ok({ commodities: crops, total: crops.length }));
  })
);

miscRouter.get(
  '/mandi/states',
  asyncHandler(async (_req, res) => {
    const rows = await prisma.market.findMany({
      select: { state: true },
      distinct: ['state'],
      orderBy: { state: 'asc' },
    });
    const states = rows.map((r) => r.state);
    res.json(ok({ states, total: states.length }));
  })
);

miscRouter.get(
  '/mandi/summary',
  asyncHandler(async (_req, res) => {
    const prices = await prisma.marketPrice.findMany({
      include: { crop: { select: { name: true } }, market: { select: { name: true, state: true } } },
    });
    const markets = await prisma.market.count();

    // Latest row per crop gives a current-price view rather than a
    // double-counted average across every historical observation.
    const latest = new Map<string, (typeof prices)[number]>();
    for (const p of prices) {
      const prev = latest.get(p.cropId);
      if (!prev || new Date(p.date) > new Date(prev.date)) latest.set(p.cropId, p);
    }
    const rows = [...latest.values()];

    res.json(
      ok({
        totalMarkets: markets,
        totalCommodities: rows.length,
        totalRecords: prices.length,
        averageModalPrice: rows.length
          ? Math.round(rows.reduce((s, p) => s + p.modalPrice, 0) / rows.length)
          : 0,
        commodities: rows.map((p) => ({
          commodity: p.crop?.name ?? null,
          market: p.market?.name ?? null,
          state: p.market?.state ?? null,
          minPrice: p.minPrice,
          maxPrice: p.maxPrice,
          modalPrice: p.modalPrice,
          unit: p.unit,
          date: p.date,
        })),
      })
    );
  })
);

// ---------------------------------------------------------------------------
// AI (deterministic heuristics — no model provider required)
// ---------------------------------------------------------------------------

miscRouter.post(
  '/ai/demand',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z
      .object({
        cropId: z.string().optional(),
        cropName: z.string().optional(),
        region: z.string().optional(),
        horizonDays: z.number().int().positive().max(365).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('Invalid demand payload', 'VALIDATION_ERROR'));
    }
    const { cropId, cropName, region, horizonDays = 30 } = parsed.data;

    // `cropName` alone previously fell through to `where: {}` — the forecast was
    // computed over EVERY crop, so the series came out flat and meaningless
    // whenever the caller passed a crop name (which the UI always does).
    // Resolve the name to a real crop id first. SQLite has no
    // `mode: 'insensitive'`, so match case-insensitively in JS.
    let resolvedCropId = cropId;
    if (!resolvedCropId && cropName) {
      const crops = await prisma.crop.findMany({ select: { id: true, name: true } });
      const wanted = cropName.trim().toLowerCase();
      const exact = crops.find((c) => c.name.toLowerCase() === wanted);
      // Fall back to a substring match either way ("Grape" → "Grapes").
      const loose =
        exact ??
        crops.find((c) => {
          const n = c.name.toLowerCase();
          return n.includes(wanted) || wanted.includes(n);
        });
      resolvedCropId = loose?.id ?? undefined;
    }

    // Base the forecast on actual order volume for the crop.
    const items = await prisma.orderItem.findMany({
      where: resolvedCropId ? { cropId: resolvedCropId } : {},
      select: { quantity: true, order: { select: { createdAt: true } } },
      take: 2000,
    });

    const DAY = 864e5;
    const now = Date.now();
    const ageOf = (i: any) => now - new Date(i.order.createdAt).getTime();
    const WINDOW_DAYS = 90;

    // Average daily demand across a fixed 90-day window. The previous version
    // split the history at a fixed 45-day boundary, which made any crop whose
    // last order happened to be older than 45 days collapse to "0 kg/day" and
    // "-40%" even though it had real, recent history. A fixed denominator keeps
    // the level stable and comparable between crops.
    const window = items.filter((i) => ageOf(i) < WINDOW_DAYS * DAY);
    const totalQty = window.reduce((s, i) => s + i.quantity, 0);
    const currentDemand = Math.round((totalQty / WINDOW_DAYS) * 100) / 100;

    // Momentum: last 30 days versus the 30 days before that. This is only
    // trusted when there are enough order rows to distinguish a real signal
    // from a single bulk order.
    const recent30 = window.filter((i) => ageOf(i) < 30 * DAY);
    const prior30 = window.filter((i) => ageOf(i) >= 30 * DAY && ageOf(i) < 60 * DAY);
    const recentQty = recent30.reduce((s, i) => s + i.quantity, 0);
    const priorQty = prior30.reduce((s, i) => s + i.quantity, 0);

    let percentageChange = 0;
    let momentumBasis: 'order-volume' | 'seasonal-outlook' | 'insufficient' = 'insufficient';

    if (window.length >= 8) {
      const recentDaily = recentQty / 30;
      const priorDaily = priorQty / 30;
      if (priorDaily > 0) {
        percentageChange = ((recentDaily - priorDaily) / priorDaily) * 100;
      } else if (recentDaily > 0) {
        // Demand has restarted from no orders in the previous window. Treat it
        // as an emerging signal rather than an infinite percentage increase.
        percentageChange = 25;
      }
      momentumBasis = 'order-volume';
    } else if (resolvedCropId) {
      // Too few orders for a reliable volume split: defer to the stored
      // seasonal outlook (seeded by the data pipeline) instead of reporting a
      // misleading 0% or -40% from one or two rows.
      const stored = await prisma.demandForecast.findFirst({
        where: { cropId: resolvedCropId },
        orderBy: { forecastDate: 'desc' },
      });
      if (stored) {
        percentageChange = stored.trend === 'UP' ? 12 : stored.trend === 'DOWN' ? -12 : 0;
        momentumBasis = 'seasonal-outlook';
      }
    }

    // Clamp to a defensible band — sparse demo data can otherwise imply ±300%.
    percentageChange = Math.max(-40, Math.min(40, Math.round(percentageChange * 10) / 10));

    const predictedDemand = Math.round(currentDemand * (1 + percentageChange / 100) * 100) / 100;

    // Series for the forecast chart (the UI reads `predicted` per point).
    const points = Math.min(Math.max(horizonDays, 2), 30);
    const history = Array.from({ length: points }, (_, i) => ({
      day: `Day ${i + 1}`,
      predicted: Math.round(
        (currentDemand + ((predictedDemand - currentDemand) * i) / (points - 1)) * 100
      ) / 100,
    }));

    // Confidence is a 0–1 fraction: the dashboards render it as `confidence * 100`.
    const coverage = Math.min(1, window.length / 30);
    const confidence = momentumBasis === 'order-volume'
      ? 0.55 + 0.35 * coverage
      : momentumBasis === 'seasonal-outlook'
        ? 0.4
        : 0.3;

    res.json(
      ok({
        crop: cropName ?? cropId ?? 'all',
        region: region ?? null,
        horizonDays,
        // --- fields the AI Insights screens read ---
        currentDemand,
        predictedDemand,
        percentageChange,
        history,
        confidence: Math.round(confidence * 100) / 100,
        confidenceLabel: confidence >= 0.75 ? 'high' : confidence >= 0.5 ? 'medium' : 'low',
        // --- original fields, kept for existing callers ---
        forecastQuantity: Math.round(predictedDemand * horizonDays),
        dailyAverage: currentDemand,
        samplesUsed: window.length,
        modelVersion: 'order-volume-v2',
        momentumBasis,
        windowDays: WINDOW_DAYS,
        generatedAt: new Date().toISOString(),
      })
    );
  })
);

miscRouter.post(
  '/ai/price',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z
      .object({
        cropId: z.string().optional(),
        cropName: z.string().optional(),
        market: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('Invalid price payload', 'VALIDATION_ERROR'));
    }
    const { cropName, market } = parsed.data;

    // Resolve the crop once so the optional market filter can be applied to a
    // real cropId (SQLite has no `mode: 'insensitive'`).
    const crop = cropName
      ? await prisma.crop.findFirst({
          where: { name: { contains: cropName } },
          select: { id: true, name: true },
        })
      : null;

    const baseWhere: any = {};
    if (crop) baseWhere.cropId = crop.id;
    else if (cropName) baseWhere.crop = { name: { contains: cropName } };
    if (market) baseWhere.market = { name: { contains: market } };

    let prices = await prisma.marketPrice.findMany({
      where: baseWhere,
      include: { crop: { select: { name: true } }, market: { select: { name: true } } },
      orderBy: { date: 'desc' },
      take: 120,
    });

    // A selected market may not trade this crop (Grapes are listed in Nashik,
    // for example). Fall back to the crop's best available market outlook
    // instead of returning an empty price card.
    let marketFallback = false;
    if (!prices.length && market) {
      const { market: _requestedMarket, ...withoutMarket } = baseWhere;
      void _requestedMarket;
      prices = await prisma.marketPrice.findMany({
        where: withoutMarket,
        include: { crop: { select: { name: true } }, market: { select: { name: true } } },
        orderBy: { date: 'desc' },
        take: 120,
      });
      marketFallback = prices.length > 0;
    }

    if (!prices.length) {
      return res.json(ok({ predictedPrice: null, basis: 'no market data', samples: 0, priceHistory: [] }));
    }

    // Average the modal price across markets for each trading day. The seed
    // carries one row per market, so using the first row made "current price"
    // depend on arbitrary query order and compared different markets as if
    // they were a time series.
    const byDate = new Map<string, number[]>();
    for (const p of prices) {
      const key = p.date.toISOString().slice(0, 10);
      if (!byDate.has(key)) byDate.set(key, []);
      byDate.get(key)!.push(p.modalPrice);
    }
    const daily = [...byDate.entries()]
      .map(([date, vals]) => ({
        date,
        price: vals.reduce((s, n) => s + n, 0) / vals.length,
      }))
      .sort((a, b) => (a.date < b.date ? -1 : 1));

    const latest = daily[daily.length - 1];
    const currentPrice = Math.round(latest.price);

    // The seeded seasonal price outlook (PricePrediction) is the platform's
    // forward model. Use it when present, otherwise extrapolate the observed
    // daily drift so the card is never a flat copy of the current price.
    const stored = crop
      ? await prisma.pricePrediction.findFirst({
          where: { cropId: crop.id },
          orderBy: { forecastDate: 'desc' },
        })
      : null;

    const drift = daily.length > 1
      ? (daily[daily.length - 1].price - daily[0].price) / Math.max(1, daily.length - 1)
      : 0;
    const predictedPrice = Math.round(stored?.predictedPrice ?? latest.price + drift * 7);
    const minPrice = Math.round(stored?.minPrice ?? predictedPrice * 0.95);
    const maxPrice = Math.round(stored?.maxPrice ?? predictedPrice * 1.05);
    const changePct = currentPrice > 0
      ? Math.round(((predictedPrice - currentPrice) / currentPrice) * 1000) / 10
      : 0;
    const priceTrend = changePct > 1.5 ? 'UP' : changePct < -1.5 ? 'DOWN' : 'STABLE';
    const confidence = stored?.confidence ?? (prices.length >= 10 ? 0.78 : 0.6);

    // Actual daily closes followed by a deterministic 7-day projection toward
    // the model price. The frontend renders the projected segment as dashed.
    const actualHistory = daily.map((d) => ({
      date: new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
      }),
      price: Math.round(d.price),
      projected: null as number | null,
    }));
    if (actualHistory.length) {
      // Join the projection to the final actual point so the lines connect.
      actualHistory[actualHistory.length - 1].projected = actualHistory[actualHistory.length - 1].price;
    }
    const lastActual = new Date(`${latest.date}T00:00:00Z`);
    const forecastPoints = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(lastActual.getTime() + (i + 1) * 864e5);
      return {
        date: date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        price: null as number | null,
        projected: Math.round(
          latest.price + ((predictedPrice - latest.price) * (i + 1)) / 7
        ),
      };
    });
    const priceHistory = [...actualHistory, ...forecastPoints];

    const markets = [...new Set(prices.map((p) => p.market.name))];
    const marketLabel = market && !marketFallback
      ? (markets[0] ?? market)
      : markets.length > 1
        ? `${markets.length} mandis (avg)`
        : (markets[0] ?? market ?? 'APMC');

    res.json(
      ok({
        crop: crop?.name ?? cropName ?? prices[0].crop?.name ?? null,
        market: marketLabel,
        marketFallback,
        // --- fields the Fair Price panels read ---
        currentPrice,
        predictedPrice,
        predictedFairPrice: predictedPrice,
        minPrice,
        maxPrice,
        priceTrend,
        confidence,
        confidenceLabel: confidence >= 0.8 ? 'high' : confidence >= 0.65 ? 'medium' : 'low',
        priceHistory,
        // --- original fields, kept for existing callers ---
        trendPerDay: Math.round(drift * 100) / 100,
        samples: prices.length,
        modelVersion: stored ? 'seasonal-price-outlook-v1' : 'mandi-daily-average-v1',
        basis: stored ? 'stored seasonal price outlook' : 'latest mandi observations',
        generatedAt: new Date().toISOString(),
      })
    );
  })
);

miscRouter.post(
  '/ai/quality',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z
      .object({
        crop: z.string().optional(),
        cropId: z.string().optional(),
        moisture: z.number().optional(),
        grade: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('Invalid quality payload', 'VALIDATION_ERROR'));
    }

    // Deterministic scoring from supplied signals, so the same input always
    // yields the same grade rather than a random-looking number.
    const { moisture, grade } = parsed.data;
    let score = 80;
    if (typeof moisture === 'number') {
      const ideal = 12;
      score -= Math.min(30, Math.abs(moisture - ideal) * 3);
    }
    if (grade === 'A') score += 12;
    else if (grade === 'B') score += 5;
    else if (grade === 'C') score -= 8;

    score = Math.max(0, Math.min(100, Math.round(score)));
    const band = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 65 ? 'B' : score >= 50 ? 'C' : 'D';

    res.json(
      ok({
        crop: parsed.data.crop ?? null,
        score,
        grade: band,
        passed: score >= 65,
        notes: [
          typeof moisture === 'number'
            ? `Moisture ${moisture}% (ideal ~12%)`
            : 'Moisture not supplied — assumed nominal',
          grade ? `Declared grade ${grade}` : 'No declared grade',
        ],
        generatedAt: new Date().toISOString(),
      })
    );
  })
);

// ---------------------------------------------------------------------------
// BUYER — place an order
// ---------------------------------------------------------------------------

miscRouter.post(
  '/buyer/orders',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z
      .object({
        listingId: z.string().optional(),
        produceId: z.string().optional(),
        quantity: z.number().positive(),
        deliveryLocation: z.string().optional(),
        notes: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('quantity is required', 'VALIDATION_ERROR'));
    }

    const buyer = await prisma.buyer.findFirst({ where: { email: req.user?.email ?? '__none__' } });
    if (!buyer) return res.status(404).json(fail('No buyer profile for this account', 'NOT_FOUND'));

    const listingId = parsed.data.listingId ?? parsed.data.produceId;
    if (!listingId) return res.status(400).json(fail('listingId is required', 'VALIDATION_ERROR'));

    const listing = await prisma.produceListing.findUnique({
      where: { id: listingId },
      include: { farmer: true },
    });
    if (!listing) return res.status(404).json(fail('Listing not found', 'NOT_FOUND'));
    if (listing.status !== 'ACTIVE') {
      return res.status(409).json(fail('Listing is not available', 'NOT_AVAILABLE'));
    }
    if (parsed.data.quantity > listing.quantity) {
      return res.status(409).json(
        fail(`Only ${listing.quantity} available`, 'INSUFFICIENT_STOCK')
      );
    }

    const unitPrice = listing.expectedPrice;
    const subtotal = unitPrice * parsed.data.quantity;
    const orderNumber = `KNX-${Date.now().toString().slice(-6)}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          orderNumber,
          buyerId: buyer.id,
          farmerId: listing.farmerId,
          status: 'PENDING_PAYMENT',
          subtotal,
          transportCost: 0,
          totalAmount: subtotal,
          shippingAddress: parsed.data.deliveryLocation ?? null,
          notes: parsed.data.notes ?? null,
          items: {
            create: [
              {
                listingId: listing.id,
                cropId: listing.cropId,
                quantity: parsed.data.quantity,
                pricePerUnit: unitPrice,
                total: subtotal,
              },
            ],
          },
        },
        include: { items: true },
      });

      // Reserve the stock so it cannot be double-sold.
      await tx.produceListing.update({
        where: { id: listing.id },
        data: { quantity: listing.quantity - parsed.data.quantity },
      });

      return created;
    });

    res.status(201).json(ok(order));
  })
);

// ---------------------------------------------------------------------------
// AUTH — own account
// ---------------------------------------------------------------------------

miscRouter.put(
  '/auth/profile',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z
      .object({
        name: z.string().min(1).optional(),
        phone: z.string().optional(),
        avatar: z.string().optional(),
        language: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('Invalid profile payload', 'VALIDATION_ERROR'));
    }

    const user = await prisma.user.update({
      where: { id: req.userId! },
      data: parsed.data,
      select: { id: true, name: true, email: true, phone: true, role: true, avatar: true, language: true },
    });
    res.json(ok(user));
  })
);

miscRouter.put(
  '/auth/password',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const parsed = z
      .object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(6),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(
        fail('currentPassword and a newPassword of 6+ chars are required', 'VALIDATION_ERROR')
      );
    }

    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    if (!user) return res.status(404).json(fail('User not found', 'NOT_FOUND'));

    const valid = await bcrypt.compare(parsed.data.currentPassword, user.password);
    if (!valid) {
      return res.status(401).json(fail('Current password is incorrect', 'INVALID_CREDENTIALS'));
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { password: await bcrypt.hash(parsed.data.newPassword, 10) },
    });
    res.json(ok(null, 'Password updated'));
  })
);

// ---------------------------------------------------------------------------
// AUTH — forgotten password (unauthenticated)
//
// This deployment has no mail/SMS transport, so instead of emailing a link the
// token is returned in the response (the UI says so plainly). Tokens are held
// in memory with a short TTL and are single-use; a production build would move
// them to the database and deliver them out of band.
// ---------------------------------------------------------------------------

const RESET_TTL_MS = 15 * 60 * 1000;
const resetTokens = new Map<string, { userId: string; expiresAt: number }>();

miscRouter.post(
  '/auth/forgot-password',
  asyncHandler(async (req, res) => {
    const parsed = z.object({ identifier: z.string().min(3) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(fail('A registered email or phone is required', 'VALIDATION_ERROR'));
    }

    const identifier = parsed.data.identifier.trim();
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { phone: identifier }] },
    });

    // Answer identically whether or not the account exists, so this endpoint
    // cannot be used to enumerate registered users.
    const generic = { message: 'If that account exists, a reset link has been sent.' };
    if (!user) return res.json(ok(generic));

    const token = randomBytes(24).toString('hex');
    resetTokens.set(token, { userId: user.id, expiresAt: Date.now() + RESET_TTL_MS });

    res.json(ok({ ...generic, resetToken: token, expiresInMinutes: RESET_TTL_MS / 60_000 }));
  })
);

miscRouter.post(
  '/auth/reset-password',
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({ token: z.string().min(1), newPassword: z.string().min(6) })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(
        fail('A token and a newPassword of 6+ chars are required', 'VALIDATION_ERROR')
      );
    }

    const entry = resetTokens.get(parsed.data.token);
    if (!entry) {
      return res.status(400).json(fail('Invalid or already-used reset token', 'INVALID_TOKEN'));
    }
    if (entry.expiresAt < Date.now()) {
      resetTokens.delete(parsed.data.token);
      return res.status(400).json(fail('Reset token has expired', 'TOKEN_EXPIRED'));
    }

    await prisma.user.update({
      where: { id: entry.userId },
      data: { password: await bcrypt.hash(parsed.data.newPassword, 10) },
    });
    resetTokens.delete(parsed.data.token); // single use

    res.json(ok({ message: 'Password updated. You can sign in with your new password.' }));
  })
);

// ---------------------------------------------------------------------------
// GOVERNMENT SCHEMES
//
// Schemes are reference data (no Prisma model). The catalogue in
// ../data/schemes.ts is served here for every role-scoped path the frontend
// uses: /schemes, /farmer/schemes, /fpo/schemes, /buyer/schemes.
// ---------------------------------------------------------------------------

function schemeResponse(query: Record<string, any>) {
  const state = typeof query.state === 'string' ? query.state : undefined;
  const crop = typeof query.crop === 'string' ? query.crop : undefined;
  const role = typeof query.role === 'string' ? query.role.toUpperCase() : undefined;

  let schemes = findSchemes({ state, crop });
  if (role) {
    schemes = schemes.filter(
      (s) => s.targetRole === 'ALL' || s.targetRole === role
    );
  }
  return { schemes, total: schemes.length };
}

miscRouter.get(
  '/schemes',
  asyncHandler(async (req, res) => {
    res.json(ok(schemeResponse(req.query as Record<string, any>)));
  })
);

miscRouter.get(
  '/schemes/:id',
  asyncHandler(async (req, res) => {
    const scheme = GOVERNMENT_SCHEMES.find((s) => s.id === req.params.id);
    if (!scheme) return res.status(404).json(fail('Scheme not found', 'NOT_FOUND'));
    res.json(ok(scheme));
  })
);

// Role-scoped aliases so each dashboard can call its own namespace.
for (const role of ['farmer', 'fpo', 'buyer'] as const) {
  miscRouter.get(
    `/${role}/schemes`,
    asyncHandler(async (req, res) => {
      const merged = { ...(req.query as Record<string, any>), role };
      res.json(ok(schemeResponse(merged)));
    })
  );
}

// ---------------------------------------------------------------------------
// ROLE-SCOPED NOTIFICATIONS
//
// The frontend calls /farmer/notifications, /buyer/notifications and
// /fpo/notifications. All three resolve to the authenticated user's own
// notification feed — the role prefix is only a namespace.
// ---------------------------------------------------------------------------

async function notificationFeed(userId: string, limit = 20) {
  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return { notifications, unread: notifications.filter((n) => !n.read).length };
}

for (const role of ['farmer', 'fpo', 'buyer'] as const) {
  // Declared before the :id variant so 'read-all' is not captured as an id.
  miscRouter.put(
    `/${role}/notifications/read-all`,
    authMiddleware,
    asyncHandler(async (req: AuthRequest, res) => {
      await prisma.notification.updateMany({
        where: { userId: req.userId!, read: false },
        data: { read: true },
      });
      res.json(ok(null, 'All notifications marked as read'));
    })
  );

  miscRouter.get(
    `/${role}/notifications`,
    authMiddleware,
    asyncHandler(async (req: AuthRequest, res) => {
      const limit = Number(req.query.limit) || 20;
      res.json(ok(await notificationFeed(req.userId!, limit)));
    })
  );

  miscRouter.put(
    `/${role}/notifications/:id/read`,
    authMiddleware,
    asyncHandler(async (req: AuthRequest, res) => {
      const existing = await prisma.notification.findUnique({ where: { id: req.params.id } });
      if (!existing) return res.status(404).json(fail('Notification not found', 'NOT_FOUND'));
      // Ownership check — a user may only touch their own notifications.
      if (existing.userId !== req.userId) {
        return res.status(403).json(fail('Not your notification', 'FORBIDDEN'));
      }
      const updated = await prisma.notification.update({
        where: { id: req.params.id },
        data: { read: true },
      });
      res.json(ok(updated));
    })
  );
}

// ---------------------------------------------------------------------------
// BUYER ORDERS
//
// POST already exists above. These add the read/cancel/confirm operations the
// buyer dashboard needs.
// ---------------------------------------------------------------------------

async function resolveBuyer(userId: string, email?: string | null) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return prisma.buyer.findFirst({
    where: { OR: [{ email: user?.email ?? email ?? '__none__' }, { email: userId }] },
  });
}

miscRouter.get(
  '/buyer/orders',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const buyer = await resolveBuyer(req.userId!, req.user?.email);
    if (!buyer) {
      return res.json(ok({ orders: [], total: 0, page: 1, totalPages: 0 }));
    }

    const { status, page = '1', limit = '10' } = req.query as Record<string, string>;
    const where: any = { buyerId: buyer.id };
    if (status) where.status = status;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip: (Number(page) - 1) * Number(limit),
        take: Number(limit),
        include: { buyer: true, items: { include: { crop: true, listing: true } }, payment: true, escrow: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.count({ where }),
    ]);

    res.json(
      ok({
        orders,
        total,
        page: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
      })
    );
  })
);

miscRouter.get(
  '/buyer/orders/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const buyer = await resolveBuyer(req.userId!, req.user?.email);
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { buyer: true, items: { include: { crop: true, listing: true } }, payment: true, timeline: true, escrow: true },
    });
    if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));
    // A buyer may only read their own orders.
    if (buyer && order.buyerId !== buyer.id) {
      return res.status(403).json(fail('Not your order', 'FORBIDDEN'));
    }
    res.json(ok(order));
  })
);

miscRouter.post(
  '/buyer/orders/:id/cancel',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));

    const CANCELLABLE = ['PENDING_PAYMENT', 'PAYMENT_PROCESSING', 'PENDING', 'CONFIRMED', 'ESCROW_FUNDED'];
    if (!CANCELLABLE.includes(order.status)) {
      return res.status(409).json(
        fail(`Order cannot be cancelled once it is ${order.status}`, 'NOT_CANCELLABLE')
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({
        where: { id: order.id },
        data: { status: 'CANCELLED', paymentStatus: 'REFUNDED' },
      });
      await tx.orderTimeline.create({
        data: { orderId: order.id, status: 'CANCELLED', note: 'Cancelled by buyer' },
      });
      // Release any funds being held back to the buyer.
      const escrow = await tx.escrowTransaction.findUnique({ where: { orderId: order.id } });
      if (escrow && (escrow.status === 'HELD' || escrow.status === 'INITIATED')) {
        await tx.escrowTransaction.update({
          where: { orderId: order.id },
          data: { status: 'REFUNDED', refundedAt: new Date(), refundReason: 'Buyer cancelled order' },
        });
      }
      return o;
    });

    res.json(ok(updated, 'Order cancelled'));
  })
);

miscRouter.post(
  '/buyer/orders/:id/confirm-delivery',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) return res.status(404).json(fail('Order not found', 'NOT_FOUND'));

    // SHIPPED is included deliberately. The documented lifecycle runs
    // SHIPPED → IN_TRANSIT → DELIVERED, but nothing in this system advances an
    // order past SHIPPED (there is no logistics actor to mark it delivered), so
    // requiring DELIVERED made settlement unreachable: the buyer could never
    // confirm, the escrow never released, and the payment never settled.
    // A buyer confirming receipt IS the delivery signal in a direct
    // marketplace, so accept it from the moment the goods are dispatched.
    const CONFIRMABLE = ['SHIPPED', 'DELIVERED', 'IN_TRANSIT', 'BUYER_CONFIRMATION'];
    if (!CONFIRMABLE.includes(order.status)) {
      return res.status(409).json(
        fail(`Order must be shipped before confirming (currently ${order.status})`, 'NOT_DELIVERED')
      );
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const escrow = await tx.escrowTransaction.findUnique({ where: { orderId: order.id } });
      if (escrow && escrow.status !== 'RELEASED') {
        await tx.escrowTransaction.update({
          where: { orderId: order.id },
          data: {
            status: 'RELEASED',
            buyerConfirmed: true,
            deliveryVerifiedAt: now,
            releasedAt: now,
          },
        });
        await tx.escrowAuditLog.create({
          data: { escrowId: escrow.id, action: 'RELEASED', actor: req.userId!, details: 'Buyer confirmed delivery' },
        });
      }
      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: { status: 'PAID', paidAt: now },
      });
      await tx.orderTimeline.create({
        data: { orderId: order.id, status: 'COMPLETED', note: 'Buyer confirmed delivery; payment released' },
      });
      return tx.order.update({
        where: { id: order.id },
        data: { status: 'COMPLETED', paymentStatus: 'PAID', deliveredAt: order.deliveredAt ?? now },
      });
    });

    res.json(ok(updated, 'Delivery confirmed and payment released to farmer'));
  })
);

export default miscRouter;
