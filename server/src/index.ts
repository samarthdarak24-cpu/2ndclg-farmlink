import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from './lib/prisma.js';
import { authMiddleware, optionalAuth } from './middleware/auth.js';
import { aiService } from './services/ai.service.js';

const app = express();
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));

const PORT = process.env.PORT || 3001;

// ============ AUTH ============

app.post('/api/auth/login', async (req, res) => {
  try {
    const schema = z.object({ email: z.string().email(), password: z.string() });
    const { email, password } = schema.parse(req.body);
    
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    
    res.json({ token: user.id, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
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
    const farmer = await prisma.farmerProfile.findUnique({ where: { userId: req.userId! } });
    
    const listings = await prisma.produceListing.findMany({ where: { farmerId: farmer?.id } });
    const orders = await prisma.order.findMany({ where: { farmerId: farmer?.id } });
    const payments = await prisma.payment.findMany({ where: { farmerId: farmer?.id, status: 'PAID' } });
    
    const totalRevenue = payments.reduce((s, p) => s + p.amount, 0);
    const activeListings = listings.filter(l => l.status === 'ACTIVE').length;
    const pendingOrders = orders.filter(o => o.status === 'PENDING').length;
    const confirmedOrders = orders.filter(o => ['CONFIRMED', 'PROCESSING', 'SHIPPED'].includes(o.status)).length;
    
    const cropDistribution = await prisma.produceListing.groupBy({
      by: ['cropName'],
      where: { farmerId: farmer?.id },
      _sum: { quantity: true },
    });
    
    const marketPrices = await prisma.marketPrice.findMany({
      take: 4,
      orderBy: { date: 'desc' },
      include: { crop: true, market: true },
    });
    
    const recentOrders = await prisma.order.findMany({
      where: { farmerId: farmer?.id },
      take: 4,
      orderBy: { createdAt: 'desc' },
      include: { buyer: true, items: { include: { crop: true } } },
    });
    
    const tasks = await prisma.farmTask.findMany({
      where: { farmerId: farmer?.id },
      take: 6,
      orderBy: { dueDate: 'asc' },
    });
    
    const qualityScans = await prisma.qualityScan.findMany({
      where: { farmerId: farmer?.id, status: 'COMPLETED' },
      take: 1,
      orderBy: { createdAt: 'desc' },
      include: { result: true },
    });
    
    res.json({
      stats: {
        totalFarmArea: farmer?.totalLandArea || 12.4,
        expectedYield: listings.reduce((s, l) => s + l.quantity, 0),
        totalRevenue,
        activeListings,
        pendingOrders,
        confirmedOrders,
        totalOrders: orders.length,
      },
      cropDistribution: cropDistribution.map(c => ({ name: c.cropName, value: c._sum.quantity || 0 })),
      marketPrices: marketPrices.map(p => ({ crop: p.crop.name, price: p.modalPrice, minPrice: p.minPrice, maxPrice: p.maxPrice, market: p.market.name, date: p.date })),
      recentOrders,
      tasks,
      latestQuality: qualityScans[0] || null,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ============ MARKETPLACE ============

app.get('/api/marketplace/listings', async (req, res) => {
  try {
    const { crop, location, quality, page = '1', limit = '12' } = req.query;
    const where: any = { status: 'ACTIVE' };
    if (crop) where.cropName = { contains: String(crop), mode: 'insensitive' };
    if (location) where.location = { contains: String(location), mode: 'insensitive' };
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
    const buyer = await prisma.buyer.findFirst({ where: { email: req.userId } });
    
    const where: any = {};
    if (farmer) where.farmerId = farmer.id;
    if (status) where.status = String(status);
    
    const orders = await prisma.order.findMany({
      where,
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
      include: { buyer: true, items: { include: { crop: true } }, payment: true },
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
        status: 'PENDING',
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
          create: { status: 'PENDING', note: 'Order placed' },
        },
      },
      include: { items: true, timeline: true },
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
    const schema = z.object({ status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED', 'CANCELLED']) });
    const { status } = schema.parse(req.body);
    
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    
    const updated = await prisma.order.update({
      where: { id: req.params.id },
      data: { status },
      include: { items: true, timeline: true, payment: true },
    });
    
    // Add timeline entry
    await prisma.orderTimeline.create({
      data: { orderId: order.id, status, note: `Status updated to ${status}` },
    });
    
    // If delivered, create payment record
    if (status === 'DELIVERED' && !order.paymentStatus || order.paymentStatus === 'PENDING') {
      await prisma.payment.upsert({
        where: { orderId: order.id },
        create: {
          orderId: order.id,
          farmerId: order.farmerId,
          amount: order.totalAmount,
          status: 'PENDING',
        },
        update: { status: 'PROCESSING' },
      });
      
      await prisma.notification.create({
        data: {
          userId: req.userId!,
          title: 'Order Delivered',
          message: `Order ${order.orderNumber} has been delivered. Payment processing.`,
          type: 'ORDER',
          orderId: order.id,
        },
      });
    }
    
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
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
    let certificate = null;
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
      include: { result: true, certificate: true, crop: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(scans);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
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
    
    const forecast = await aiService.forecastDemand(String(crop));
    res.json(forecast);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ai/price-prediction', authMiddleware, async (req, res) => {
  try {
    const { crop, currentPrice } = req.query;
    if (!crop || !currentPrice) return res.status(400).json({ error: 'Crop and currentPrice required' });
    
    const prediction = await aiService.predictPrice(String(crop), Number(currentPrice));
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

// ============ HEALTH ============

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============ START ============

app.listen(PORT, () => {
  console.log(`🚀 KisanNexus API running on http://localhost:${PORT}`);
  console.log(`📊 API Docs: http://localhost:${PORT}/api/health`);
});
