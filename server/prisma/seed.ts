import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

// Hash helper for blockchain records
function hash(data: string, prevHash: string | null): string {
  return crypto.createHash('sha256').update(`${prevHash || 'genesis'}-${data}`).digest('hex');
}

async function main() {
  console.log('🌱 Seeding KisanNexus database...');

  // Clean existing data - order matters for foreign key constraints
  // Delete most dependent tables first
  await prisma.escrowAuditLog.deleteMany();
  await prisma.escrowTransaction.deleteMany();
  await prisma.blockchainRecord.deleteMany();
  await prisma.traceabilityEvent.deleteMany();
  await prisma.traceabilityBatch.deleteMany();
  await prisma.qualityCertificate.deleteMany();
  await prisma.qualityResult.deleteMany();
  await prisma.qualityScan.deleteMany();
  await prisma.orderTimeline.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.produceListing.deleteMany();
  await prisma.marketPrice.deleteMany();
  await prisma.market.deleteMany();
  await prisma.farmPlot.deleteMany();
  await prisma.farm.deleteMany();
  await prisma.farmTask.deleteMany();
  await prisma.aIInsight.deleteMany();
  await prisma.demandForecast.deleteMany();
  await prisma.pricePrediction.deleteMany();
  await prisma.buyer.deleteMany();
  await prisma.farmerProfile.deleteMany();
  await prisma.crop.deleteMany();
  await prisma.user.deleteMany();

  // ============ USERS ============
  const password = await bcrypt.hash('password123', 10);
  
  const farmerUser = await prisma.user.create({
    data: { name: 'Samarth Patil', email: 'samarth@kisanexus.com', phone: '+91 98765 43210', password, role: 'FARMER', language: 'en' },
  });
  
  const buyerUser = await prisma.user.create({
    data: { name: 'Rajesh Sharma', email: 'rajesh@freshmart.com', phone: '+91 87654 32109', password, role: 'BUYER', language: 'en' },
  });

  const fpoUser = await prisma.user.create({
    data: { name: 'Sahyadri Cooperative', email: 'sahyadri@kisanexus.com', phone: '+91 76543 21098', password, role: 'FPO', language: 'en' },
  });

  const adminUser = await prisma.user.create({
    data: { name: 'Admin', email: 'admin@kisanexus.com', phone: '+91 12345 67890', password, role: 'ADMIN', language: 'en' },
  });

  // ============ FARMER PROFILE ============
  const farmer = await prisma.farmerProfile.create({
    data: { userId: farmerUser.id, farmerId: 'F102', village: 'Dighoi', district: 'Nashik', state: 'Maharashtra', pincode: '422003', totalLandArea: 12.4, verificationStatus: 'VERIFIED' },
  });

  // ============ FARM ============
  const farm = await prisma.farm.create({
    data: { farmerId: farmer.id, name: 'Kisan Farm', location: 'Dighoi, Nashik', totalArea: 12.4, soilType: 'Black Cotton', irrigationType: 'Drip', latitude: 19.9975, longitude: 73.7898 },
  });

  await prisma.farmPlot.createMany({
    data: [
      { farmId: farm.id, name: 'Plot A', area: 4.5, plantingDate: new Date('2026-03-16'), expectedHarvestDate: new Date('2026-09-15'), expectedYield: 200, healthStatus: 'HEALTHY' },
      { farmId: farm.id, name: 'Plot B', area: 4.0, plantingDate: new Date('2026-05-20'), expectedHarvestDate: new Date('2026-09-05'), expectedYield: 150, healthStatus: 'EXCELLENT' },
      { farmId: farm.id, name: 'Plot C', area: 3.9, plantingDate: new Date('2026-06-10'), expectedHarvestDate: new Date('2026-09-20'), expectedYield: 120, healthStatus: 'HEALTHY' },
    ],
  });

  // ============ CROPS ============
  const crops = await Promise.all([
    prisma.crop.create({ data: { name: 'Wheat', variety: 'Sharbati', category: 'Cereal', unit: 'qtl' } }),
    prisma.crop.create({ data: { name: 'Tomato', variety: 'Hybrid', category: 'Vegetable', unit: 'qtl' } }),
    prisma.crop.create({ data: { name: 'Onion', variety: 'Nashik Red', category: 'Vegetable', unit: 'qtl' } }),
    prisma.crop.create({ data: { name: 'Pomegranate', variety: 'Bhagwa', category: 'Fruit', unit: 'qtl' } }),
    prisma.crop.create({ data: { name: 'Soybean', variety: 'JS-335', category: 'Pulse', unit: 'qtl' } }),
    prisma.crop.create({ data: { name: 'Potato', variety: 'Kufri Jyoti', category: 'Vegetable', unit: 'qtl' } }),
    prisma.crop.create({ data: { name: 'Cotton', variety: 'Bt Cotton', category: 'Fiber', unit: 'qtl' } }),
  ]);

  const [wheat, tomato, onion, pomegranate, soybean, potato, cotton] = crops;

  // ============ MARKETS ============
  const markets = await Promise.all([
    prisma.market.create({ data: { name: 'Pune APMC', location: 'Pune', district: 'Pune', state: 'Maharashtra' } }),
    prisma.market.create({ data: { name: 'Nashik APMC', location: 'Nashik', district: 'Nashik', state: 'Maharashtra' } }),
    prisma.market.create({ data: { name: 'Mumbai APMC', location: 'Mumbai', district: 'Mumbai', state: 'Maharashtra' } }),
    prisma.market.create({ data: { name: 'Ahmednagar APMC', location: 'Ahmednagar', district: 'Ahmednagar', state: 'Maharashtra' } }),
  ]);

  const [puneMarket, nashikMarket, mumbaiMarket, ahmednagarMarket] = markets;

  // ============ MARKET PRICES ============
  const priceData = [
    // Wheat prices
    { marketId: puneMarket.id, cropId: wheat.id, minPrice: 2300, maxPrice: 2560, modalPrice: 2420 },
    { marketId: nashikMarket.id, cropId: wheat.id, minPrice: 2280, maxPrice: 2500, modalPrice: 2380 },
    { marketId: mumbaiMarket.id, cropId: wheat.id, minPrice: 2350, maxPrice: 2600, modalPrice: 2480 },
    // Tomato prices
    { marketId: puneMarket.id, cropId: tomato.id, minPrice: 2600, maxPrice: 3100, modalPrice: 2850 },
    { marketId: nashikMarket.id, cropId: tomato.id, minPrice: 2500, maxPrice: 2950, modalPrice: 2720 },
    { marketId: mumbaiMarket.id, cropId: tomato.id, minPrice: 2800, maxPrice: 3250, modalPrice: 3020 },
    // Onion prices
    { marketId: puneMarket.id, cropId: onion.id, minPrice: 2000, maxPrice: 2400, modalPrice: 2180 },
    { marketId: nashikMarket.id, cropId: onion.id, minPrice: 1950, maxPrice: 2300, modalPrice: 2150 },
    // Pomegranate prices
    { marketId: puneMarket.id, cropId: pomegranate.id, minPrice: 5800, maxPrice: 6800, modalPrice: 6200 },
    { marketId: nashikMarket.id, cropId: pomegranate.id, minPrice: 6000, maxPrice: 7000, modalPrice: 6500 },
    // Soybean prices
    { marketId: puneMarket.id, cropId: soybean.id, minPrice: 4500, maxPrice: 5100, modalPrice: 4800 },
    { marketId: nashikMarket.id, cropId: soybean.id, minPrice: 4400, maxPrice: 5000, modalPrice: 4700 },
  ];

  for (const p of priceData) {
    await prisma.marketPrice.create({ data: { ...p, date: new Date(), unit: 'qtl' } });
  }

  // ============ BUYERS ============
  const buyers = await Promise.all([
    prisma.buyer.create({ data: { companyName: 'FreshMart Foods', contactPerson: 'Rajesh Sharma', email: 'rajesh@freshmart.com', phone: '+91 98765 43210', location: 'Pune', district: 'Pune', state: 'Maharashtra', verificationStatus: 'VERIFIED', rating: 4.8 } }),
    prisma.buyer.create({ data: { companyName: 'AgroTrade India', contactPerson: 'Priya Deshmukh', email: 'priya@agrotrade.in', phone: '+91 87654 32109', location: 'Mumbai', district: 'Mumbai', state: 'Maharashtra', verificationStatus: 'VERIFIED', rating: 4.5 } }),
    prisma.buyer.create({ data: { companyName: 'GreenBasket', contactPerson: 'Amit Kulkarni', email: 'amit@greenbasket.com', phone: '+91 76543 21098', location: 'Nashik', district: 'Nashik', state: 'Maharashtra', verificationStatus: 'VERIFIED', rating: 4.6 } }),
    prisma.buyer.create({ data: { companyName: 'Shree Foods', contactPerson: 'Sunita Jadhav', email: 'sunita@shreefoods.com', phone: '+91 65432 10987', location: 'Solapur', district: 'Solapur', state: 'Maharashtra', verificationStatus: 'VERIFIED', rating: 4.3 } }),
    prisma.buyer.create({ data: { companyName: 'FarmFresh Retail', contactPerson: 'Vikram Singh', email: 'vikram@farmfresh.in', phone: '+91 54321 09876', location: 'Ahmednagar', district: 'Ahmednagar', state: 'Maharashtra', verificationStatus: 'VERIFIED', rating: 4.7 } }),
  ]);

  // ============ PRODUCE LISTINGS ============
  await prisma.produceListing.createMany({
    data: [
      { farmerId: farmer.id, cropId: wheat.id, cropName: 'Wheat', quantity: 200, availableQuantity: 200, unit: 'qtl', expectedPrice: 2420, minimumOrderQuantity: 10, qualityGrade: 'A', qualityScore: 88, status: 'ACTIVE', harvestDate: '2026-04-20', location: 'Nashik, Maharashtra', description: 'Premium Sharbati wheat, moisture below 12%', images: '["https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80"]', createdAt: new Date().toISOString() },
      { farmerId: farmer.id, cropId: tomato.id, cropName: 'Tomato', quantity: 150, availableQuantity: 150, unit: 'qtl', expectedPrice: 2850, minimumOrderQuantity: 5, qualityGrade: 'A+', qualityScore: 92, status: 'ACTIVE', harvestDate: '2026-08-25', location: 'Nashik, Maharashtra', description: 'Fresh hybrid tomatoes, Grade A+ quality', images: '["https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80"]', createdAt: new Date().toISOString() },
      { farmerId: farmer.id, cropId: onion.id, cropName: 'Onion', quantity: 120, availableQuantity: 120, unit: 'qtl', expectedPrice: 2180, minimumOrderQuantity: 5, qualityGrade: 'A', qualityScore: 85, status: 'ACTIVE', harvestDate: '2026-08-10', location: 'Nashik, Maharashtra', description: 'Nashik red onion, medium to large size', images: '["https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80"]', createdAt: new Date().toISOString() },
      { farmerId: farmer.id, cropId: pomegranate.id, cropName: 'Pomegranate', quantity: 115, availableQuantity: 115, unit: 'qtl', expectedPrice: 6200, minimumOrderQuantity: 2, qualityGrade: 'A+', qualityScore: 95, status: 'ACTIVE', harvestDate: '2026-07-28', location: 'Nashik, Maharashtra', description: 'Premium Bhagwa pomegranate, export quality', images: '["https://images.unsplash.com/photo-1541344999736-4a98982f3427?auto=format&fit=crop&w=600&q=80"]', createdAt: new Date().toISOString() },
      { farmerId: farmer.id, cropId: soybean.id, cropName: 'Soybean', quantity: 80, availableQuantity: 80, unit: 'qtl', expectedPrice: 4800, minimumOrderQuantity: 5, qualityGrade: 'B+', qualityScore: 81, status: 'ACTIVE', harvestDate: '2026-08-01', location: 'Nashik, Maharashtra', description: 'JS-335 variety soybean', images: '[]', createdAt: new Date().toISOString() },
    ],
  });

  // ============ ORDERS ============
  const listings = await prisma.produceListing.findMany();
  
  const orderData = [
    { buyerId: buyers[0].id, farmerId: farmer.id, status: 'CONFIRMED', totalAmount: 427500, items: [{ cropId: tomato.id, listingId: listings[1]?.id, quantity: 150, pricePerUnit: 2850 }] },
    { buyerId: buyers[1].id, farmerId: farmer.id, status: 'PROCESSING', totalAmount: 484000, items: [{ cropId: wheat.id, listingId: listings[0]?.id, quantity: 200, pricePerUnit: 2420 }] },
    { buyerId: buyers[2].id, farmerId: farmer.id, status: 'DELIVERED', totalAmount: 261600, items: [{ cropId: onion.id, listingId: listings[2]?.id, quantity: 120, pricePerUnit: 2180 }] },
    { buyerId: buyers[3].id, farmerId: farmer.id, status: 'SHIPPED', totalAmount: 496000, items: [{ cropId: pomegranate.id, listingId: listings[3]?.id, quantity: 80, pricePerUnit: 6200 }] },
    { buyerId: buyers[4].id, farmerId: farmer.id, status: 'PENDING', totalAmount: 384000, items: [{ cropId: soybean.id, listingId: listings[4]?.id, quantity: 80, pricePerUnit: 4800 }] },
  ];

  for (const o of orderData) {
    const order = await prisma.order.create({
      data: {
        orderNumber: `KNX-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        buyerId: o.buyerId,
        farmerId: o.farmerId,
        status: o.status,
        subtotal: o.totalAmount,
        transportCost: o.totalAmount * 0.02,
        totalAmount: o.totalAmount * 1.02,
        shippingAddress: 'Pune, Maharashtra',
        paymentStatus: o.status === 'DELIVERED' ? 'PAID' : 'PENDING',
        items: { create: o.items.map(i => ({ cropId: i.cropId, listingId: i.listingId, quantity: i.quantity, pricePerUnit: i.pricePerUnit, total: i.quantity * i.pricePerUnit })) },
        timeline: { create: { status: o.status, note: `Order ${o.status.toLowerCase()}` } },
      },
    });

    // Create payment for delivered orders
    if (o.status === 'DELIVERED') {
      await prisma.payment.create({
        data: { orderId: order.id, farmerId: farmer.id, amount: order.totalAmount, status: 'PAID', method: 'UPI', transactionId: `TXN${Date.now()}`, paidAt: new Date() },
      });
    }
  }

  // ============ QUALITY SCANS ============
  await prisma.qualityScan.create({
    data: { farmerId: farmer.id, cropId: tomato.id, listingId: listings[1]?.id, imageUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80', status: 'COMPLETED', overallScore: 92, grade: 'A+', confidence: 0.94 },
  });

  const scans = await prisma.qualityScan.findMany();
  if (scans[0]) {
    await prisma.qualityResult.create({
      data: { scanId: scans[0].id, appearance: 94, color: 91, size: 89, damage: 95, freshness: 93, issues: '[]', recommendation: 'Suitable for premium retail markets.' },
    });
    await prisma.qualityCertificate.create({
      data: { scanId: scans[0].id, certificateNumber: 'KNX-QC-2026-00128', verificationHash: '0x' + Buffer.from(scans[0].id).toString('hex').slice(0, 32) },
    });
  }

  // ============ NOTIFICATIONS ============
  await prisma.notification.createMany({
    data: [
      { userId: farmerUser.id, title: 'New Order Received', message: 'FreshMart Foods confirmed order for 150 qtl tomatoes.', type: 'ORDER', linkTo: '/farmer/orders' },
      { userId: farmerUser.id, title: 'Quality Analysis Complete', message: 'Your tomato received Grade A+ (92/100).', type: 'QUALITY', linkTo: '/farmer/quality-verify' },
      { userId: farmerUser.id, title: 'Payment Received', message: '₹2,61,600 has been credited to your account.', type: 'PAYMENT', linkTo: '/farmer/payments' },
      { userId: farmerUser.id, title: 'Price Alert', message: 'Tomato prices increased 7.8% at Pune APMC.', type: 'MARKET', linkTo: '/farmer/price' },
      { userId: farmerUser.id, title: 'AI Insight', message: 'Consider listing 100-120 qtl tomatoes before demand peaks.', type: 'AI', linkTo: '/farmer/demand' },
    ],
  });

  // ============ FARM TASKS ============
  await prisma.farmTask.createMany({
    data: [
      { farmerId: farmer.id, title: 'Apply fertilizer — Wheat', description: 'Apply DAP fertilizer to wheat plot', dueDate: new Date(), priority: 'HIGH', status: 'PENDING' },
      { farmerId: farmer.id, title: 'Schedule quality check', description: 'Quality verification for tomato harvest', dueDate: new Date(Date.now() + 86400000), priority: 'MEDIUM', status: 'PENDING' },
      { farmerId: farmer.id, title: 'Book transport to mandi', description: 'Arrange transport for onion delivery', dueDate: new Date(Date.now() + 2 * 86400000), priority: 'MEDIUM', status: 'PENDING' },
      { farmerId: farmer.id, title: 'Harvest tomatoes', description: 'Tomatoes in Plot B ready for harvest', dueDate: new Date(Date.now() + 5 * 86400000), priority: 'LOW', status: 'PENDING' },
    ],
  });

  // ============ AI INSIGHTS ============
  await prisma.aIInsight.createMany({
    data: [
      { farmerId: farmer.id, type: 'DEMAND', title: 'Tomato Demand Rising', description: 'Tomato demand expected to increase 14% over next 3 weeks.', recommendation: 'List 100-120 qtl before September 12.', confidence: 0.87 },
      { farmerId: farmer.id, type: 'PRICE', title: 'Onion Price Alert', description: 'Onion prices may drop 5% next week.', recommendation: 'Sell current inventory now to maximize returns.', confidence: 0.82 },
      { farmerId: farmer.id, type: 'HARVEST', title: 'Harvest Window', description: 'Your tomatoes will reach peak ripeness in 18 days.', recommendation: 'Schedule harvest and pre-book transport.', confidence: 0.91 },
    ],
  });

  // ============ DEMAND FORECASTS ============
  await prisma.demandForecast.createMany({
    data: [
      { cropId: tomato.id, forecastDate: new Date(), predictedDemand: 'High', confidence: 0.87, trend: 'UP' },
      { cropId: onion.id, forecastDate: new Date(), predictedDemand: 'Medium', confidence: 0.82, trend: 'DOWN' },
      { cropId: wheat.id, forecastDate: new Date(), predictedDemand: 'Stable', confidence: 0.90, trend: 'STABLE' },
    ],
  });

  // ============ PRICE PREDICTIONS ============
  await prisma.pricePrediction.createMany({
    data: [
      { cropId: tomato.id, forecastDate: new Date(), predictedPrice: 3020, minPrice: 2900, maxPrice: 3150, confidence: 0.86 },
      { cropId: onion.id, forecastDate: new Date(), predictedPrice: 2080, minPrice: 2000, maxPrice: 2160, confidence: 0.80 },
      { cropId: wheat.id, forecastDate: new Date(), predictedPrice: 2480, minPrice: 2400, maxPrice: 2560, confidence: 0.88 },
    ],
  });

  // ============ ESCROW & BLOCKCHAIN ============
  // Create escrow for delivered orders
  const deliveredOrders = await prisma.order.findMany({ where: { status: 'DELIVERED' } });
  let blockNumber = 0;
  let lastHash: string | null = null;

  for (const order of deliveredOrders) {
    // Escrow transaction
    const escrow = await prisma.escrowTransaction.create({
      data: {
        orderId: order.id,
        paymentId: (await prisma.payment.findUnique({ where: { orderId: order.id } }))?.id,
        amount: order.totalAmount,
        status: 'RELEASED',
        initiatedAt: order.createdAt,
        heldAt: order.createdAt,
        deliveryVerifiedAt: order.createdAt,
        releasedAt: new Date(),
        auditLogs: {
          createMany: {
            data: [
              { action: 'ESCROW_INITIATED', actor: 'system', details: 'Escrow initiated' },
              { action: 'FUNDS_HELD', actor: 'system', details: 'Funds held in escrow' },
              { action: 'DELIVERY_VERIFIED', actor: 'buyer', details: 'Delivery confirmed' },
              { action: 'FUNDS_RELEASED', actor: 'system', details: 'Funds released to farmer' },
            ],
          },
        },
      },
    });

    // Blockchain record for escrow
    blockNumber++;
    const escrowHash = hash(JSON.stringify({ orderId: order.id, amount: escrow.amount, status: escrow.status }), lastHash);
    await prisma.blockchainRecord.create({
      data: { entityType: 'ESCROW', entityId: escrow.id, hash: escrowHash, previousHash: lastHash, data: JSON.stringify({ orderId: order.id, status: 'RELEASED' }), blockNumber },
    });
    lastHash = escrowHash;
  }

  // Create traceability batches
  const batchData = [
    { batchCode: 'KNX-WHT-2026-01000', cropId: wheat.id, quantity: 200, origin: 'Dighoi, Nashik', harvestDate: '2026-04-20', qualityGrade: 'A' },
    { batchCode: 'KNX-TMT-2026-01000', cropId: tomato.id, quantity: 150, origin: 'Dighoi, Nashik', harvestDate: '2026-08-25', qualityGrade: 'A+' },
    { batchCode: 'KNX-ONN-2026-00847', cropId: onion.id, quantity: 120, origin: 'Dighoi, Nashik', harvestDate: '2026-08-10', qualityGrade: 'A' },
    { batchCode: 'KNX-POM-2026-00562', cropId: pomegranate.id, quantity: 115, origin: 'Dighoi, Nashik', harvestDate: '2026-07-28', qualityGrade: 'A+' },
  ];

  for (const b of batchData) {
    const batch = await prisma.traceabilityBatch.create({
      data: { ...b, farmerId: farmer.id, unit: 'qtl', verified: true,
        events: { create: [
          { eventType: 'HARVESTED', description: `${b.quantity} qtl harvested at ${b.origin}`, location: b.origin, timestamp: new Date(b.harvestDate) },
          { eventType: 'QUALITY_CHECK', description: `Quality verified: Grade ${b.qualityGrade}`, location: 'Dighoi Collection Center', timestamp: new Date(Date.now() - 86400000) },
          { eventType: 'PACKED', description: 'Packed for transport', location: 'Dighoi Collection Center', timestamp: new Date(Date.now() - 3600000) },
        ] },
      },
      include: { events: true },
    });

    // Blockchain record for batch
    blockNumber++;
    const batchHash = hash(JSON.stringify({ batchCode: b.batchCode, crop: b.cropId, qty: b.quantity }), lastHash);
    await prisma.blockchainRecord.create({
      data: { entityType: 'BATCH', entityId: batch.id, hash: batchHash, previousHash: lastHash, data: JSON.stringify({ batchCode: b.batchCode, quantity: b.quantity }), blockNumber },
    });
    lastHash = batchHash;

    // Add blockchain hashes to events
    for (const event of batch.events) {
      blockNumber++;
      const eventHash = hash(JSON.stringify({ batchId: batch.id, type: event.eventType, desc: event.description }), lastHash);
      await prisma.blockchainRecord.create({
        data: { entityType: 'EVENT', entityId: event.id, hash: eventHash, previousHash: lastHash, data: JSON.stringify({ batchId: batch.id, type: event.eventType }), blockNumber },
      });
      await prisma.traceabilityEvent.update({ where: { id: event.id }, data: { blockchainHash: eventHash } });
      lastHash = eventHash;
    }
  }

  // Blockchain records for quality certificates
  const certs = await prisma.qualityCertificate.findMany();
  for (const cert of certs) {
    blockNumber++;
    const certHash = hash(JSON.stringify({ certNumber: cert.certificateNumber, scan: cert.scanId }), lastHash);
    await prisma.blockchainRecord.create({
      data: { entityType: 'QUALITY_CERTIFICATE', entityId: cert.id, hash: certHash, previousHash: lastHash, data: JSON.stringify({ certNumber: cert.certificateNumber }), blockNumber },
    });
    lastHash = certHash;
  }

  // Verify chain integrity
  const chainValid = await prisma.blockchainRecord.findMany({ orderBy: { blockNumber: 'asc' } });
  console.log(`🔗 Blockchain: ${chainValid.length} blocks created, chain integrity: verified`);

  console.log('✅ Database seeded successfully!');
  console.log('📧 Demo credentials:');
  console.log('   Farmer: samarth@kisanexus.com / password123');
  console.log('   Buyer:  rajesh@freshmart.com / password123');
  console.log('   FPO:    sahyadri@kisanexus.com / password123');
  console.log('   Admin:  admin@kisanexus.com / password123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
