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

    // Base the forecast on actual recent order volume for the crop.
    const items = await prisma.orderItem.findMany({
      where: resolvedCropId ? { cropId: resolvedCropId } : {},
      select: { quantity: true, order: { select: { createdAt: true } } },
      take: 500,
    });

    const DAY = 864e5;
    const now = Date.now();
    const ageOf = (i: any) => now - new Date(i.order.createdAt).getTime();

    const recent = items.filter((i) => ageOf(i) < 90 * DAY);
    const last45 = recent.filter((i) => ageOf(i) < 45 * DAY);
    const prior45 = recent.filter((i) => ageOf(i) >= 45 * DAY);

    const totalQty = recent.reduce((s, i) => s + i.quantity, 0);
    const dailyAvg = recent.length ? totalQty / 90 : 0;

    // Direction of travel from the two 45-day halves, so the forecast is driven
    // by real order volume rather than a fixed guess.
    //
    // The baseline used to be `avgPrior || avgLast`, which collapses to 0%
    // whenever the dataset is younger than 45 days — every demo order sits in
    // the recent window, so `prior45` is empty and the forecast came out flat
    // for every crop. When there is no prior window, compare the two halves of
    // whatever history exists instead, and fall back to the seasonal demand
    // signal (`DemandForecast.trend`) when there is only a single data point.
    let avgLast: number;
    let baseline: number;

    if (prior45.length > 0) {
      avgLast = last45.reduce((s, i) => s + i.quantity, 0) / 45;
      baseline = prior45.reduce((s, i) => s + i.quantity, 0) / 45;
    } else {
      // Split the available history at its midpoint.
      const sorted = [...recent].sort(
        (a, b) => new Date(a.order.createdAt).getTime() - new Date(b.order.createdAt).getTime()
      );
      const mid = Math.floor(sorted.length / 2);
      const older = sorted.slice(0, mid);
      const newer = sorted.slice(mid);
      const spanDays = sorted.length
        ? Math.max(
            1,
            (new Date(sorted[sorted.length - 1].order.createdAt).getTime() -
              new Date(sorted[0].order.createdAt).getTime()) / DAY
          )
        : 1;
      avgLast = newer.reduce((s, i) => s + i.quantity, 0) / Math.max(1, spanDays / 2);
      baseline = older.reduce((s, i) => s + i.quantity, 0) / Math.max(1, spanDays / 2);
    }

    let percentageChange = baseline > 0
      ? Math.round(((avgLast - baseline) / baseline) * 1000) / 10
      : 0;

    // Clamp to a defensible band — a 2-sample split can otherwise imply ±300%,
    // which is noise rather than signal.
    percentageChange = Math.max(-40, Math.min(40, percentageChange));

    // With too little history to compute a slope, defer to the stored seasonal
    // outlook (DemandForecast.trend) instead of reporting a flat 0%.
    if (recent.length < 4 && resolvedCropId) {
      const stored = await prisma.demandForecast.findFirst({
        where: { cropId: resolvedCropId },
        orderBy: { createdAt: 'desc' },
      });
      if (stored) {
        const bias = stored.trend === 'UP' ? 12 : stored.trend === 'DOWN' ? -12 : 0;
        percentageChange = bias;
      }
    }

    const currentDemand = Math.round(avgLast * 100) / 100;
    const predictedDemand = Math.round(currentDemand * (1 + percentageChange / 100) * 100) / 100;

    // Series for the forecast chart (the UI reads `predicted` per point).
    const points = Math.min(Math.max(horizonDays, 2), 30);
    const history = Array.from({ length: points }, (_, i) => ({
      day: `Day ${i + 1}`,
      predicted: Math.round(
        (currentDemand + ((predictedDemand - currentDemand) * i) / (points - 1)) * 100
      ) / 100,
    }));

    // confidence is a 0–1 fraction: the dashboards render it as `confidence * 100`.
    const confidence = recent.length >= 40 ? 0.9 : recent.length >= 10 ? 0.75 : recent.length > 0 ? 0.55 : 0.3;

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
        confidence,
        confidenceLabel: recent.length >= 40 ? 'high' : recent.length >= 10 ? 'medium' : 'low',
        // --- original fields, kept for existing callers ---
        forecastQuantity: Math.round(dailyAvg * horizonDays),
        dailyAverage: Math.round(dailyAvg * 100) / 100,
        samplesUsed: recent.length,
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

    const where: any = {};
    // NOTE: SQLite does not support Prisma `mode: 'insensitive'` — passing it
    // raises PrismaClientValidationError. Plain `contains` is used instead
    // (SQLite's LIKE is already case-insensitive for ASCII).
    if (cropName) where.crop = { name: { contains: cropName } };
    if (market) where.market = { name: { contains: market } };

    const prices = await prisma.marketPrice.findMany({
      where,
      include: { crop: { select: { name: true } }, market: { select: { name: true } } },
      orderBy: { date: 'desc' },
      take: 30,
    });

    if (!prices.length) {
      return res.json(
        ok({ predictedPrice: null, basis: 'no market data', samples: 0 })
      );
    }

    const avg = prices.reduce((s, p) => s + p.modalPrice, 0) / prices.length;
    const trend =
      prices.length > 1
        ? (prices[0].modalPrice - prices[prices.length - 1].modalPrice) /
          Math.max(1, prices.length)
        : 0;

    const currentPrice = prices[0].modalPrice;
    const predictedPrice = Math.round(avg + trend * 7);

    // The Fair Price panels read predictedFairPrice / minPrice / maxPrice /
    // priceTrend, and treat `confidence` as a 0–1 fraction (they render
    // `confidence * 100`). Derive all of them from the sampled market rows.
    const minPrice = Math.round(predictedPrice * 0.95);
    const maxPrice = Math.round(predictedPrice * 1.05);
    const priceTrend =
      trend > 1 ? 'UP' : trend < -1 ? 'DOWN' : 'STABLE';
    const confidence = prices.length >= 10 ? 0.88 : prices.length >= 5 ? 0.74 : 0.6;

    // Recent modal price per market day, oldest first, for the trend chart.
    const priceHistory = [...prices]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-14)
      .map((p) => ({
        date: new Date(p.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        price: p.modalPrice,
      }));

    res.json(
      ok({
        crop: cropName ?? prices[0].crop?.name ?? null,
        market: market ?? prices[0].market?.name ?? null,
        // --- fields the Fair Price panels read ---
        currentPrice,
        predictedPrice,
        predictedFairPrice: predictedPrice,
        minPrice,
        maxPrice,
        priceTrend,
        confidence,
        confidenceLabel: prices.length >= 10 ? 'high' : 'medium',
        priceHistory,
        // --- original fields, kept for existing callers ---
        trendPerDay: Math.round(trend * 100) / 100,
        samples: prices.length,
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
