// Shared domain types for the Farmilink / KisanNexus connected system.
// The frontend talks to these shapes; the mock layer in ./store.ts implements them
// in-memory so the three dashboards are views of ONE database.

export type Role = 'FARMER' | 'FPO' | 'BUYER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: 'ACTIVE' | 'PENDING';
  createdAt: string;
}

export interface FarmerProfile {
  id: string;        // farmer_id
  userId: string;
  code: string;      // e.g. F102
  village: string;
  district: string;
  state: string;
  verificationStatus: 'VERIFIED' | 'PENDING';
}

export interface Farm {
  id: string;
  farmerId: string;
  location: string;
  latitude: number;
  longitude: number;
  landArea: number;     // acres
  soilType: string;
  irrigationType: string;
}

export interface Fpo {
  id: string;
  userId: string;
  name: string;
  code: string;
  location: string;
  state: string;
}

export interface FpoFarmer {
  fpoId: string;
  farmerId: string;
}

export interface Crop {
  id: string;
  name: string;
  category: string;
}

export type ListingStatus = 'DRAFT' | 'ACTIVE' | 'RESERVED' | 'SOLD_OUT' | 'EXPIRED' | 'CANCELLED';

export interface ProduceListing {
  id: string;
  farmerId: string;
  fpoId?: string;
  cropId: string;
  cropName: string;
  quantity: number;
  availableQuantity: number;
  unit: string;
  expectedPrice: number;
  location: string;
  harvestDate: string;
  qualityGrade: string;
  qualityScore: number;
  status: ListingStatus;
  images: string[];
  createdAt: string;
  sellerType: 'FARMER' | 'FPO';
  sellerName: string;
}

export interface QualityAssessment {
  id: string;
  produceId: string;
  imageUrl: string;
  qualityScore: number;
  grade: string;
  color: string;
  size: string;
  damage: string;
  confidence: number;
  modelVersion: string;
}

export type OrderStatus =
  | 'PENDING' | 'ACCEPTED' | 'PROCESSING' | 'READY_FOR_PICKUP'
  | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface OrderItem {
  id: string;
  orderId: string;
  produceId: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface Order {
  id: string;
  buyerId: string;
  sellerId: string;
  sellerType: 'FARMER' | 'FPO';
  status: OrderStatus;
  totalAmount: number;
  deliveryLocation: string;
  createdAt: string;
  items: OrderItem[];
}

export interface OrderStatusHistory {
  id: string;
  orderId: string;
  status: OrderStatus;
  timestamp: string;
  note: string;
}

export type PaymentStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface Payment {
  id: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  amount: number;
  transactionId: string;
  status: PaymentStatus;
  method: string;
  paidAt?: string;
}

export interface AggregationBatch {
  id: string;
  fpoId: string;
  cropId: string;
  cropName: string;
  totalQuantity: number;
  qualityGrade: string;
  status: 'OPEN' | 'LISTED';
  createdAt: string;
}

export interface AggregationItem {
  id: string;
  batchId: string;
  farmerId: string;
  produceId: string;
  quantity: number;
  qualityGrade: string;
}

export interface Inventory {
  fpoId: string;
  cropId: string;
  cropName: string;
  available: number;
  reserved: number;
  sold: number;
  damaged: number;
}

export type ShipmentStatus =
  | 'PENDING' | 'PICKUP_SCHEDULED' | 'PICKED_UP' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'DELIVERED';

export interface Shipment {
  id: string;
  orderId: string;
  pickupLocation: string;
  deliveryLocation: string;
  status: ShipmentStatus;
  estimatedDelivery: string;
  actualDelivery?: string;
}

export type TraceEvent =
  | 'HARVESTED' | 'QUALITY_CHECKED' | 'AGGREGATED' | 'ORDERED'
  | 'PACKED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED';

export interface TraceabilityBatch {
  id: string;
  batchCode: string;
  produceId: string;
  farmerId: string;
  fpoId?: string;
  orderId?: string;
  harvestDate: string;
  origin: string;
  destination: string;
  qualityId?: string;
}

export interface TraceabilityEvent {
  id: string;
  batchId: string;
  eventType: TraceEvent;
  location: string;
  timestamp: string;
  description: string;
}

export type NotificationType =
  | 'NEW_ORDER' | 'ORDER_ACCEPTED' | 'ORDER_SHIPPED' | 'ORDER_DELIVERED'
  | 'DEMAND_UP' | 'PRICE_UPDATE' | 'QUALITY_DONE' | 'PAYMENT_RECEIVED'
  | 'FARMER_JOINED' | 'BULK_ORDER' | 'INVENTORY_LOW' | 'SUPPLIER_MATCH';

export interface AppNotification {
  id: string;
  userId: string;
  role: Role;
  type: NotificationType;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface DemandForecast {
  crop: string;
  region: string;
  currentDemand: number;
  predictedDemand: number;
  percentageChange: number;
  forecastPeriod: string;
  confidence: number;
  history: { day: string; predicted: number }[];
}

export interface PricePrediction {
  crop: string;
  region: string;
  currentPrice: number;
  predictedFairPrice: number;
  minPrice: number;
  maxPrice: number;
  confidence: number;
}

export interface MatchResult {
  supplierName: string;
  supplierType: 'FARMER' | 'FPO';
  score: number;
  distanceKm: number;
  available: number;
  price: number;
}

export type ReviewCategory = 'PRODUCT_QUALITY' | 'ACCURACY' | 'COMMUNICATION' | 'DELIVERY' | 'RELIABILITY';

export interface Review {
  id: string;
  orderId: string;
  fromUserId: string;
  toUserId: string;
  toRole: 'FARMER' | 'FPO' | 'BUYER';
  category: ReviewCategory;
  rating: number;   // 1..5
  comment: string;
  createdAt: string;
}

export type SchemeTarget = 'FARMER' | 'FPO' | 'BUYER' | 'STATE' | 'CROP';

export interface GovernmentScheme {
  id: string;
  name: string;
  description: string;
  eligibility: string;
  benefits: string;
  deadline: string;
  state: string;
  crop: string;
  targetRole: SchemeTarget;
  requiredDocuments: string;
  officialSource: string;
}

export type RecType = 'LIST_NOW' | 'WAIT' | 'BULK' | 'PRICE_HOLD' | 'REGION';

export interface AIRecommendation {
  id: string;
  targetUserId: string;
  targetRole: Role;
  type: RecType;
  crop: string;
  region: string;
  message: string;
  createdAt: string;
}

export interface MarketPrice {
  id: string;
  crop: string;
  region: string;
  mandi: string;
  price: number;
  date: string;
}

export interface Message {
  id: string;
  fromUserId: string;
  toUserId: string;
  text: string;
  createdAt: string;
  read: boolean;
}
