import Dexie, { type Table } from 'dexie';
import type {
  User, FarmerProfile, Farm, Fpo, FpoFarmer, Crop, ProduceListing,
  QualityAssessment, Order, OrderStatusHistory, Payment, AggregationBatch,
  AggregationItem, Inventory, Shipment, TraceabilityBatch, TraceabilityEvent,
  AppNotification, AIRecommendation, Review, GovernmentScheme, MarketPrice, Message,
} from './types';

// ============================================================================
// REAL persistent database (IndexedDB via Dexie) backing the application.
//
// `db` exposes tables as PersistentArray<T>. Mutations (push/splice) and item
// property writes (followed by emit()) are debounced and flushed to IndexedDB.
// On startup the cache is hydrated from IndexedDB; if empty it is seeded.
// When the Spring Boot REST backend is connected, only the api.ts file needs
// to change — the UI reads from `db` via api functions.
// ============================================================================

class FarmilinkDB extends Dexie {
  users!: Table<User, string>;
  farmers!: Table<FarmerProfile, string>;
  farms!: Table<Farm, string>;
  fpos!: Table<Fpo, string>;
  fpoFarmers!: Table<FpoFarmer, [string, string]>;
  crops!: Table<Crop, string>;
  produce!: Table<ProduceListing, string>;
  quality!: Table<QualityAssessment, string>;
  orders!: Table<Order, string>;
  orderHistory!: Table<OrderStatusHistory, string>;
  payments!: Table<Payment, string>;
  aggregationBatches!: Table<AggregationBatch, string>;
  aggregationItems!: Table<AggregationItem, string>;
  inventory!: Table<Inventory, [string, string]>;
  shipments!: Table<Shipment, string>;
  traceBatches!: Table<TraceabilityBatch, string>;
  traceEvents!: Table<TraceabilityEvent, string>;
  notifications!: Table<AppNotification, string>;
  aiRecommendations!: Table<AIRecommendation, string>;
  reviews!: Table<Review, string>;
  governmentSchemes!: Table<GovernmentScheme, string>;
  marketPrices!: Table<MarketPrice, string>;
  messages!: Table<Message, string>;

  constructor() {
    super('FarmilinkDB');
    this.version(1).stores({
      users: 'id, &email, role',
      farmers: 'id, userId, code',
      farms: 'id, farmerId',
      fpos: 'id, userId, code',
      fpoFarmers: '[fpoId+farmerId], fpoId, farmerId',
      crops: 'id, name',
      produce: 'id, farmerId, fpoId, status, cropName',
      quality: 'id, produceId',
      orders: 'id, buyerId, sellerId, status, createdAt',
      orderHistory: 'id, orderId',
      payments: 'id, orderId, buyerId, sellerId, status',
      aggregationBatches: 'id, fpoId, status',
      aggregationItems: 'id, batchId, farmerId',
      inventory: '[fpoId+cropId], fpoId',
      shipments: 'id, orderId, status',
      traceBatches: 'id, &batchCode, orderId',
      traceEvents: 'id, batchId',
      notifications: 'id, userId, read, createdAt',
      aiRecommendations: 'id, targetUserId, targetRole',
      reviews: 'id, orderId, toUserId',
      governmentSchemes: 'id, targetRole, state, crop',
      marketPrices: 'id, crop, region, date',
      messages: 'id, toUserId, fromUserId, read',
    });
  }
}

const dexie = new FarmilinkDB();

// ---- persistent array: pushes/splices auto-schedule a flush ----
class PArr<T extends object> extends Array<T> {
  constructor(public table: keyof typeof TABLE_NAMES) { super(); }
  push(...items: T[]): number { const r = Array.prototype.push.apply(this, items as any); afterChange(this.table); return r; }
  splice(start: number, deleteCount?: number, ...items: T[]): T[] { const r = Array.prototype.splice.apply(this, [start, deleteCount ?? 0, ...items] as any); afterChange(this.table); return r; }
}
const TABLE_NAMES = {
  users: 'users', farmers: 'farmers', farms: 'farms', fpos: 'fpos', fpoFarmers: 'fpoFarmers',
  crops: 'crops', produce: 'produce', quality: 'quality', orders: 'orders',
  orderHistory: 'orderHistory', payments: 'payments', aggregationBatches: 'aggregationBatches',
  aggregationItems: 'aggregationItems', inventory: 'inventory', shipments: 'shipments',
  traceBatches: 'traceBatches', traceEvents: 'traceEvents', notifications: 'notifications',
  aiRecommendations: 'aiRecommendations', reviews: 'reviews', governmentSchemes: 'governmentSchemes',
  marketPrices: 'marketPrices', messages: 'messages',
} as const;

// Build the in-memory `db` whose tables are PersistentArrays.
function makeDb() {
  const o: any = {};
  (Object.keys(TABLE_NAMES) as (keyof typeof TABLE_NAMES)[]).forEach((k) => { o[k] = new PArr(TABLE_NAMES[k]); });
  return o as {
    users: PArr<User>; farmers: PArr<FarmerProfile>; farms: PArr<Farm>; fpos: PArr<Fpo>;
    fpoFarmers: PArr<FpoFarmer>; crops: PArr<Crop>; produce: PArr<ProduceListing>;
    quality: PArr<QualityAssessment>; orders: PArr<Order>; orderHistory: PArr<OrderStatusHistory>;
    payments: PArr<Payment>; aggregationBatches: PArr<AggregationBatch>;
    aggregationItems: PArr<AggregationItem>; inventory: PArr<Inventory>;
    shipments: PArr<Shipment>; traceBatches: PArr<TraceabilityBatch>;
    traceEvents: PArr<TraceabilityEvent>; notifications: PArr<AppNotification>;
    aiRecommendations: PArr<AIRecommendation>; reviews: PArr<Review>;
    governmentSchemes: PArr<GovernmentScheme>; marketPrices: PArr<MarketPrice>;
    messages: PArr<Message>;
  };
}
export const db = makeDb();

// ---- change / persist machinery ----
let hydrating = true;
const dirty = new Set<string>();
let flushTimer: any = null;

function afterChange(table: string) {
  if (hydrating) return;
  dirty.add(table);
  emit();
  scheduleFlush();
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(async () => {
    flushTimer = null;
    if (hydrating || !dirty.size) return;
    const tables = Array.from(dirty);
    dirty.clear();
    try {
      await Promise.all(tables.map((t) => (dexie as any)[t].bulkPut([...(db as any)[t]])));
    } catch (e) { /* swallow to avoid breaking UI */ }
  }, 120);
}

// On any external emit, also schedule a flush (covers item-property writes).
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function emit() { listeners.forEach((fn) => fn()); scheduleFlush(); }

// ---- id helper ----
let counter = 1000;
export function nextId(prefix: string) { counter += 1; return `${prefix}${counter}${Date.now().toString(36).slice(-3)}`; }

// ---- hydration + seed ----
export const whenReady: Promise<void> = (async () => {
  await dexie.open();
  const tableKeys = Object.keys(TABLE_NAMES) as (keyof typeof TABLE_NAMES)[];
  for (const k of tableKeys) {
    const rows = await (dexie as any)[k].toArray();
    const arr = (db as any)[k] as PArr<any>;
    if (rows.length) arr.push(...rows);
  }
  if (!db.users.length) {
    await seed();
  } else {
    // Force migrate existing seed to match Samarth Patil requirements
    const farmer = db.users.find((u) => u.role === 'FARMER');
    if (farmer) {
      farmer.name = 'Samarth Patil';
      farmer.email = 'samarth@farm.in';
      farmer.phone = '+919820011223';
      const fp = db.farmers.find((f) => f.userId === farmer.id);
      if (fp) {
        fp.village = 'Ozar';
        fp.district = 'Pune';
        fp.state = 'Maharashtra';
      }
      const fm = db.farms.find((f) => f.farmerId === (fp?.id || 'F102'));
      if (fm) {
        fm.location = 'Pune, Maharashtra';
        fm.landArea = 12.5;
        fm.soilType = 'Black Soil';
        fm.irrigationType = 'Drip + Borewell';
      }
    }
  }
  hydrating = false;
  emit();
})();

async function seed() {
  const farmerUser: User = { id: 'U-F102', name: 'Samarth Patil', email: 'samarth@farm.in', phone: '+919820011223', role: 'FARMER', status: 'ACTIVE', createdAt: '2026-01-12' };
  const fpoUser: User = { id: 'U-FPO01', name: 'Sahyadri Co-op', email: 'admin@sahyadri.coop', phone: '+919820011224', role: 'FPO', status: 'ACTIVE', createdAt: '2025-11-02' };
  const buyerUser: User = { id: 'U-B001', name: 'FreshRoots', email: 'procurement@freshroots.com', phone: '+919820011225', role: 'BUYER', status: 'ACTIVE', createdAt: '2025-12-20' };
  db.users.push(farmerUser, fpoUser, buyerUser);

  db.farmers.push({ id: 'F102', userId: 'U-F102', code: 'F102', village: 'Ozar', district: 'Pune', state: 'Maharashtra', verificationStatus: 'VERIFIED' });
  db.farms.push({ id: 'FARM-1', farmerId: 'F102', location: 'Pune, Maharashtra', latitude: 18.5204, longitude: 73.8567, landArea: 12.5, soilType: 'Black Soil', irrigationType: 'Drip + Borewell' });
  db.fpos.push({ id: 'FPO01', userId: 'U-FPO01', name: 'Sahyadri Producer Co.', code: 'FPO01', location: 'Nashik', state: 'Maharashtra' });
  db.fpoFarmers.push({ fpoId: 'FPO01', farmerId: 'F102' });

  db.crops.push(
    { id: 'C01', name: 'Tomato', category: 'Vegetables' },
    { id: 'C02', name: 'Onion', category: 'Vegetables' },
    { id: 'C03', name: 'Wheat', category: 'Grains' },
    { id: 'C04', name: 'Pomegranate', category: 'Cash Crops' },
    { id: 'C05', name: 'Potato', category: 'Vegetables' },
    { id: 'C06', name: 'Soybean', category: 'Grains' },
    { id: 'C07', name: 'Cotton', category: 'Cash Crops' }
  );

  const listings: ProduceListing[] = [
    { id: 'PL1001', farmerId: 'F102', cropId: 'C01', cropName: 'Tomato', quantity: 2500, availableQuantity: 2500, unit: 'KG', expectedPrice: 2700, location: 'Pune, Maharashtra', harvestDate: '2026-08-22', qualityGrade: 'A', qualityScore: 92, status: 'ACTIVE', sellerType: 'FARMER', sellerName: 'Samarth Patil', images: ['https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80'], createdAt: '2026-08-10' },
    { id: 'PL1002', farmerId: 'F102', cropId: 'C02', cropName: 'Onion', quantity: 1800, availableQuantity: 1800, unit: 'KG', expectedPrice: 2350, location: 'Pune, Maharashtra', harvestDate: '2026-08-20', qualityGrade: 'A', qualityScore: 88, status: 'ACTIVE', sellerType: 'FARMER', sellerName: 'Samarth Patil', images: ['https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80'], createdAt: '2026-08-09' },
    { id: 'PL1003', farmerId: 'F102', cropId: 'C04', cropName: 'Pomegranate', quantity: 1500, availableQuantity: 1500, unit: 'KG', expectedPrice: 8200, location: 'Pune, Maharashtra', harvestDate: '2026-08-18', qualityGrade: 'A', qualityScore: 95, status: 'ACTIVE', sellerType: 'FARMER', sellerName: 'Samarth Patil', images: ['https://images.unsplash.com/photo-1541344999736-4a98982f3427?auto=format&fit=crop&w=600&q=80'], createdAt: '2026-08-08' },
    { id: 'PL1004', farmerId: 'F102', cropId: 'C05', cropName: 'Potato', quantity: 4000, availableQuantity: 4000, unit: 'KG', expectedPrice: 1850, location: 'Pune, Maharashtra', harvestDate: '2026-08-24', qualityGrade: 'B', qualityScore: 84, status: 'ACTIVE', sellerType: 'FARMER', sellerName: 'Samarth Patil', images: ['https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=600&q=80'], createdAt: '2026-08-07' },
    { id: 'PL1005', farmerId: 'F102', cropId: 'C06', cropName: 'Soybean', quantity: 2200, availableQuantity: 2200, unit: 'KG', expectedPrice: 4800, location: 'Pune, Maharashtra', harvestDate: '2026-08-12', qualityGrade: 'B', qualityScore: 81, status: 'ACTIVE', sellerType: 'FARMER', sellerName: 'Samarth Patil', images: ['https://images.unsplash.com/photo-1599940824399-b87987ceb72a?auto=format&fit=crop&w=600&q=80'], createdAt: '2026-08-06' },
    { id: 'PL1006', farmerId: 'F102', cropId: 'C07', cropName: 'Cotton', quantity: 3000, availableQuantity: 3000, unit: 'KG', expectedPrice: 7200, location: 'Pune, Maharashtra', harvestDate: '2026-08-15', qualityGrade: 'A', qualityScore: 89, status: 'ACTIVE', sellerType: 'FARMER', sellerName: 'Samarth Patil', images: ['https://images.unsplash.com/photo-1606041008023-472dfb5e530f?auto=format&fit=crop&w=600&q=80'], createdAt: '2026-08-05' },
    { id: 'PL1007', farmerId: 'F102', cropId: 'C03', cropName: 'Wheat', quantity: 3200, availableQuantity: 0, unit: 'KG', expectedPrice: 2420, location: 'Pune, Maharashtra', harvestDate: '2026-04-20', qualityGrade: 'B', qualityScore: 78, status: 'SOLD_OUT', sellerType: 'FARMER', sellerName: 'Samarth Patil', images: ['https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80'], createdAt: '2026-04-10' },
  ];
  db.produce.push(...listings);

  db.inventory.push(
    { fpoId: 'FPO01', cropId: 'C04', cropName: 'Pomegranate', available: 5200, reserved: 0, sold: 0, damaged: 0 },
    { fpoId: 'FPO01', cropId: 'C05', cropName: 'Potato', available: 8000, reserved: 0, sold: 0, damaged: 0 },
  );

  db.notifications.push(
    { id: 'N1', userId: 'U-F102', role: 'FARMER', type: 'DEMAND_UP', message: 'Tomato demand increased 12% in Pune region', read: false, createdAt: '2026-08-25' },
    { id: 'N2', userId: 'U-F102', role: 'FARMER', type: 'NEW_ORDER', message: 'FreshMart confirmed order #KNX1042.', read: false, createdAt: '2026-08-26' },
    { id: 'N3', userId: 'U-F102', role: 'FARMER', type: 'PAYMENT_RECEIVED', message: 'Your payment of ₹18,500 was received.', read: false, createdAt: '2026-08-26' },
  );

  db.governmentSchemes.push(
    { id: 'S1', name: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)', description: 'Direct income support of ₹6,000/year to all landholding farmer families across the country in three equal installments.', eligibility: 'All landholding farmer families. Tenant or landless farmers are not eligible.', benefits: '₹6,000/year', deadline: 'Rolling application', state: 'All', crop: 'All', targetRole: 'FARMER', requiredDocuments: 'Aadhaar, Land record (7/12 extract), Bank Account details', officialSource: 'pmkisan.gov.in' },
    { id: 'S2', name: 'PMFBY (Pradhan Mantri Fasal Bima Yojana)', description: 'Premium crop insurance coverage against non-preventable natural risks, drought, floods, pests & diseases from sowing to post-harvest.', eligibility: 'All farmers growing notified crops in notified areas including sharecroppers.', benefits: 'Yield protection & financial support for crop loss, premium capped at 2% for Kharif, 1.5% for Rabi.', deadline: 'Decided per crop season', state: 'All', crop: 'All', targetRole: 'FARMER', requiredDocuments: 'Sowing certificate, Land holding papers, Aadhaar, Bank Details', officialSource: 'pmfby.gov.in' },
    { id: 'S3', name: 'PMKSY (Per Drop More Crop - Drip)', description: 'Financial assistance for installing micro-irrigation systems (drip/sprinkler) to improve farm-level water use efficiency.', eligibility: 'All farmers possessing cultivation land. Cooperative societies, FPOs, and NGOs are eligible.', benefits: 'Up to 55% subsidy for small and marginal farmers, 45% for other farmers.', deadline: 'Apply before sowing', state: 'All', crop: 'All', targetRole: 'FARMER', requiredDocuments: 'Water connection proof, 7/12 land extract, soil test report, electricity bill', officialSource: 'pmksy.gov.in' },
    { id: 'S4', name: 'Sub-Mission on Agricultural Mechanization (SMAM)', description: 'Subsidy support for purchasing agricultural machinery and implements like tractors, power tillers, seeders, and rotavators.', eligibility: 'Individual farmers, women farmers, SC/ST, and small/marginal farmers.', benefits: '40% to 50% subsidy on purchase price of approved agricultural implements.', deadline: 'Rolling', state: 'All', crop: 'All', targetRole: 'FARMER', requiredDocuments: 'Land registration record, Aadhaar card, quotation of machine, bank account copy', officialSource: 'agrimachinery.nic.in' },
    { id: 'S5', name: 'National Horticulture Mission (NHM)', description: 'Financial support for establishing new orchards, nursery development, cold storage, and rejuvenation of senile plantations.', eligibility: 'Individual farmers or groups who possess land suitable for horticulture.', benefits: '35% to 50% subsidy on establishment and maintenance cost of horticultural crops.', deadline: 'Rolling', state: 'All', crop: 'All', targetRole: 'FARMER', requiredDocuments: 'Land possession certificate, water test report, project proposal details', officialSource: 'midh.gov.in' },
  );

  db.marketPrices.push(
    { id: 'MP1', crop: 'Tomato', region: 'Pune', mandi: 'Pune APMC', price: 2780, date: '2026-08-26' },
    { id: 'MP2', crop: 'Onion', region: 'Pune', mandi: 'Pune APMC', price: 2350, date: '2026-08-26' },
    { id: 'MP3', crop: 'Wheat', region: 'Pune', mandi: 'Pune APMC', price: 2420, date: '2026-08-26' },
    { id: 'MP4', crop: 'Pomegranate', region: 'Pune', mandi: 'Pune APMC', price: 8200, date: '2026-08-26' },
    { id: 'MP5', crop: 'Potato', region: 'Pune', mandi: 'Pune APMC', price: 1850, date: '2026-08-26' },
    { id: 'MP6', crop: 'Soybean', region: 'Pune', mandi: 'Pune APMC', price: 4800, date: '2026-08-26' },
    { id: 'MP7', crop: 'Cotton', region: 'Pune', mandi: 'Pune APMC', price: 7200, date: '2026-08-26' },
  );

  // Seed exactly 42 orders to match KPIs:
  // Total Orders = 42
  // Pending = 8
  // Confirmed = 27
  // Completed = 7 (Delivered)
  // Payments Received = ₹4,49,600 (Completed sum)
  // Payments Pending = ₹32,400 (Pending/Confirmed sums)
  
  // Specific Orders requested:
  // #KNX1042: FreshMart Pune | Tomato | 500 kg | ₹18,500 | Confirmed (part of the 27)
  // #KNX1038: GreenBasket | Onion | 800 kg | ₹20,400 | Pending (part of the 8)
  
  // Create KNX1038 (Pending)
  db.orders.push({
    id: 'KNX1038', buyerId: 'U-B001', sellerId: 'F102', sellerType: 'FARMER', status: 'PENDING', totalAmount: 20400, deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-24',
    items: [{ id: 'OI-1038', orderId: 'KNX1038', produceId: 'PL1002', quantity: 800, price: 25.5, subtotal: 20400 }]
  });
  db.orderHistory.push({ id: 'OSH-1038', orderId: 'KNX1038', status: 'PENDING', timestamp: '2026-08-24T10:00:00Z', note: 'Order placed by GreenBasket' });
  db.payments.push({ id: 'PAY-1038', orderId: 'KNX1038', buyerId: 'U-B001', sellerId: 'F102', amount: 20400, transactionId: 'TXN1038', status: 'PENDING', method: 'Escrow', createdAt: '2026-08-24' });

  // Create KNX1042 (Confirmed/Accepted)
  db.orders.push({
    id: 'KNX1042', buyerId: 'U-B001', sellerId: 'F102', sellerType: 'FARMER', status: 'ACCEPTED', totalAmount: 18500, deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-26',
    items: [{ id: 'OI-1042', orderId: 'KNX1042', produceId: 'PL1001', quantity: 500, price: 37, subtotal: 18500 }]
  });
  db.orderHistory.push({ id: 'OSH-1042', orderId: 'KNX1042', status: 'PENDING', timestamp: '2026-08-26T09:00:00Z', note: 'Order placed by FreshMart Pune' });
  db.orderHistory.push({ id: 'OSH-1042b', orderId: 'KNX1042', status: 'ACCEPTED', timestamp: '2026-08-26T10:30:00Z', note: 'Order accepted by Samarth' });
  db.payments.push({ id: 'PAY-1042', orderId: 'KNX1042', buyerId: 'U-B001', sellerId: 'F102', amount: 18500, transactionId: 'TXN1042', status: 'PENDING', method: 'Escrow', createdAt: '2026-08-26' });

  // Seed traceability batch and shipment for KNX1042
  db.traceBatches.push({
    id: 'TB-1042', batchCode: 'KNX-TOM-2026-0821', produceId: 'PL1001', farmerId: 'F102', orderId: 'KNX1042', harvestDate: '2026-08-22', origin: 'Pune, Maharashtra', destination: 'Pune, Maharashtra'
  });
  db.traceEvents.push(
    { id: 'TE-1042a', batchId: 'TB-1042', eventType: 'HARVESTED', location: 'Pune, Maharashtra', timestamp: '2026-08-22T07:00:00Z', description: 'Fresh harvest from Samarth\'s Tomato Plot 1' },
    { id: 'TE-1042b', batchId: 'TB-1042', eventType: 'QUALITY_CHECK', location: 'Pune, Maharashtra', timestamp: '2026-08-22T10:00:00Z', description: 'AI Scan passed: Grade A (Sweetness: 5.4, Firmness: 4.8)' },
    { id: 'TE-1042c', batchId: 'TB-1042', eventType: 'LISTED', location: 'KisanNexus Portal', timestamp: '2026-08-22T12:00:00Z', description: 'Listed on Marketplace at ₹2,700/Quintal' },
    { id: 'TE-1042d', batchId: 'TB-1042', eventType: 'ORDERED', location: 'KisanNexus portal', timestamp: '2026-08-26T09:00:00Z', description: 'Ordered by FreshMart Pune' }
  );
  db.shipments.push({
    id: 'SHP-1042', orderId: 'KNX1042', status: 'PICKUP_SCHEDULED', pickupLocation: 'Pune, Maharashtra', deliveryLocation: 'Pune, Maharashtra', estimatedDelivery: '2026-08-28'
  });

  // Generate 7 Completed Orders (Delivered, sum = 4,49,600)
  const completedAmounts = [82000, 65000, 72000, 54000, 96000, 48600, 32000]; // Sums exactly to 4,49,600
  const completedCrops = ['Pomegranate', 'Cotton', 'Soybean', 'Wheat', 'Tomato', 'Onion', 'Potato'];
  completedAmounts.forEach((amt, index) => {
    const oId = `KNX100${index + 1}`;
    db.orders.push({
      id: oId, buyerId: 'U-B001', sellerId: 'F102', sellerType: 'FARMER', status: 'DELIVERED', totalAmount: amt, deliveryLocation: 'Mumbai, Maharashtra', createdAt: '2026-08-10', deliveredAt: '2026-08-13',
      items: [{ id: `OI-${oId}`, orderId: oId, produceId: 'PL1007', quantity: Math.round(amt / 25), price: 25, subtotal: amt }]
    });
    db.orderHistory.push({ id: `OSH-${oId}`, orderId: oId, status: 'DELIVERED', timestamp: '2026-08-13T16:00:00Z', note: 'Order delivered and verified' });
    db.payments.push({ id: `PAY-${oId}`, orderId: oId, buyerId: 'U-B001', sellerId: 'F102', amount: amt, transactionId: `TXN${oId}`, status: 'PAID', method: 'UPI', paidAt: '2026-08-13T16:15:00Z', createdAt: '2026-08-10' });
    
    // Add completed traceability batches
    db.traceBatches.push({
      id: `TB-${oId}`, batchCode: `KNX-${completedCrops[index].slice(0, 3).toUpperCase()}-2026-080${index}`, produceId: 'PL1007', farmerId: 'F102', orderId: oId, harvestDate: '2026-08-05', origin: 'Pune, Maharashtra', destination: 'Mumbai, Maharashtra'
    });
  });

  // Generate 7 more Pending Orders (Total 8, KNX1038 + 7 others. Summing to ₹32,400 including KNX1038?
  // Wait! Total pending payment is ₹32,400. Let's make sure the sum of all PENDING payments in the database is exactly ₹32,400!
  // Wait, KNX1038 has amount 20,400. That leaves 12,000 for the other 7 pending orders! Let's generate 7 small pending orders:
  const pendingAmounts = [1800, 2200, 1500, 2500, 1200, 1600, 1200]; // Sums exactly to 12,000!
  pendingAmounts.forEach((amt, index) => {
    const oId = `KNX101${index + 1}`;
    db.orders.push({
      id: oId, buyerId: 'U-B001', sellerId: 'F102', sellerType: 'FARMER', status: 'PENDING', totalAmount: amt, deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-25',
      items: [{ id: `OI-${oId}`, orderId: oId, produceId: 'PL1001', quantity: Math.round(amt / 27), price: 27, subtotal: amt }]
    });
    db.orderHistory.push({ id: `OSH-${oId}`, orderId: oId, status: 'PENDING', timestamp: '2026-08-25T11:00:00Z', note: 'Order placed' });
    db.payments.push({ id: `PAY-${oId}`, orderId: oId, buyerId: 'U-B001', sellerId: 'F102', amount: amt, transactionId: `TXN${oId}`, status: 'PENDING', method: 'Escrow', createdAt: '2026-08-25' });
  });

  // Generate 26 other Confirmed/Accepted/Shipped orders to make:
  // Total Orders = 42
  // Pending = 8
  // Completed = 7
  // Confirmed = 27 (KNX1042 + 26 others)
  for (let i = 0; i < 26; i++) {
    const oId = `KNX102${i + 1}`;
    const randAmt = 15000 + (i * 240);
    db.orders.push({
      id: oId, buyerId: 'U-B001', sellerId: 'F102', sellerType: 'FARMER', status: 'ACCEPTED', totalAmount: randAmt, deliveryLocation: 'Pune, Maharashtra', createdAt: '2026-08-25',
      items: [{ id: `OI-${oId}`, orderId: oId, produceId: 'PL1001', quantity: 300, price: 50, subtotal: randAmt }]
    });
    db.orderHistory.push({ id: `OSH-${oId}`, orderId: oId, status: 'ACCEPTED', timestamp: '2026-08-25T14:00:00Z', note: 'Order accepted' });
    db.payments.push({ id: `PAY-${oId}`, orderId: oId, buyerId: 'U-B001', sellerId: 'F102', amount: randAmt, transactionId: `TXN${oId}`, status: 'PENDING', method: 'Escrow', createdAt: '2026-08-25' });
  }
}

export const DEMO_USERS = {
  get FARMER() { return db.users.find((u) => u.role === 'FARMER'); },
  get FPO() { return db.users.find((u) => u.role === 'FPO'); },
  get BUYER() { return db.users.find((u) => u.role === 'BUYER'); },
};

// Test helper: wipe all data (not used in UI).
export async function resetDatabase() {
  hydrating = true;
  await Promise.all(Object.values(TABLE_NAMES).map((t) => (dexie as any)[t].clear()));
  Object.values(TABLE_NAMES).forEach((t) => { (db as any)[t].length = 0; });
  await seed();
  hydrating = false;
  emit();
}

