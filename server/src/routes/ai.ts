import { Router } from 'express';
import { prisma } from '../index.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';
import * as aiService from '../services/ai.service.js';

const router = Router();

// Guest user ID for unauthenticated assistant conversations
const GUEST_USER_ID = 'guest-saathi';

// POST /api/ai/demand - get demand forecast for a crop
router.post('/demand', asyncHandler(async (req: AuthRequest, res) => {
  const { cropName, region, period = '14d' } = req.body;

  // Calculate demand based on historical marketplace data
  const listings = await prisma.marketplaceListing.findMany({
    where: { produce: { cropName: { contains: cropName, mode: 'insensitive' } } },
    include: { produce: true, offers: true },
  });

  const orders = await prisma.orderItem.findMany({
    where: { produce: { cropName: { contains: cropName, mode: 'insensitive' } } },
    include: { order: true },
  });

  const activeListingCount = listings.filter((l) => l.status === 'ACTIVE').length;
  const totalDemand = orders.filter((o) => ['PENDING', 'ACCEPTED', 'CONFIRMED', 'PROCESSING'].includes(o.order.status))
    .reduce((s, o) => s + o.quantity, 0);

  // Simulate AI forecast (replace with real ML model call)
  const baseDemand = 60 + (activeListingCount * 5);
  const demandFactor = Math.min(Math.max(totalDemand / 100, 0), 1);
  const currentDemand = Math.round(baseDemand + demandFactor * 20);
  const predictedDemand = Math.min(99, currentDemand + Math.round(Math.random() * 15 + 5));
  const percentageChange = Math.round(((predictedDemand - currentDemand) / currentDemand) * 100 * 10) / 10;
  const confidence = 0.75 + Math.random() * 0.15;

  const history = Array.from({ length: 14 }, (_, i) => ({
    day: `D${i + 1}`,
    predicted: Math.round(currentDemand + ((predictedDemand - currentDemand) * i) / 13),
  }));

  const forecast = await prisma.demandForecast.create({
    data: {
      farmerId: req.user!.id,
      cropName,
      region: region || 'General',
      currentDemand,
      predictedDemand,
      percentageChange,
      forecastPeriod: period,
      confidence,
      historyData: history,
      modelVersion: 'v1.0-simulated',
    },
  });

  res.json(ok(forecast));
}));

// GET /api/ai/demand/history
router.get('/demand/history', asyncHandler(async (req: AuthRequest, res) => {
  const { crop, page = '1', limit = '10' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { farmerId: req.user!.id };
  if (crop) where.cropName = { contains: String(crop), mode: 'insensitive' };

  const [forecasts, total] = await Promise.all([
    prisma.demandForecast.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.demandForecast.count({ where }),
  ]);
  res.json(ok({ forecasts, total }));
}));

// POST /api/ai/price - get price prediction for a crop
router.post('/price', asyncHandler(async (req: AuthRequest, res) => {
  const { cropName, region, quality } = req.body;

  const marketPrices = await prisma.marketPrice.findMany({
    where: { cropName: { contains: cropName, mode: 'insensitive' } },
    orderBy: { date: 'desc' },
    take: 10,
  });

  const avgMarketPrice = marketPrices.length
    ? marketPrices.reduce((s, p) => s + p.price, 0) / marketPrices.length
    : 2500;

  const qualityMultiplier = { A: 1.15, B: 1.0, C: 0.85 }[quality as string] || 1.0;
  const currentPrice = Math.round(avgMarketPrice * qualityMultiplier);
  const predictedPrice = Math.round(currentPrice * (1 + (Math.random() * 0.1 - 0.03)));
  const minPrice = Math.round(predictedPrice * 0.92);
  const maxPrice = Math.round(predictedPrice * 1.12);
  const confidence = 0.70 + Math.random() * 0.2;

  const prediction = await prisma.pricePrediction.create({
    data: {
      farmerId: req.user!.id,
      cropName,
      region: region || 'General',
      currentPrice,
      predictedPrice,
      minPrice,
      maxPrice,
      confidence,
      priceTrend: predictedPrice > currentPrice ? 'UP' : predictedPrice < currentPrice ? 'DOWN' : 'STABLE',
      modelVersion: 'v1.0-simulated',
      inputData: { quality, region },
    },
  });

  res.json(ok(prediction));
}));

// GET /api/ai/price/history
router.get('/price/history', asyncHandler(async (req: AuthRequest, res) => {
  const { crop, page = '1', limit = '10' } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const where: any = { farmerId: req.user!.id };
  if (crop) where.cropName = { contains: String(crop), mode: 'insensitive' };

  const [predictions, total] = await Promise.all([
    prisma.pricePrediction.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
    prisma.pricePrediction.count({ where }),
  ]);
  res.json(ok({ predictions, total }));
}));

// POST /api/ai/quality - computer vision quality check
router.post('/quality', asyncHandler(async (req: AuthRequest, res) => {
  const { produceId, imageUrl } = req.body;

  // Simulate CV model analysis (replace with real CV API call)
  const qualityScore = Math.round(70 + Math.random() * 28);
  const grade = qualityScore >= 90 ? 'A' : qualityScore >= 75 ? 'B' : 'C';
  const colors = ['Red', 'Orange-Red', 'Bright Red', 'Light Red'];
  const sizes = ['Large', 'Medium', 'Small'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const size = sizes[Math.floor(Math.random() * sizes.length)];
  const hasDefects = Math.random() > 0.8;
  const defects = hasDefects ? 'Minor blemishes detected' : 'No visible defects';
  const confidence = 0.80 + Math.random() * 0.15;

  const check = await prisma.qualityCheck.create({
    data: {
      produceId,
      farmerId: req.user!.id,
      imageUrl,
      qualityScore,
      grade,
      color,
      size,
      defects,
      confidence,
      modelVersion: 'crop-quality-v1',
      status: 'COMPLETED',
      completedAt: new Date(),
    },
  });

  // Update produce with quality data
  if (produceId) {
    await prisma.produce.update({
      where: { id: produceId },
      data: { qualityScore, qualityGrade: grade },
    });
  }

  res.json(ok(check, 'Quality analysis complete'));
}));

// GET /api/ai/quality/:id
router.get('/quality/:id', asyncHandler(async (req: AuthRequest, res) => {
  const check = await prisma.qualityCheck.findFirst({
    where: { id: req.params.id, farmerId: req.user!.id },
  });
  if (!check) return res.status(404).json(fail('Quality check not found', 'NOT_FOUND'));
  res.json(ok(check));
}));

// POST /api/ai/assistant — works for both logged-in and guest users
router.post('/assistant', optionalAuth, asyncHandler(async (req: AuthRequest, res) => {
  const { message, conversationId } = req.body;
  const userId = req.user?.id || GUEST_USER_ID;
  const role = (req.user?.role || 'FARMER') as any;

  let conversation: any = null;
  let dbAvailable = true;

  try {
    if (!req.user) {
      await prisma.user.upsert({
        where: { id: GUEST_USER_ID },
        update: {},
        create: {
          id: GUEST_USER_ID,
          name: 'Guest User',
          email: 'guest@saathi.farmilink',
          passwordHash: 'guest-no-login',
          role: 'FARMER',
          status: 'ACTIVE',
        },
      }).catch(() => {});
    }

    conversation = conversationId
      ? await prisma.aIConversation.findFirst({ where: { id: conversationId, userId } })
      : null;

    if (!conversation) {
      conversation = await prisma.aIConversation.create({
        data: { userId, role, title: message.substring(0, 50) },
      });
    }

    await prisma.aIMessage.create({
      data: { conversationId: conversation.id, role: 'USER', content: message },
    });
  } catch (error) {
    dbAvailable = false;
  }

  let response: string;
  try {
    response = await generateAIResponse(message, userId, role);
  } catch (error) {
    response = "I'm here to help with your farming operations. I can assist with market prices, demand trends, order management, quality checks, government schemes, and farm management. What would you like to know about?";
  }


  if (dbAvailable && conversation) {
    try {
      await prisma.aIMessage.create({
        data: { conversationId: conversation.id, role: 'AI', content: response },
      });
    } catch (error) {
      // Ignore save errors
    }
  }

  res.json(ok({ response, conversationId: conversation?.id || '' }));
}));

// GET /api/ai/assistant/conversations — requires auth
router.get('/assistant/conversations', authenticate, asyncHandler(async (req: AuthRequest, res) => {
  const conversations = await prisma.aIConversation.findMany({
    where: { userId: req.user!.id },
    orderBy: { updatedAt: 'desc' },
    take: 20,
    include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
  res.json(ok(conversations));
}));

async function generateAIResponse(message: string, userId: string, role: string): Promise<string> {
  try {
    // Gather user context
    const profile = await prisma.farmerProfile.findUnique({ where: { userId } });
    const farms = profile ? await prisma.farm.findMany({ where: { farmerId: profile.id } }) : [];
    const produce = profile ? await prisma.produce.findMany({ where: { farmerId: profile.id } }) : [];
    const orders = await prisma.order.findMany({ where: { sellerId: userId } });

    const context = {
      farms: farms.length,
      totalAcreage: farms.reduce((s, f) => s + f.totalAcreage, 0),
      produceListings: produce.length,
      activeOrders: orders.filter(o => ['PENDING', 'ACCEPTED', 'CONFIRMED'].includes(o.status)).length,
      completedOrders: orders.filter(o => o.status === 'DELIVERED').length,
      village: profile?.village,
    };

    // Use AI service to generate response
    return await aiService.generateAssistantResponse(message, role, context);
  } catch (error) {
    console.error('AI Response Error:', error);
    
    // Fallback to rule-based responses if AI service fails
    const lower = message.toLowerCase();
    const profile = await prisma.farmerProfile.findUnique({ where: { userId } }).catch(() => null);
    const farms = profile ? await prisma.farm.findMany({ where: { farmerId: profile.id } }).catch(() => []) : [];
    const produce = profile ? await prisma.produce.findMany({ where: { farmerId: profile.id } }).catch(() => []) : [];
    const orders = await prisma.order.findMany({ where: { sellerId: userId } }).catch(() => []);

    if (lower.includes('demand') && (lower.includes('tomato') || lower.includes('crop'))) {
      const tomatoProduce = produce.filter((p) => p.cropName.toLowerCase().includes('tomato'));
      return `Based on current marketplace data, tomato demand in your region is showing a positive trend. You have ${tomatoProduce.length} active tomato listing(s). Consider listing within the next 7 days for optimal pricing.`;
    }

    if (lower.includes('price') || lower.includes('cost')) {
      const avgPrice = produce.length
        ? Math.round(produce.reduce((s, p) => s + (p.expectedPrice || 0), 0) / produce.length)
        : 2700;
      return `Based on recent mandi prices and your listings, the average expected price is around ₹${avgPrice}/quintal. Current market conditions suggest stable to slight upward movement. I recommend monitoring for 5-7 days before listing if price is your priority.`;
    }

    if (lower.includes('order')) {
      const pending = orders.filter((o) => o.status === 'PENDING').length;
      return `You have ${pending} pending order(s). As a farmer, you can accept or reject pending orders from your Orders dashboard. Accepted orders will reserve inventory automatically.`;
    }

    if (lower.includes('harvest') || lower.includes('farm')) {
      return `You have ${farms.length} farm(s) registered. ${profile?.village ? `Located in ${profile.village}` : ''}. Your total cultivated area is ${farms.reduce((s, f) => s + f.totalAcreage, 0)} acres. You can manage farms from the My Farm section.`;
    }

    if (lower.includes('scheme') || lower.includes('government') || lower.includes('subsidy')) {
      return `There are several government schemes available for farmers including PM-KISAN (₹6,000/yr direct income support), Agri Infrastructure Fund (3% interest subvention for cold storage/packhouse), and PMFBY crop insurance. Visit the Schemes section to see which ones you're eligible for based on your state and crops.`;
    }

    if (lower.includes('payment') || lower.includes('money') || lower.includes('earning')) {
      const paid = orders.filter((o) => o.status === 'DELIVERED').reduce((s, o) => s + o.totalAmount, 0);
      return `Your total completed earnings are ₹${paid.toLocaleString()}. Payments are released to your account within 24-48 hours after order delivery. You can view detailed payment history in the Payments section.`;
    }

    return `I'm here to help with your farming operations. I can assist with:\n• Market prices and demand trends\n• Order management\n• Quality check analysis\n• Government schemes\n• Farm management\n• Payment status\n\nWhat would you like to know about?`;
  }
}

export default router;
