import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import http from 'http';
import { prisma } from './lib/prisma.js';
export { prisma };
import { authMiddleware, optionalAuth } from './middleware/auth.js';
import * as aiService from './services/ai.service.js';
import { escrowService } from './services/escrow.service.js';
import { blockchainService } from './services/blockchain.service.js';
import { weatherService } from './services/weather.service.js';
import { initWebSocket, notifyUser, notifyNewOrder, notifyPaymentReceived, notifyQualityComplete, notifyOrderStatusUpdate } from './lib/websocket.js';
import blockchainRouter from './routes/blockchain.js';
import qualityRouter from './routes/quality.js';
import codeAssistantRouter from './routes/code-assistant.js';
import voiceAssistantRouter from './routes/voice-assistant.js';
import farmerProduceRouter from './routes/farmerProduce.js';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

const server = http.createServer(app);
initWebSocket(server);

const PORT = process.env.PORT || 3001;

// ============ AUTH ============

app.post('/api/auth/login', async (req, res) => {
  try {
    // NOTE: Authentication is disabled for development/demo purposes.
    // Any email/password combination is accepted. Users that don't exist
    // yet are auto-created with the requested role (default: FARMER).
    const { email, password, role } = req.body || {};
    const validRoles = ['FARMER', 'BUYER', 'FPO'];
    const userRole = validRoles.includes(role) ? role : 'FARMER';

    let user: any = null;
    if (typeof email === 'string' && email.trim()) {
      const trimmed = email.trim();
      user = await prisma.user.findUnique({ where: { email: trimmed } });
      if (!user && trimmed.toLowerCase() !== trimmed) {
        user = await prisma.user.findUnique({ where: { email: trimmed.toLowerCase() } });
      }
    }

    if (!user) {
      const normalizedEmail =
        typeof email === 'string' && email.trim()
          ? email.trim().toLowerCase()
          : 'demo@farmlink.local';
      const displayName =
        (typeof email === 'string' && email.trim()
          ? email.trim().split('@')[0].replace(/[^a-zA-Z0-9]+/g, ' ').trim()
          : '') || 'Demo User';

      const hashed = await bcrypt.hash(password || 'demo-password', 10);
      user = await prisma.user.create({
        data: {
          name: displayName,
          email: normalizedEmail,
          password: hashed,
          role: userRole,
        },
      });

      // Create role-specific profile (mirrors the register endpoint)
      if (userRole === 'FARMER') {
        await prisma.farmerProfile.create({
          data: {
            userId: user.id,
            farmerId: `F${Date.now().toString().slice(-4)}`,
            village: 'Dighoi',
            district: 'Nashik',
            state: 'Maharashtra',
            totalLandArea: 12.4,
          },
        });
      } else if (userRole === 'BUYER') {
        await prisma.buyer.create({
          data: {
            companyName: displayName,
            contactPerson: displayName,
            email: normalizedEmail,
            phone: '',
            location: 'Pune',
            district: 'Pune',
            state: 'Maharashtra',
          },
        });
      }
    }

    res.json({
      token: user.id,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      farmerId: (await prisma.farmerProfile.findUnique({ where: { userId: user.id } }))?.id,
      buyerId: (await prisma.buyer.findFirst({ where: { email: user.email } }))?.id,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Login failed' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().optional(),
      password: z.string().min(6),
      role: z.enum(['FARMER', 'BUYER', 'FPO']).default('FARMER'),
    });
    const data = schema.parse(req.body);
    
    const exists = await prisma.user.findUnique({ where: { email: data.email } });
    if (exists) return res.status(409).json({ error: 'Email already registered' });
    
    const hashed = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: { ...data, password: hashed },
    });
    
    // Create role-specific profile
    if (data.role === 'FARMER') {
      await prisma.farmerProfile.create({
        data: {
          userId: user.id,
          farmerId: `F${Date.now().toString().slice(-4)}`,
          village: 'Dighoi',
          district: 'Nashik',
          state: 'Maharashtra',
          totalLandArea: 12.4,
        },
      });
    } else if (data.role === 'BUYER') {
      await prisma.buyer.create({
        data: {
          companyName: data.name,
          contactPerson: data.name,
          email: data.email,
          phone: data.phone || '',
          location: 'Pune',
          district: 'Pune',
          state: 'Maharashtra',
        },
      });
    }
    
    res.status(201).json({ token: user.id, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Registration failed' });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar });
});

// ============ DASHBOARD ============

app.get('/api/dashboard', authMiddleware, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    if (!farmer) return res.status(404).json({ error: 'Farmer profile not found' });

    const [
      farms,
      plots,
      listings,
      orders,
      payments,
      qualityScans,
      notifications,
      aiInsights,
      marketPrices,
      crops,
    ] = await Promise.all([
      prisma.farm.findMany({ where: { farmerId: farmer.id } }),
      prisma.farmPlot.findMany({ where: { farm: { farmerId: farmer.id } } }),
      prisma.produceListing.findMany({ where: { farmerId: farmer.id } }),
      prisma.order.findMany({ where: { farmerId: farmer.id }, include: { buyer: true, items: { include: { crop: true } } } }),
      prisma.payment.findMany({ where: { farmerId: farmer.id } }),
      prisma.qualityScan.findMany({ where: { farmerId: farmer.id }, include: { result: true, certificate: true }, orderBy: { createdAt: 'desc' } }),
      prisma.notification.findMany({ where: { userId: req.userId! }, orderBy: { createdAt: 'desc' }, take: 20 }),
      prisma.aIInsight.findMany({ where: { farmerId: farmer.id }, orderBy: { createdAt: 'desc' }, take: 5 }),
      prisma.marketPrice.findMany({ take: 8, orderBy: { date: 'desc' }, include: { crop: true, market: true } }),
      prisma.crop.findMany(),
    ]);

    const totalLandArea = farms.reduce((s, f) => s + f.totalArea, 0) || farmer.totalLandArea;
    const totalProduction = listings.reduce((s, l) => s + l.quantity, 0);
    const totalRevenue = payments.filter(p => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
    const pendingRevenue = payments.filter(p => ['PENDING', 'PROCESSING'].includes(p.status)).reduce((s, p) => s + p.amount, 0);

    const cropDistribution = await prisma.produceListing.groupBy({
      by: ['cropName'],
      where: { farmerId: farmer.id },
      _sum: { quantity: true },
    });

    const recentOrders = orders.slice(0, 5);
    const activeListings = listings.filter(l => l.status === 'ACTIVE');
    const pendingOrders = orders.filter(o => o.status === 'PENDING');
    const confirmedOrders = orders.filter(o => ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'READY_FOR_DISPATCH'].includes(o.status));

    const latestQuality = qualityScans.find(q => q.status === 'COMPLETED') || null;

    const cropHealthMap = new Map<string, { health: number; status: string; count: number }>();
    plots.forEach(p => {
      const existing = cropHealthMap.get(p.cropId || 'unknown') || { health: 80, status: 'Healthy', count: 0 };
      cropHealthMap.set(p.cropId || 'unknown', existing);
    });
    listings.forEach(l => {
      const existing = cropHealthMap.get(l.cropId) || { health: 80, status: 'Healthy', count: 0 };
      const score = l.qualityScore || 80;
      const status = score >= 90 ? 'Healthy' : score >= 75 ? 'Attention' : 'Critical';
      cropHealthMap.set(l.cropId, { health: score, status, count: existing.count + 1 });
    });

    const cropHealth = crops.slice(0, 6).map(c => {
      const data = cropHealthMap.get(c.id) || { health: 80, status: 'Healthy', count: 0 };
      return { crop: c.name, health: data.health, status: data.status };
    }).filter(c => c.health > 0);

    const yieldHistory: { month: string; value: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthOrders = orders.filter(o => {
        const od = new Date(o.createdAt);
        return od.getMonth() === d.getMonth() && od.getFullYear() === d.getFullYear();
      });
      yieldHistory.push({
        month: d.toLocaleString('default', { month: 'short' }),
        value: Math.round(monthOrders.reduce((s, o) => s + (o.items?.reduce((is, it) => is + it.quantity, 0) || 0), 0) + totalProduction / 6),
      });
    }

    const unreadNotifications = notifications.filter(n => !n.read).length;

    res.json({
      success: true,
      data: {
        user: { name: user.name, email: user.email, role: user.role, avatar: user.avatar },
        location: { city: farmer.district, state: farmer.state, village: farmer.village },
        weather: await weatherService.getWeatherForCity(farmer.district, farmer.state),
        farms: farms.map(f => ({ id: f.id, name: f.name, location: f.location, totalArea: f.totalArea, soilType: f.soilType, irrigationType: f.irrigationType })),
        fields: plots.map(p => ({ id: p.id, name: p.name, cropId: p.cropId, area: p.area, plantingDate: p.plantingDate, expectedHarvestDate: p.expectedHarvestDate, healthStatus: p.healthStatus })),
        stats: {
          totalLandArea: Math.round(totalLandArea * 100) / 100,
          totalProduction: Math.round(totalProduction),
          totalRevenue: Math.round(totalRevenue),
          pendingRevenue: Math.round(pendingRevenue),
          activeListings: activeListings.length,
          pendingOrders: pendingOrders.length,
          confirmedOrders: confirmedOrders.length,
          totalOrders: orders.length,
        },
        cropDistribution: cropDistribution.map(c => ({ name: c.cropName, value: c._sum.quantity || 0 })),
        yieldHistory,
        marketSnapshot: marketPrices.slice(0, 6).map(p => ({
          crop: p.crop?.name || p.cropId,
          price: p.modalPrice,
          minPrice: p.minPrice,
          maxPrice: p.maxPrice,
          change: 0,
          unit: p.unit,
          market: p.market?.name,
          date: p.date,
        })),
        recentOrders: recentOrders.map(o => ({
          id: o.orderNumber || o.id,
          buyer: o.buyer?.companyName || 'Unknown Buyer',
          amount: o.totalAmount,
          status: o.status,
          paymentStatus: o.paymentStatus,
          createdAt: o.createdAt,
          items: o.items?.map(i => ({ cropName: i.crop?.name || i.cropId, quantity: i.quantity })),
        })),
        cropHealth,
        aiInsights: aiInsights.map(i => ({ id: i.id, type: i.type, title: i.title, message: i.description, recommendation: i.recommendation, confidence: i.confidence })),
        notifications: notifications.map(n => ({ id: n.id, title: n.title, message: n.message, type: n.type, read: n.read, createdAt: n.createdAt, linkTo: n.linkTo })),
        unreadNotifications,
        latestQuality: latestQuality ? {
          id: latestQuality.id,
          grade: latestQuality.grade,
          score: latestQuality.overallScore,
          confidence: latestQuality.confidence,
          cropId: latestQuality.cropId,
          imageUrl: latestQuality.imageUrl,
          result: latestQuality.result,
          certificate: latestQuality.certificate,
        } : null,
      },
    });
  } catch (err: any) {
    console.error('Dashboard error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============ WEATHER ============

app.get('/api/weather', async (req, res) => {
  try {
    const { lat, lon, city, state } = req.query as Record<string, string | undefined>;
    const weather =
      lat && lon
        ? await weatherService.getWeather(Number(lat), Number(lon))
        : await weatherService.getWeatherForCity(city, state);
    res.json({ success: true, data: weather });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Unable to load weather data', code: 'WEATHER_FETCH_FAILED' });
  }
});

// ============ GLOBAL SEARCH ============

app.get('/api/search', authMiddleware, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ success: true, data: [] });

    const like = { contains: q };

    const [listings, orders, crops, markets, buyers] = await Promise.all([
      prisma.produceListing.findMany({
        where: { cropName: like },
        include: { crop: true, farmer: { include: { user: true } } },
        take: 4,
      }),
      prisma.order.findMany({
        where: { orderNumber: like },
        include: { buyer: true },
        take: 3,
      }),
      prisma.crop.findMany({ where: { name: like }, take: 3 }),
      prisma.market.findMany({ where: { name: like }, take: 3 }),
      prisma.buyer.findMany({ where: { companyName: like }, take: 3 }),
    ]);

    const results = [
      ...listings.map(l => ({
        type: 'Produce',
        id: l.id,
        title: `${l.cropName} — ${l.quantity} qtl`,
        subtitle: `₹${l.expectedPrice}/qtl · ${l.location}`,
        navigateTo: 'Marketplace',
      })),
      ...orders.map(o => ({
        type: 'Order',
        id: o.id,
        title: o.orderNumber,
        subtitle: `${o.buyer?.companyName || 'Buyer'} · ₹${o.totalAmount.toLocaleString('en-IN')}`,
        navigateTo: 'Orders',
      })),
      ...crops.map(c => ({
        type: 'Crop',
        id: c.id,
        title: c.name,
        subtitle: 'Crop',
        navigateTo: 'Produce',
      })),
      ...markets.map(m => ({
        type: 'Market',
        id: m.id,
        title: m.name,
        subtitle: [m.district, m.state].filter(Boolean).join(', ') || 'Market',
        navigateTo: 'Live Mandi',
      })),
      ...buyers.map(b => ({
        type: 'Buyer',
        id: b.id,
        title: b.companyName,
        subtitle: b.location || [b.district, b.state].filter(Boolean).join(', ') || 'Buyer',
        navigateTo: 'Marketplace',
      })),
    ];

    res.json({ success: true, data: results });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Search failed', code: 'SEARCH_FAILED' });
  }
});

// ============ MARKETPLACE ============

app.get('/api/marketplace/listings', async (req, res) => {
  try {
    const { crop, location, quality, page = '1', limit = '12' } = req.query;
    const where: any = { status: 'ACTIVE' };
    // NOTE: SQLite does not support Prisma `mode: 'insensitive'`, so we do a
    // plain (case-sensitive) substring match here. Kept simple for the local DB.
    if (crop) where.cropName = { contains: String(crop) };
    if (location) where.location = { contains: String(location) };
    if (quality) where.qualityGrade = String(quality);
    
    const listings = await prisma.produceListing.findMany({
      where,
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
      include: { farmer: { include: { user: true } }, crop: true },
      orderBy: { createdAt: 'desc' },
    });
    
    const total = await prisma.produceListing.count({ where });
    res.json({ listings, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/marketplace/listings/:id', async (req, res) => {
  const listing = await prisma.produceListing.findUnique({
    where: { id: req.params.id },
    include: { farmer: { include: { user: true } }, crop: true, qualityScans: { include: { result: true, certificate: true } } },
  });
  if (!listing) return res.status(404).json({ error: 'Listing not found' });
  res.json(listing);
});

app.post('/api/marketplace/listings', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    if (!farmer) return res.status(403).json({ error: 'Only farmers can create listings' });
    
    const schema = z.object({
      cropId: z.string(),
      cropName: z.string(),
      quantity: z.number().positive(),
      expectedPrice: z.number().positive(),
      minimumOrderQuantity: z.number().positive().default(1),
      qualityGrade: z.string().default('A'),
      harvestDate: z.string().optional(),
      location: z.string(),
      description: z.string().optional(),
      images: z.array(z.string()).default([]),
    });
    const data = schema.parse(req.body);
    
    const listing = await prisma.produceListing.create({
      data: {
        ...data,
        farmerId: farmer.id,
        availableQuantity: data.quantity,
        unit: 'qtl',
        status: 'ACTIVE',
        images: JSON.stringify(data.images),
        createdAt: new Date().toISOString(),
      },
    });
    
    res.status(201).json(listing);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/marketplace/listings/:id', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    const listing = await prisma.produceListing.findUnique({ where: { id: req.params.id } });
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    if (listing.farmerId !== farmer?.id) return res.status(403).json({ error: 'Not authorized' });
    
    const updated = await prisma.produceListing.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/marketplace/listings/:id', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    const listing = await prisma.produceListing.findUnique({ where: { id: req.params.id } });
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    if (listing.farmerId !== farmer?.id) return res.status(403).json({ error: 'Not authorized' });
    
    await prisma.produceListing.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ ORDERS ============

app.get('/api/orders', authMiddleware, async (req, res) => {
  try {
    const { status, page = '1', limit = '10' } = req.query;
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    // req.userId is the User id — resolve the user's email to find their Buyer record
    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    const buyer = await prisma.buyer.findFirst({
      where: { OR: [{ email: user?.email }, { email: req.userId! }] },
    });

    const where: any = {};
    if (farmer) where.farmerId = farmer.id;
    if (!farmer && buyer) where.buyerId = buyer.id;
    if (status) where.status = String(status);
    
    const orders = await prisma.order.findMany({
      where,
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
      include: { buyer: true, items: { include: { crop: true } }, payment: true, escrow: true },
      orderBy: { createdAt: 'desc' },
    });
    
    const total = await prisma.order.count({ where });
    res.json({ orders, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/orders/:id', authMiddleware, async (req, res) => {
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: { buyer: true, items: { include: { crop: true, listing: true } }, payment: true, timeline: true },
  });
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json(order);
});

app.post('/api/orders', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({
      buyerId: z.string(),
      farmerId: z.string(),
      items: z.array(z.object({
        cropId: z.string(),
        listingId: z.string().optional(),
        quantity: z.number().positive(),
        pricePerUnit: z.number().positive(),
      })),
      shippingAddress: z.string(),
      deliveryDate: z.string().optional(),
      notes: z.string().optional(),
    });
    const data = schema.parse(req.body);
    
    const subtotal = data.items.reduce((s, i) => s + i.quantity * i.pricePerUnit, 0);
    const transportCost = subtotal * 0.02;
    const totalAmount = subtotal + transportCost;
    
    const order = await prisma.order.create({
      data: {
        orderNumber: `KNX-${Date.now().toString().slice(-6)}`,
        buyerId: data.buyerId,
        farmerId: data.farmerId,
        status: 'PENDING_PAYMENT',
        subtotal,
        transportCost,
        totalAmount,
        shippingAddress: data.shippingAddress,
        deliveryDate: data.deliveryDate,
        notes: data.notes,
        items: {
          create: data.items.map(i => ({
            cropId: i.cropId,
            listingId: i.listingId,
            quantity: i.quantity,
            pricePerUnit: i.pricePerUnit,
            total: i.quantity * i.pricePerUnit,
          })),
        },
        timeline: {
          create: { status: 'PENDING_PAYMENT', note: 'Order placed. Awaiting payment.' },
        },
      },
      include: { items: true, timeline: true },
    });

    // Immutable blockchain proof: PRODUCE ORDERED
    await blockchainService.createRecord('ORDER_EVENT', order.id, {
      orderNumber: order.orderNumber,
      event: 'ORDER_CREATED',
      timestamp: Date.now(),
      totalAmount,
    });
    
    // Decrease listing quantity
    for (const item of data.items) {
      if (item.listingId) {
        await prisma.produceListing.update({
          where: { id: item.listingId },
          data: { availableQuantity: { decrement: item.quantity } },
        });
      }
    }
    
    // Create notification
    await prisma.notification.create({
      data: {
        userId: req.userId!,
        title: 'New Order Received',
        message: `Order ${order.orderNumber} has been placed.`,
        type: 'ORDER',
        orderId: order.id,
      },
    });
    
    res.status(201).json(order);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/orders/:id/status', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({ status: z.enum(['PENDING_PAYMENT', 'PAYMENT_PROCESSING', 'ESCROW_FUNDED', 'PENDING', 'CONFIRMED', 'QUALITY_VERIFIED', 'PREPARING', 'PROCESSING', 'PICKUP_SCHEDULED', 'READY_FOR_DISPATCH', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED', 'BUYER_CONFIRMATION', 'PAYMENT_RELEASED', 'COMPLETED', 'DISPUTED', 'UNDER_REVIEW', 'RESOLVED', 'CANCELLED']) });
    const { status } = schema.parse(req.body);
    
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    
    const updated = await prisma.order.update({
      where: { id: req.params.id },
      data: { status, ...(status === 'DELIVERED' ? { deliveredAt: new Date() } : {}) },
      include: { items: true, timeline: true, payment: true },
    });
    
    // Add timeline entry
    await prisma.orderTimeline.create({
      data: { orderId: order.id, status, note: `Status updated to ${status}` },
    });

    // Immutable blockchain proof of the lifecycle event
    const blockchainEvents: Record<string, string> = {
      CONFIRMED: 'ORDER_CONFIRMED',
      QUALITY_VERIFIED: 'QUALITY_VERIFIED',
      PICKUP_SCHEDULED: 'SHIPMENT_CREATED',
      SHIPPED: 'SHIPMENT_CREATED',
      IN_TRANSIT: 'IN_TRANSIT',
      DELIVERED: 'DELIVERED',
    };
    if (blockchainEvents[status]) {
      await blockchainService.createRecord('ORDER_EVENT', order.id, {
        orderNumber: order.orderNumber,
        event: blockchainEvents[status],
        timestamp: Date.now(),
        status,
      });
    }
    
    // Notify the other party about the status change
    if (status === 'DELIVERED') {
      await prisma.notification.create({
        data: {
          userId: req.userId!,
          title: 'Order Delivered',
          message: `Order ${order.orderNumber} delivered. Please confirm receipt to release the escrow payment.`,
          type: 'ORDER',
          orderId: order.id,
        },
      });
    }
    
    // Real-time update
    notifyOrderStatusUpdate(req.userId!, order.id, status);
    
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ PAYMENT (mock payment gateway → escrow) ============

// Buyer pays for the order: mock gateway charge → escrow funded
app.post('/api/orders/:id/pay', authMiddleware, async (req, res) => {
  try {
    const { method } = z.object({ method: z.enum(['UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE']).default('UPI') }).parse(req.body);
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (!['PENDING_PAYMENT', 'PAYMENT_PROCESSING', 'PENDING'].includes(order.status)) {
      return res.status(400).json({ error: `Order is not awaiting payment (current: ${order.status})` });
    }

    // Mock payment gateway transaction
    const gatewayRef = `TXN_${Date.now()}`;
    const payment = await prisma.payment.upsert({
      where: { orderId: order.id },
      create: {
        orderId: order.id,
        farmerId: order.farmerId,
        amount: order.totalAmount,
        method,
        status: 'PROCESSING',
        transactionId: gatewayRef,
      },
      update: { status: 'PROCESSING', transactionId: gatewayRef, method },
    });

    // Initiate escrow and lock the funds
    await escrowService.initiateEscrow(order.id, req.userId!);
    const escrow = await escrowService.holdFunds(order.id, req.userId!, {
      provider: 'RAZORPAY_MOCK',
      reference: gatewayRef,
    });

    // Order advances to CONFIRMED (payment secured → farmer can prepare)
    await prisma.order.update({ where: { id: order.id }, data: { status: 'CONFIRMED' } });
    await prisma.orderTimeline.create({
      data: { orderId: order.id, status: 'CONFIRMED', note: `Payment secured in escrow (${gatewayRef}). Order confirmed.` },
    });

    res.json({ payment, escrow, gatewayReference: gatewayRef });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Buyer confirms delivery → escrow verification + payment release
app.post('/api/orders/:id/confirm-delivery', authMiddleware, async (req, res) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status !== 'DELIVERED' && order.status !== 'IN_TRANSIT') {
      return res.status(400).json({ error: `Order must be DELIVERED to confirm receipt (current: ${order.status})` });
    }

    const escrow = await escrowService.getEscrowByOrder(order.id);
    if (!escrow) return res.status(400).json({ error: 'Escrow not found for this order' });

    // Record delivery time if not set
    if (!order.deliveredAt) {
      await prisma.order.update({ where: { id: order.id }, data: { deliveredAt: new Date() } });
    }

    let result;
    if (escrow.status === 'HELD') {
      await escrowService.verifyDelivery(order.id, req.userId!);
      result = await escrowService.releaseFunds(order.id, req.userId!);
    } else {
      result = escrow;
    }

    res.json({ escrow: result, message: 'Delivery confirmed. Payment released to farmer.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ ESCROW ============

app.get('/api/escrow/:orderId', authMiddleware, async (req, res) => {
  try {
    const escrow = await escrowService.getEscrowByOrder(req.params.orderId);
    if (!escrow) return res.status(404).json({ error: 'Escrow not found' });
    res.json(escrow);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/escrow/:orderId/hold', authMiddleware, async (req, res) => {
  try {
    // Optional payment-gateway info from the body (mock gateway in dev)
    const gateway = z.object({
      provider: z.string().optional(),
      reference: z.string().optional(),
    }).parse(req.body || {});
    const escrow = await escrowService.holdFunds(req.params.orderId, req.userId!, gateway);
    res.json(escrow);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/escrow/:orderId/verify-delivery', authMiddleware, async (req, res) => {
  try {
    const escrow = await escrowService.verifyDelivery(req.params.orderId, req.userId!);
    res.json(escrow);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/escrow/:orderId/release', authMiddleware, async (req, res) => {
  try {
    const escrow = await escrowService.releaseFunds(req.params.orderId, req.userId!);
    // Real-time notification
    notifyPaymentReceived(req.userId!, { amount: escrow.amount, orderId: req.params.orderId });
    res.json(escrow);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/escrow/:orderId/refund', authMiddleware, async (req, res) => {
  try {
    const { reason } = z.object({ reason: z.string() }).parse(req.body);
    const escrow = await escrowService.refundFunds(req.params.orderId, req.userId!, reason);
    res.json(escrow);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/escrow/:orderId/dispute', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({
      reason: z.string(),
      description: z.string().optional(),
      evidence: z.array(z.string()).optional(),
    });
    const data = schema.parse(req.body);
    const dispute = await escrowService.raiseDispute(
      req.params.orderId,
      req.userId!,
      data.reason,
      data.description,
      data.evidence,
      'BUYER',
    );
    res.json(dispute);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ DISPUTES ============

app.get('/api/disputes', authMiddleware, async (req, res) => {
  try {
    const { status } = req.query;
    const disputes = await prisma.dispute.findMany({
      where: status ? { status: String(status) as any } : {},
      include: { order: { include: { items: { include: { crop: true } }, buyer: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(disputes);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/disputes/order/:orderId', authMiddleware, async (req, res) => {
  try {
    const disputes = await prisma.dispute.findMany({
      where: { orderId: req.params.orderId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(disputes);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Admin/FPO resolves a dispute: FULL_REFUND | PARTIAL_REFUND | RELEASE_FULL | SPLIT_SETTLEMENT
app.post('/api/disputes/:id/resolve', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({
      resolution: z.enum(['FULL_REFUND', 'PARTIAL_REFUND', 'RELEASE_FULL', 'SPLIT_SETTLEMENT']),
      refundAmount: z.number().nonnegative().optional(),
      releaseAmount: z.number().nonnegative().optional(),
      notes: z.string().optional(),
    });
    const data = schema.parse(req.body);
    const dispute = await escrowService.resolveDispute(req.params.id, data.resolution, {
      refundAmount: data.refundAmount,
      releaseAmount: data.releaseAmount,
      resolvedById: req.userId!,
      notes: data.notes,
    });
    res.json(dispute);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Run escrow auto-release sweep manually (also runs on an interval)
app.post('/api/escrow/auto-release/run', authMiddleware, async (req, res) => {
  try {
    const released = await escrowService.processAutoReleases();
    res.json({ released, count: released.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ============ BLOCKCHAIN TRACEABILITY ============

app.get('/api/blockchain/verify', async (req, res) => {
  try {
    const result = await blockchainService.verifyChain();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/blockchain/records', async (req, res) => {
  try {
    const records = await blockchainService.getAllRecords();
    res.json(records);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Blockchain proof events for a specific order (traceability timeline)
app.get('/api/blockchain/orders/:orderId/events', async (req, res) => {
  try {
    const records = await blockchainService.getRecordsForEntity('ORDER_EVENT', req.params.orderId);
    res.json(records);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/traceability/batches', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    const schema = z.object({
      batchCode: z.string(),
      cropId: z.string(),
      quantity: z.number().positive(),
      origin: z.string(),
      harvestDate: z.string(),
      qualityGrade: z.string().optional(),
    });
    const data = schema.parse(req.body);
    const batch = await blockchainService.createBatch({ ...data, farmerId: farmer!.id });
    res.status(201).json(batch);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/traceability/batches/:batchId/events', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({
      eventType: z.string(),
      description: z.string(),
      location: z.string().optional(),
      actor: z.string().optional(),
      metadata: z.any().optional(),
    });
    const data = schema.parse(req.body);
    const event = await blockchainService.addEvent(req.params.batchId, data.eventType, data.description, data.location, data.actor, data.metadata);
    res.status(201).json(event);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/traceability/batches/:batchCode', async (req, res) => {
  try {
    const batch = await blockchainService.getBatch(req.params.batchCode);
    if (!batch) return res.status(404).json({ error: 'Batch not found' });
    res.json(batch);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/traceability/my-batches', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    const batches = await blockchainService.getFarmerBatches(farmer!.id);
    res.json(batches);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ============ PAYMENTS ============

app.get('/api/payments', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    const payments = await prisma.payment.findMany({
      where: { farmerId: farmer?.id },
      include: { order: { include: { buyer: true, items: { include: { crop: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    
    const totalEarnings = payments.filter(p => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
    const pending = payments.filter(p => p.status === 'PENDING' || p.status === 'PROCESSING').reduce((s, p) => s + p.amount, 0);
    
    res.json({ payments, totalEarnings, pending, total: payments.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/payments/:id/status', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({ status: z.enum(['PROCESSING', 'PAID', 'FAILED']) });
    const { status } = schema.parse(req.body);
    
    const payment = await prisma.payment.update({
      where: { id: req.params.id },
      data: { status, paidAt: status === 'PAID' ? new Date() : null },
      include: { order: true },
    });
    
    if (status === 'PAID') {
      await prisma.notification.create({
        data: {
          userId: req.userId!,
          title: 'Payment Received',
          message: `₹${payment.amount.toLocaleString()} has been credited to your account.`,
          type: 'PAYMENT',
          paymentId: payment.id,
        },
      });
    }
    
    res.json(payment);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ QUALITY ============

app.post('/api/quality/analyze', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({
      imageUrl: z.string(),
      cropId: z.string(),
      cropName: z.string(),
      listingId: z.string().optional(),
    });
    const { imageUrl, cropId, cropName, listingId } = schema.parse(req.body);
    
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    
    // Create scan record
    const scan = await prisma.qualityScan.create({
      data: {
        farmerId: farmer!.id,
        cropId,
        listingId,
        imageUrl,
        status: 'PROCESSING',
      },
    });
    
    // Run AI analysis
    const result = await aiService.analyzeQuality(imageUrl, cropName);
    
    // Save result
    await prisma.qualityResult.create({
      data: {
        scanId: scan.id,
        appearance: result.appearance,
        color: result.color,
        size: result.size,
        damage: result.damage,
        freshness: result.freshness,
        issues: JSON.stringify(result.issues),
        recommendation: result.recommendation,
      },
    });
    
    // Update scan with results
    const updatedScan = await prisma.qualityScan.update({
      where: { id: scan.id },
      data: {
        status: 'COMPLETED',
        overallScore: result.score,
        grade: result.grade,
        confidence: result.confidence,
      },
    });
    
    // Generate certificate if score >= 80
    let certificate: any = null;
    if (result.score >= 80) {
      certificate = await prisma.qualityCertificate.create({
        data: {
          scanId: scan.id,
          certificateNumber: `KNX-QC-${Date.now().toString().slice(-6)}`,
          verificationHash: `0x${Buffer.from(scan.id).toString('hex').slice(0, 32)}`,
        },
      });
    }
    
    // Create notification
    await prisma.notification.create({
      data: {
        userId: req.userId!,
        title: 'Quality Analysis Complete',
        message: `Your ${cropName} received Grade ${result.grade} (${result.score}/100).`,
        type: 'QUALITY',
      },
    });
    
    res.json({ scan: updatedScan, result, certificate });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/quality/scans', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    const scans = await prisma.qualityScan.findMany({
      where: { farmerId: farmer?.id },
      include: { result: true, certificate: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: scans, timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/quality/certificates/:certNumber', async (req, res) => {
  const cert = await prisma.qualityCertificate.findUnique({
    where: { certificateNumber: req.params.certNumber },
    include: { scan: { include: { result: true, farmer: { include: { user: true } } } } },
  });
  if (!cert) return res.status(404).json({ error: 'Certificate not found' });
  res.json(cert);
});

// ============ MARKET / MANDI ============

app.get('/api/mandi/markets', async (req, res) => {
  const markets = await prisma.market.findMany({ include: { prices: { take: 5, orderBy: { date: 'desc' } } } });
  res.json(markets);
});

app.get('/api/mandi/prices', async (req, res) => {
  try {
    const { crop, market, date } = req.query;
    const where: any = {};
    if (crop) where.crop = { name: { contains: String(crop), mode: 'insensitive' } };
    if (market) where.marketId = String(market);
    
    const prices = await prisma.marketPrice.findMany({
      where,
      include: { crop: true, market: true },
      orderBy: { date: 'desc' },
      take: 20,
    });
    res.json(prices);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/mandi/prices/history', async (req, res) => {
  try {
    const { cropId, marketId, days = '30' } = req.query;
    const since = new Date();
    since.setDate(since.getDate() - Number(days));
    
    const prices = await prisma.marketPrice.findMany({
      where: {
        cropId: String(cropId),
        marketId: String(marketId),
        date: { gte: since },
      },
      orderBy: { date: 'asc' },
    });
    res.json(prices);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ============ AI ============

app.get('/api/ai/demand-forecast', authMiddleware, async (req, res) => {
  try {
    const { crop } = req.query;
    if (!crop) return res.status(400).json({ error: 'Crop required' });
    
    const forecast = await aiService.generateDemandForecast({ cropName: String(crop), region: '' });
    res.json(forecast);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ai/price-prediction', authMiddleware, async (req, res) => {
  try {
    const { crop, currentPrice } = req.query;
    if (!crop || !currentPrice) return res.status(400).json({ error: 'Crop and currentPrice required' });
    
    const prediction = await aiService.generatePricePrediction({ cropName: String(crop), region: '', quality: 'A', currentMarketPrice: Number(currentPrice) });
    res.json(prediction);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ai/insights', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    const insights = await prisma.aIInsight.findMany({
      where: { farmerId: farmer?.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    res.json(insights);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ============ NOTIFICATIONS ============

app.get('/api/notifications', authMiddleware, async (req, res) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    const unread = notifications.filter(n => !n.read).length;
    res.json({ notifications, unread });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/notifications/:id/read', authMiddleware, async (req, res) => {
  try {
    const notification = await prisma.notification.update({
      where: { id: req.params.id },
      data: { read: true },
    });
    res.json(notification);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/notifications/read-all', authMiddleware, async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.userId! },
      data: { read: true },
    });
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ CROPS ============

app.get('/api/crops', async (req, res) => {
  const crops = await prisma.crop.findMany();
  res.json(crops);
});

// ============ PRODUCE ============

app.get('/api/produce', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    const produce = await prisma.produceListing.findMany({
      where: { farmerId: farmer?.id },
      include: { crop: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(produce);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/produce', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    if (!farmer) return res.status(403).json({ error: 'Only farmers can add produce' });
    
    const schema = z.object({
      cropId: z.string(),
      cropName: z.string(),
      quantity: z.number().positive(),
      expectedPrice: z.number().positive(),
      harvestDate: z.string(),
      location: z.string(),
      qualityGrade: z.string().default('A'),
    });
    const data = schema.parse(req.body);
    
    const listing = await prisma.produceListing.create({
      data: {
        ...data,
        farmerId: farmer.id,
        availableQuantity: data.quantity,
        unit: 'qtl',
        status: 'ACTIVE',
        images: '[]',
        createdAt: new Date().toISOString(),
      },
    });
    
    res.status(201).json(listing);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ ROLE PROFILES ============
// Registered before the `/api/farmer` router mount below so these win over any
// wildcard segments defined by the mounted routers.

app.get('/api/farmer/profile', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({
      where: { userId: req.userId! },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, role: true, avatar: true } },
        farms: true,
      },
    });
    if (!farmer) return res.status(404).json({ success: false, message: 'Farmer profile not found', code: 'NOT_FOUND' });
    res.json({ success: true, data: farmer });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/farmer/profile', authMiddleware, async (req, res) => {
  try {
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    if (!farmer) return res.status(404).json({ success: false, message: 'Farmer profile not found', code: 'NOT_FOUND' });

    const allowed = ['village', 'district', 'state', 'pincode', 'landUnit'] as const;
    const data: any = {};
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) data[key] = String(req.body[key]);
    }
    if (req.body?.totalLandArea !== undefined) data.totalLandArea = Number(req.body.totalLandArea);

    const updated = await prisma.farmerProfile.update({ where: { id: farmer.id }, data, include: { farms: true } });
    res.json({ success: true, data: updated, message: 'Profile updated' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/buyer/profile', authMiddleware, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    if (!user) return res.status(404).json({ success: false, message: 'User not found', code: 'NOT_FOUND' });
    // Buyer records are keyed by email (see the Buyer model), not by userId.
    const buyer = await prisma.buyer.findUnique({ where: { email: user.email } });
    res.json({
      success: true,
      data: {
        id: buyer?.id ?? user.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        companyName: buyer?.companyName ?? user.name,
        contactPerson: buyer?.contactPerson ?? user.name,
        location: buyer?.location ?? '',
        district: buyer?.district ?? '',
        state: buyer?.state ?? '',
        rating: buyer?.rating ?? 0,
        verificationStatus: buyer?.verificationStatus ?? 'PENDING',
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/buyer/profile', authMiddleware, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    if (!user) return res.status(404).json({ success: false, message: 'User not found', code: 'NOT_FOUND' });

    const { name, phone } = req.body || {};
    if (name !== undefined || phone !== undefined) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          ...(name !== undefined ? { name: String(name) } : {}),
          ...(phone !== undefined ? { phone: String(phone) } : {}),
        },
      });
    }

    const allowed = ['companyName', 'contactPerson', 'location', 'district', 'state'] as const;
    const patch: any = {};
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) patch[key] = String(req.body[key]);
    }

    const existing = await prisma.buyer.findUnique({ where: { email: user.email } });
    let buyer = existing;
    if (Object.keys(patch).length) {
      if (existing) {
        buyer = await prisma.buyer.update({ where: { email: user.email }, data: patch });
      } else {
        buyer = await prisma.buyer.create({
          data: {
            companyName: patch.companyName ?? user.name,
            contactPerson: patch.contactPerson ?? user.name,
            email: user.email,
            phone: user.phone ?? '',
            location: patch.location ?? '',
            district: patch.district ?? '',
            state: patch.state ?? '',
          },
        });
      }
    }

    res.json({ success: true, data: buyer, message: 'Profile updated' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/fpo/profile', authMiddleware, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    if (!user) return res.status(404).json({ success: false, message: 'User not found', code: 'NOT_FOUND' });

    // There is no dedicated FPO table yet; derive the profile from the user plus
    // the produce/orders the FPO has aggregated.
    const [listingCount, orderCount, inventory] = await Promise.all([
      prisma.produceListing.count({ where: { fpoId: user.id } }),
      prisma.order.count({ where: { items: { some: { listing: { fpoId: user.id } } } } }),
      prisma.produceListing.aggregate({
        where: { fpoId: user.id, status: 'ACTIVE' },
        _sum: { availableQuantity: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        id: user.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        fpoName: user.name,
        listings: listingCount,
        orders: orderCount,
        inventoryQuantity: inventory._sum.availableQuantity ?? 0,
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/fpo/profile', authMiddleware, async (req, res) => {
  try {
    const { name, phone } = req.body || {};
    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: {
        ...(name !== undefined ? { name: String(name) } : {}),
        ...(phone !== undefined ? { phone: String(phone) } : {}),
      },
    });
    res.json({ success: true, data: updated, message: 'Profile updated' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============ BLOCKCHAIN ROUTES ============

app.use('/api/blockchain', blockchainRouter);

// ============ VOICE ASSISTANT (Saathi) ============

app.use('/api/assistant', voiceAssistantRouter);

// ============ QUALITY ROUTES ============

app.use('/api/quality', qualityRouter);
app.use('/api/code', codeAssistantRouter);
app.use('/api/farmer', farmerProduceRouter);

// ============ HEALTH ============

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============ START ============

// Escrow auto-release sweep: releases escrowed payments where the order was
// delivered more than AUTO_RELEASE_HOURS ago without buyer confirmation or dispute.
const AUTO_RELEASE_INTERVAL_MS = 15 * 60 * 1000; // every 15 minutes
setInterval(() => {
  escrowService.processAutoReleases()
    .then((released) => {
      if (released.length) console.log(`⏱️ Auto-released escrow for ${released.length} order(s): ${released.join(', ')}`);
    })
    .catch((err) => console.error('Auto-release sweep failed:', err.message));
}, AUTO_RELEASE_INTERVAL_MS);

server.listen(PORT, () => {
  console.log(`🚀 KisanNexus API running on http://localhost:${PORT}`);
  console.log(`📊 API Docs: http://localhost:${PORT}/api/health`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}/ws`);
  console.log(`⏱️ Escrow auto-release: every 15 min (orders delivered > ${process.env.AUTO_RELEASE_HOURS || 48}h ago)`);
});
