// Centralized FPO mock data for KisanNexus FPO Portal

export interface FpoProfile {
  name: string;
  location: string;
  district: string;
  state: string;
  memberCount: number;
  established: string;
  registrationNo: string;
  contactPerson: string;
  phone: string;
  email: string;
  image: string;
}

export interface AggregationData {
  totalCollected: number;
  unit: string;
  cropBreakdown: { crop: string; quantity: number; percentage: number; color: string }[];
  monthlyTrend: { month: string; quantity: number }[];
}

export interface MemberFarmer {
  id: string;
  name: string;
  location: string;
  village: string;
  crops: string[];
  totalQuantity: number;
  quality: 'A+' | 'A' | 'B' | 'C';
  joinDate: string;
  status: 'Active' | 'Inactive' | 'Pending';
  phone: string;
  landArea: string;
  lastCollection: string;
}

export interface InventoryItem {
  id: string;
  crop: string;
  variety: string;
  batchNo: string;
  totalStock: number;
  available: number;
  reserved: number;
  quality: string;
  storageLocation: string;
  storageType: string;
  intakeDate: string;
  expiryDate: string;
  status: 'In Stock' | 'Low Stock' | 'Reserved' | 'In Transit';
}

export interface FpoOrder {
  id: string;
  buyer: string;
  buyerLocation: string;
  crop: string;
  variety: string;
  quantity: number;
  unit: string;
  amount: number;
  status: 'New' | 'Confirmed' | 'Processing' | 'Ready' | 'In Transit' | 'Delivered' | 'Cancelled';
  orderDate: string;
  deliveryDate: string;
  paymentStatus: 'Pending' | 'Partial' | 'Received';
  quality: string;
}

export interface Payment {
  id: string;
  type: 'receivable' | 'received' | 'farmer_settlement' | 'platform_fee';
  orderId: string;
  buyer?: string;
  farmer?: string;
  amount: number;
  status: 'Pending' | 'Completed' | 'Processing' | 'Overdue';
  date: string;
  description: string;
  deliveryStatus: 'PENDING' | 'SHIPPED' | 'DELIVERED' | 'CONFIRMED';
  escrowStatus: 'NONE' | 'HELD' | 'RELEASED' | 'REFUNDED';
  blockchainHash: string;
}

export interface QualityScan {
  id: string;
  crop: string;
  batchNo: string;
  scanDate: string;
  grade: string;
  score: number;
  moisture: number;
  defects: number;
  color: string;
  size: string;
  status: 'Verified' | 'Pending' | 'Rejected';
  certificateNo?: string;
}

export interface AiInsight {
  id: string;
  type: 'demand' | 'price' | 'inventory' | 'wastage' | 'timing';
  title: string;
  message: string;
  priority: 'high' | 'medium' | 'low';
  action?: string;
}

export interface Notification {
  id: string;
  type: 'order' | 'payment' | 'quality' | 'system' | 'alert';
  message: string;
  time: string;
  read: boolean;
}

export interface Shipment {
  id: string;
  orderId: string;
  buyer: string;
  crop: string;
  quantity: number;
  origin: string;
  destination: string;
  status: 'Pending' | 'Picked Up' | 'In Transit' | 'Delivered';
  dispatchDate: string;
  expectedDelivery: string;
  transporter: string;
  vehicleNo: string;
}

export interface BuyerRequirement {
  id: string;
  buyer: string;
  buyerLocation: string;
  crop: string;
  variety: string;
  quantity: number;
  unit: string;
  quality: string;
  maxPrice: number;
  deliveryDate: string;
  distance: number;
  matchScore: number;
  status: 'Open' | 'Quoted' | 'Closed';
  postedDate: string;
  description: string;
}

// FPO Profile
export const FPO_PROFILE: FpoProfile = {
  name: 'Sahyadri FPO',
  location: 'Nashik, Maharashtra',
  district: 'Nashik',
  state: 'Maharashtra',
  memberCount: 214,
  established: '2021',
  registrationNo: 'FPO-MH-2021-0482',
  contactPerson: 'Rajendra Shinde',
  phone: '+91 98765 43210',
  email: 'info@sahyadrifpo.org',
  image: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=900&q=80',
};

// Aggregation Data
export const AGGREGATION_DATA: AggregationData = {
  totalCollected: 48,
  unit: 'T',
  cropBreakdown: [
    { crop: 'Wheat', quantity: 14.4, percentage: 30, color: '#3b82f6' },
    { crop: 'Tomato', quantity: 9.6, percentage: 20, color: '#ef4444' },
    { crop: 'Onion', quantity: 7.2, percentage: 15, color: '#f59e0b' },
    { crop: 'Pomegranate', quantity: 6.2, percentage: 13, color: '#8b5cf6' },
    { crop: 'Grapes', quantity: 4.8, percentage: 10, color: '#10b981' },
    { crop: 'Soybean', quantity: 3.4, percentage: 7, color: '#06b6d4' },
    { crop: 'Potato', quantity: 2.4, percentage: 5, color: '#84cc16' },
  ],
  monthlyTrend: [
    { month: 'Jan', quantity: 18 },
    { month: 'Feb', quantity: 24 },
    { month: 'Mar', quantity: 21 },
    { month: 'Apr', quantity: 28 },
    { month: 'May', quantity: 26 },
    { month: 'Jun', quantity: 32 },
    { month: 'Jul', quantity: 30 },
    { month: 'Aug', quantity: 36 },
    { month: 'Sep', quantity: 38 },
  ],
};

// Member Farmers
export const MEMBER_FARMERS: MemberFarmer[] = [
  { id: 'F001', name: 'Suresh Patil', location: 'Nashik', village: 'Peth Road', crops: ['Wheat', 'Tomato'], totalQuantity: 3200, quality: 'A+', joinDate: '2021-03-15', status: 'Active', phone: '+91 98765 12345', landArea: '8.5 acres', lastCollection: '2026-08-25' },
  { id: 'F002', name: 'Ramesh Kale', location: 'Nashik', village: 'Dindori', crops: ['Onion', 'Pomegranate'], totalQuantity: 2800, quality: 'A', joinDate: '2021-04-20', status: 'Active', phone: '+91 98765 23456', landArea: '6.2 acres', lastCollection: '2026-08-24' },
  { id: 'F003', name: 'Anil Deshmukh', location: 'Nashik', village: 'Igatpuri', crops: ['Grapes', 'Tomato'], totalQuantity: 2400, quality: 'A+', joinDate: '2021-05-10', status: 'Active', phone: '+91 98765 34567', landArea: '5.8 acres', lastCollection: '2026-08-26' },
  { id: 'F004', name: 'Dilip Joshi', location: 'Nashik', village: 'Sinnar', crops: ['Wheat', 'Soybean'], totalQuantity: 2100, quality: 'A', joinDate: '2021-06-05', status: 'Active', phone: '+91 98765 45678', landArea: '10.2 acres', lastCollection: '2026-08-22' },
  { id: 'F005', name: 'Ganesh Wagh', location: 'Nashik', village: 'Niphad', crops: ['Pomegranate', 'Grapes'], totalQuantity: 1900, quality: 'A+', joinDate: '2021-07-12', status: 'Active', phone: '+91 98765 56789', landArea: '4.5 acres', lastCollection: '2026-08-20' },
  { id: 'F006', name: 'Hanumant Gaikwad', location: 'Nashik', village: 'Yeola', crops: ['Onion', 'Potato'], totalQuantity: 1750, quality: 'B', joinDate: '2021-08-18', status: 'Active', phone: '+91 98765 67890', landArea: '7.0 acres', lastCollection: '2026-08-18' },
  { id: 'F007', name: 'Kisan Thombare', location: 'Nashik', village: 'Satana', crops: ['Tomato', 'Onion'], totalQuantity: 1600, quality: 'A', joinDate: '2021-09-22', status: 'Active', phone: '+91 98765 78901', landArea: '5.5 acres', lastCollection: '2026-08-15' },
  { id: 'F008', name: 'Laxman Navale', location: 'Nashik', village: 'Chandwad', crops: ['Wheat', 'Soybean'], totalQuantity: 1450, quality: 'B', joinDate: '2021-10-30', status: 'Active', phone: '+91 98765 89012', landArea: '9.0 acres', lastCollection: '2026-08-12' },
  { id: 'F009', name: 'Mohan Jadhav', location: 'Nashik', village: 'Kalwan', crops: ['Pomegranate'], totalQuantity: 1300, quality: 'A+', joinDate: '2021-11-15', status: 'Active', phone: '+91 98765 90123', landArea: '3.8 acres', lastCollection: '2026-08-10' },
  { id: 'F010', name: 'Nandu Shinde', location: 'Nashik', village: 'Surgana', crops: ['Grapes', 'Tomato'], totalQuantity: 1150, quality: 'A', joinDate: '2022-01-08', status: 'Active', phone: '+91 98765 01234', landArea: '4.2 acres', lastCollection: '2026-08-08' },
  { id: 'F011', name: 'Prakash Pawar', location: 'Nashik', village: 'Peth', crops: ['Onion', 'Wheat'], totalQuantity: 1000, quality: 'B', joinDate: '2022-02-14', status: 'Active', phone: '+91 98765 11223', landArea: '6.8 acres', lastCollection: '2026-08-05' },
  { id: 'F012', name: 'Raju Mule', location: 'Nashik', village: 'Trimbakeshwar', crops: ['Tomato', 'Potato'], totalQuantity: 900, quality: 'C', joinDate: '2022-03-20', status: 'Pending', phone: '+91 98765 22334', landArea: '3.5 acres', lastCollection: '2026-07-28' },
];

// Inventory
export const INVENTORY: InventoryItem[] = [
  { id: 'INV001', crop: 'Wheat', variety: 'Sharbati', batchNo: 'BATCH-NK-110', totalStock: 14400, available: 8200, reserved: 6200, quality: 'A', storageLocation: 'Silo A', storageType: 'Silo', intakeDate: '2026-07-15', expiryDate: '2027-01-15', status: 'In Stock' },
  { id: 'INV002', crop: 'Tomato', variety: 'Hybrid Roma', batchNo: 'BATCH-NK-111', totalStock: 9600, available: 3400, reserved: 6200, quality: 'A+', storageLocation: 'Cold Storage B', storageType: 'Cold', intakeDate: '2026-08-10', expiryDate: '2026-09-10', status: 'In Stock' },
  { id: 'INV003', crop: 'Onion', variety: 'Nashik Red', batchNo: 'BATCH-NK-112', totalStock: 7200, available: 4800, reserved: 2400, quality: 'A', storageLocation: 'Warehouse C', storageType: 'Ambient', intakeDate: '2026-08-05', expiryDate: '2026-11-05', status: 'In Stock' },
  { id: 'INV004', crop: 'Pomegranate', variety: 'Bhagwa', batchNo: 'BATCH-NK-113', totalStock: 6200, available: 4100, reserved: 2100, quality: 'A+', storageLocation: 'Cold Storage A', storageType: 'Cold', intakeDate: '2026-08-12', expiryDate: '2026-09-20', status: 'In Stock' },
  { id: 'INV005', crop: 'Grapes', variety: 'Thompson Seedless', batchNo: 'BATCH-NK-114', totalStock: 4800, available: 1200, reserved: 3600, quality: 'A+', storageLocation: 'Cold Storage C', storageType: 'Cold', intakeDate: '2026-08-18', expiryDate: '2026-09-05', status: 'Low Stock' },
  { id: 'INV006', crop: 'Soybean', variety: 'JS-9304', batchNo: 'BATCH-NK-115', totalStock: 3400, available: 3400, reserved: 0, quality: 'A', storageLocation: 'Silo B', storageType: 'Silo', intakeDate: '2026-08-20', expiryDate: '2027-02-20', status: 'In Stock' },
  { id: 'INV007', crop: 'Potato', variety: 'Kufri Jyoti', batchNo: 'BATCH-NK-116', totalStock: 2400, available: 800, reserved: 1600, quality: 'B', storageLocation: 'Warehouse A', storageType: 'Ambient', intakeDate: '2026-08-22', expiryDate: '2026-10-22', status: 'Low Stock' },
];

// Orders
export const FPO_ORDERS: FpoOrder[] = [
  { id: 'ORD-FPO-301', buyer: 'FreshMart Foods', buyerLocation: 'Mumbai', crop: 'Tomato', variety: 'Hybrid Roma', quantity: 5000, unit: 'KG', amount: 142500, status: 'Confirmed', orderDate: '2026-08-26', deliveryDate: '2026-08-30', paymentStatus: 'Pending', quality: 'A+' },
  { id: 'ORD-FPO-302', buyer: 'AgroTrade India', buyerLocation: 'Pune', crop: 'Wheat', variety: 'Sharbati', quantity: 12000, unit: 'KG', amount: 312000, status: 'Processing', orderDate: '2026-08-25', deliveryDate: '2026-09-02', paymentStatus: 'Partial', quality: 'A' },
  { id: 'ORD-FPO-303', buyer: 'GreenBasket', buyerLocation: 'Bangalore', crop: 'Pomegranate', variety: 'Bhagwa', quantity: 2000, unit: 'KG', amount: 138000, status: 'Ready', orderDate: '2026-08-24', deliveryDate: '2026-08-28', paymentStatus: 'Received', quality: 'A+' },
  { id: 'ORD-FPO-304', buyer: 'Nashik Agro Mart', buyerLocation: 'Nashik', crop: 'Onion', variety: 'Nashik Red', quantity: 8000, unit: 'KG', amount: 192000, status: 'In Transit', orderDate: '2026-08-22', deliveryDate: '2026-08-27', paymentStatus: 'Received', quality: 'A' },
  { id: 'ORD-FPO-305', buyer: 'Spice Garden', buyerLocation: 'Delhi', crop: 'Grapes', variety: 'Thompson Seedless', quantity: 3600, unit: 'KG', amount: 158400, status: 'New', orderDate: '2026-08-27', deliveryDate: '2026-09-01', paymentStatus: 'Pending', quality: 'A+' },
  { id: 'ORD-FPO-306', buyer: 'Organic Valley', buyerLocation: 'Kolhapur', crop: 'Soybean', variety: 'JS-9304', quantity: 3400, unit: 'KG', amount: 166600, status: 'New', orderDate: '2026-08-27', deliveryDate: '2026-09-04', paymentStatus: 'Pending', quality: 'A' },
  { id: 'ORD-FPO-307', buyer: 'FreshMart Foods', buyerLocation: 'Mumbai', crop: 'Potato', variety: 'Kufri Jyoti', quantity: 1600, unit: 'KG', amount: 30400, status: 'Delivered', orderDate: '2026-08-18', deliveryDate: '2026-08-22', paymentStatus: 'Received', quality: 'B' },
  { id: 'ORD-FPO-308', buyer: 'AgroTrade India', buyerLocation: 'Pune', crop: 'Tomato', variety: 'Hybrid Roma', quantity: 3000, unit: 'KG', amount: 87000, status: 'Delivered', orderDate: '2026-08-15', deliveryDate: '2026-08-19', paymentStatus: 'Received', quality: 'A' },
  { id: 'ORD-FPO-309', buyer: 'GreenBasket', buyerLocation: 'Bangalore', crop: 'Onion', variety: 'Nashik Red', quantity: 2400, unit: 'KG', amount: 57600, status: 'Cancelled', orderDate: '2026-08-12', deliveryDate: '2026-08-18', paymentStatus: 'Pending', quality: 'A' },
  { id: 'ORD-FPO-310', buyer: 'Spice Garden', buyerLocation: 'Delhi', crop: 'Wheat', variety: 'Sharbati', quantity: 6000, unit: 'KG', amount: 156000, status: 'Confirmed', orderDate: '2026-08-26', deliveryDate: '2026-09-03', paymentStatus: 'Partial', quality: 'A' },
  { id: 'ORD-FPO-311', buyer: 'Nashik Agro Mart', buyerLocation: 'Nashik', crop: 'Pomegranate', variety: 'Bhagwa', quantity: 2100, unit: 'KG', amount: 144900, status: 'Processing', orderDate: '2026-08-25', deliveryDate: '2026-08-30', paymentStatus: 'Pending', quality: 'A+' },
  { id: 'ORD-FPO-312', buyer: 'Organic Valley', buyerLocation: 'Kolhapur', crop: 'Grapes', variety: 'Thompson Seedless', quantity: 1200, unit: 'KG', amount: 52800, status: 'In Transit', orderDate: '2026-08-23', deliveryDate: '2026-08-27', paymentStatus: 'Received', quality: 'A+' },
];

// Payments
export const FPO_PAYMENTS: Payment[] = [
  { id: 'PAY-FPO-001', type: 'received', orderId: 'ORD-FPO-307', buyer: 'FreshMart Foods', amount: 30400, status: 'Completed', date: '2026-08-22', description: 'Payment for Potato delivery', deliveryStatus: 'DELIVERED', escrowStatus: 'RELEASED', blockchainHash: '0x7f9e3d2a1b4c6e8f0a2d4b6c8e0f2a4d6b8c0e2f' },
  { id: 'PAY-FPO-002', type: 'received', orderId: 'ORD-FPO-308', buyer: 'AgroTrade India', amount: 87000, status: 'Completed', date: '2026-08-19', description: 'Payment for Tomato delivery', deliveryStatus: 'DELIVERED', escrowStatus: 'RELEASED', blockchainHash: '0x3a5c7e9b1d3f5a7c9e1b3d5f7a9c1e3b5d7f9a1c' },
  { id: 'PAY-FPO-003', type: 'received', orderId: 'ORD-FPO-304', buyer: 'Nashik Agro Mart', amount: 192000, status: 'Completed', date: '2026-08-25', description: 'Advance for Onion order', deliveryStatus: 'DELIVERED', escrowStatus: 'RELEASED', blockchainHash: '0x5a7c9e1b3d5f7a9c1e3b5d7f9a1c3e5b7d9f1a3c' },
  { id: 'PAY-FPO-004', type: 'received', orderId: 'ORD-FPO-303', buyer: 'GreenBasket', amount: 138000, status: 'Completed', date: '2026-08-26', description: 'Full payment for Pomegranate', deliveryStatus: 'DELIVERED', escrowStatus: 'RELEASED', blockchainHash: '0x2d4f6a8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f' },
  { id: 'PAY-FPO-005', type: 'receivable', orderId: 'ORD-FPO-301', buyer: 'FreshMart Foods', amount: 142500, status: 'Pending', date: '2026-08-30', description: 'Pending for Tomato order', deliveryStatus: 'PENDING', escrowStatus: 'NONE', blockchainHash: '' },
  { id: 'PAY-FPO-006', type: 'receivable', orderId: 'ORD-FPO-302', buyer: 'AgroTrade India', amount: 187200, status: 'Pending', date: '2026-09-02', description: 'Balance for Wheat order', deliveryStatus: 'PENDING', escrowStatus: 'NONE', blockchainHash: '' },
  { id: 'PAY-FPO-007', type: 'receivable', orderId: 'ORD-FPO-305', buyer: 'Spice Garden', amount: 158400, status: 'Pending', date: '2026-09-01', description: 'Pending for Grapes order', deliveryStatus: 'PENDING', escrowStatus: 'NONE', blockchainHash: '' },
  { id: 'PAY-FPO-008', type: 'farmer_settlement', orderId: 'ORD-FPO-307', farmer: 'Hanumant Gaikwad', amount: 28000, status: 'Completed', date: '2026-08-23', description: 'Settlement for Potato supply', deliveryStatus: 'DELIVERED', escrowStatus: 'RELEASED', blockchainHash: '0x8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e' },
  { id: 'PAY-FPO-009', type: 'farmer_settlement', orderId: 'ORD-FPO-308', farmer: 'Suresh Patil', amount: 82000, status: 'Completed', date: '2026-08-20', description: 'Settlement for Tomato supply', deliveryStatus: 'DELIVERED', escrowStatus: 'RELEASED', blockchainHash: '0x9b1d3f5a7c9e1b3d5f7a9c1e3b5d7f9a1c3e5b7d' },
  { id: 'PAY-FPO-010', type: 'farmer_settlement', orderId: 'ORD-FPO-304', farmer: 'Ramesh Kale', amount: 45000, status: 'Processing', date: '2026-08-27', description: 'Settlement for Onion supply', deliveryStatus: 'SHIPPED', escrowStatus: 'HELD', blockchainHash: '0x1b3d5f7a9c1e3b5d7f9a1c3e5b7d9f1a3c5e7b9d' },
  { id: 'PAY-FPO-011', type: 'platform_fee', orderId: 'ORD-FPO-303', amount: 2760, status: 'Completed', date: '2026-08-26', description: 'Platform fee for Pomegranate order', deliveryStatus: 'DELIVERED', escrowStatus: 'RELEASED', blockchainHash: '0x4e6b8d0f2a4c6e8a0c2e4b6d8f0a2c4e6b8d0f2a' },
  { id: 'PAY-FPO-012', type: 'platform_fee', orderId: 'ORD-FPO-307', amount: 608, status: 'Completed', date: '2026-08-22', description: 'Platform fee for Potato order', deliveryStatus: 'DELIVERED', escrowStatus: 'RELEASED', blockchainHash: '0x6d8f0a2c4e6b8d0f2a4c6e8a0c2e4b6d8f0a2c4e' },
];

// Quality Scans
export const QUALITY_SCANS: QualityScan[] = [
  { id: 'QS001', crop: 'Wheat', batchNo: 'BATCH-NK-110', scanDate: '2026-07-16', grade: 'A', score: 88, moisture: 12.5, defects: 2, color: 'Golden', size: 'Uniform', status: 'Verified', certificateNo: 'CERT-MH-2026-4521' },
  { id: 'QS002', crop: 'Tomato', batchNo: 'BATCH-NK-111', scanDate: '2026-08-11', grade: 'A+', score: 94, moisture: 95, defects: 1, color: 'Deep Red', size: 'Medium', status: 'Verified', certificateNo: 'CERT-MH-2026-4522' },
  { id: 'QS003', crop: 'Onion', batchNo: 'BATCH-NK-112', scanDate: '2026-08-06', grade: 'A', score: 86, moisture: 65, defects: 3, color: 'Red', size: '50-70mm', status: 'Verified', certificateNo: 'CERT-MH-2026-4523' },
  { id: 'QS004', crop: 'Pomegranate', batchNo: 'BATCH-NK-113', scanDate: '2026-08-13', grade: 'A+', score: 96, moisture: 78, defects: 0, color: 'Deep Red', size: 'Large', status: 'Verified', certificateNo: 'CERT-MH-2026-4524' },
  { id: 'QS005', crop: 'Grapes', batchNo: 'BATCH-NK-114', scanDate: '2026-08-19', grade: 'A+', score: 92, moisture: 82, defects: 1, color: 'Green', size: '18-22mm', status: 'Verified', certificateNo: 'CERT-MH-2026-4525' },
  { id: 'QS006', crop: 'Soybean', batchNo: 'BATCH-NK-115', scanDate: '2026-08-21', grade: 'A', score: 84, moisture: 11, defects: 2, color: 'Yellow', size: 'Uniform', status: 'Pending' },
  { id: 'QS007', crop: 'Potato', batchNo: 'BATCH-NK-116', scanDate: '2026-08-23', grade: 'B', score: 76, moisture: 75, defects: 5, color: 'Brown', size: 'Mixed', status: 'Pending' },
];

// AI Insights
export const AI_INSIGHTS: AiInsight[] = [
  { id: 'AI001', type: 'demand', title: 'Tomato Demand Surge', message: 'Tomato demand expected to increase 18% in next 10 days. Nashik mandi prices projected to reach ₹3,200/q by Sep 5.', priority: 'high', action: 'Create Listing' },
  { id: 'AI002', type: 'price', title: 'Wheat Price Forecast', message: 'Wheat prices stable at ₹2,520/q. Government MSP expected to increase by 3% next quarter. Hold inventory for better realization.', priority: 'medium', action: 'View Forecast' },
  { id: 'AI003', type: 'inventory', title: 'Grapes Stock Alert', message: 'Grapes inventory at 25% capacity. Cold storage shelf life remaining: 8 days. Prioritize dispatch to avoid wastage.', priority: 'high', action: 'View Inventory' },
  { id: 'AI004', type: 'wastage', title: 'Wastage Prediction', message: 'Current storage conditions indicate 3-5% wastage risk for Onion batch BATCH-NK-112. Recommend improved ventilation.', priority: 'medium', action: 'View Details' },
  { id: 'AI005', type: 'timing', title: 'Best Selling Window', message: 'Pomegranate prices peak during Oct-Dec festive season. Current stock of 6.2T can yield 15-20% higher returns if stored properly.', priority: 'low', action: 'Plan Storage' },
  { id: 'AI006', type: 'demand', title: 'Export Opportunity', message: 'Grape export demand from EU up 22%. Organic certification can add 30% premium. 3 member farmers eligible for certification.', priority: 'medium', action: 'View Program' },
];

// Notifications
export const FPO_NOTIFICATIONS: Notification[] = [
  { id: 'N001', type: 'order', message: 'New order ORD-FPO-305 from Spice Garden for 3.6T Grapes', time: '10 min ago', read: false },
  { id: 'N002', type: 'payment', message: 'Payment of ₹1,38,000 received from GreenBasket', time: '2 hours ago', read: false },
  { id: 'N003', type: 'quality', message: 'Quality scan completed for Grapes batch BATCH-NK-114 — Grade A+', time: '5 hours ago', read: false },
  { id: 'N004', type: 'alert', message: 'Grapes inventory critically low — only 1.2T available', time: '1 day ago', read: true },
  { id: 'N005', type: 'system', message: 'Monthly aggregation report ready for download', time: '2 days ago', read: true },
  { id: 'N006', type: 'order', message: 'Order ORD-FPO-304 dispatched to Nashik Agro Mart', time: '3 days ago', read: true },
  { id: 'N007', type: 'payment', message: 'Farmer settlement of ₹82,000 processed for Suresh Patil', time: '4 days ago', read: true },
];

// Shipments
export const SHIPMENTS: Shipment[] = [
  { id: 'SH001', orderId: 'ORD-FPO-304', buyer: 'Nashik Agro Mart', crop: 'Onion', quantity: 8000, origin: 'Nashik', destination: 'Nashik', status: 'In Transit', dispatchDate: '2026-08-25', expectedDelivery: '2026-08-27', transporter: 'Nashik Logistics', vehicleNo: 'MH-15 AB 1234' },
  { id: 'SH002', orderId: 'ORD-FPO-312', buyer: 'Organic Valley', crop: 'Grapes', quantity: 1200, origin: 'Nashik', destination: 'Kolhapur', status: 'In Transit', dispatchDate: '2026-08-25', expectedDelivery: '2026-08-27', transporter: 'ColdChain Express', vehicleNo: 'MH-12 CD 5678' },
  { id: 'SH003', orderId: 'ORD-FPO-303', buyer: 'GreenBasket', crop: 'Pomegranate', quantity: 2000, origin: 'Nashik', destination: 'Bangalore', status: 'Picked Up', dispatchDate: '2026-08-27', expectedDelivery: '2026-08-28', transporter: 'FreshMove India', vehicleNo: 'KA-03 EF 9012' },
  { id: 'SH004', orderId: 'ORD-FPO-307', buyer: 'FreshMart Foods', crop: 'Potato', quantity: 1600, origin: 'Nashik', destination: 'Mumbai', status: 'Delivered', dispatchDate: '2026-08-20', expectedDelivery: '2026-08-22', transporter: 'AgroTransit', vehicleNo: 'MH-04 GH 3456' },
];

// Buyer Requirements (Marketplace)
export const BUYER_REQUIREMENTS: BuyerRequirement[] = [
  { id: 'BR001', buyer: 'FreshMart Foods', buyerLocation: 'Mumbai', crop: 'Tomato', variety: 'Hybrid', quantity: 8000, unit: 'KG', quality: 'A+', maxPrice: 3200, deliveryDate: '2026-09-05', distance: 185, matchScore: 95, status: 'Open', postedDate: '2026-08-26', description: 'Looking for premium quality tomatoes for retail chain. Regular weekly orders.' },
  { id: 'BR002', buyer: 'AgroTrade India', buyerLocation: 'Pune', crop: 'Wheat', variety: 'Sharbati', quantity: 15000, unit: 'KG', quality: 'A', maxPrice: 2600, deliveryDate: '2026-09-10', distance: 200, matchScore: 88, status: 'Open', postedDate: '2026-08-25', description: 'Bulk wheat requirement for flour mill. Quality certification required.' },
  { id: 'BR003', buyer: 'GreenBasket', buyerLocation: 'Bangalore', crop: 'Pomegranate', variety: 'Bhagwa', quantity: 3000, unit: 'KG', quality: 'A+', maxPrice: 7500, deliveryDate: '2026-09-08', distance: 950, matchScore: 92, status: 'Open', postedDate: '2026-08-24', description: 'Premium pomegranates for export-quality retail. Size 250g+ preferred.' },
  { id: 'BR004', buyer: 'Spice Garden', buyerLocation: 'Delhi', crop: 'Grapes', variety: 'Thompson Seedless', quantity: 5000, unit: 'KG', quality: 'A+', maxPrice: 4800, deliveryDate: '2026-09-03', distance: 1100, matchScore: 78, status: 'Open', postedDate: '2026-08-26', description: 'Seedless grapes for premium retail. Cold chain mandatory.' },
  { id: 'BR005', buyer: 'Nashik Agro Mart', buyerLocation: 'Nashik', crop: 'Onion', variety: 'Nashik Red', quantity: 10000, unit: 'KG', quality: 'A', maxPrice: 2500, deliveryDate: '2026-08-30', distance: 15, matchScore: 97, status: 'Open', postedDate: '2026-08-27', description: 'Local onion requirement. Can pick up from collection center.' },
  { id: 'BR006', buyer: 'Organic Valley', buyerLocation: 'Kolhapur', crop: 'Soybean', variety: 'JS-9304', quantity: 5000, unit: 'KG', quality: 'A', maxPrice: 5200, deliveryDate: '2026-09-12', distance: 350, matchScore: 82, status: 'Open', postedDate: '2026-08-23', description: 'Non-GMO soybean for oil extraction. Lab test report required.' },
  { id: 'BR007', buyer: 'FreshMart Foods', buyerLocation: 'Mumbai', crop: 'Potato', variety: 'Kufri Jyoti', quantity: 4000, unit: 'KG', quality: 'A', maxPrice: 2000, deliveryDate: '2026-09-01', distance: 185, matchScore: 70, status: 'Quoted', postedDate: '2026-08-22', description: 'Table-purpose potatoes. Size 40-60mm preferred.' },
  { id: 'BR008', buyer: 'AgroTrade India', buyerLocation: 'Pune', crop: 'Tomato', variety: 'Hybrid Roma', quantity: 6000, unit: 'KG', quality: 'A', maxPrice: 2900, deliveryDate: '2026-09-04', distance: 200, matchScore: 90, status: 'Open', postedDate: '2026-08-26', description: 'Processing-grade tomatoes for sauce manufacturing.' },
];

// Revenue Chart Data
export const REVENUE_CHART_DATA = [
  { month: 'Mar', revenue: 1250000, expenses: 980000, profit: 270000 },
  { month: 'Apr', revenue: 1380000, expenses: 1050000, profit: 330000 },
  { month: 'May', revenue: 1520000, expenses: 1120000, profit: 400000 },
  { month: 'Jun', revenue: 1680000, expenses: 1200000, profit: 480000 },
  { month: 'Jul', revenue: 1750000, expenses: 1250000, profit: 500000 },
  { month: 'Aug', revenue: 1860000, expenses: 1320000, profit: 540000 },
];

// Demand Forecast Data
export const DEMAND_FORECAST_DATA = [
  { crop: 'Tomato', current: 2780, forecast: 3200, demand: 'High' },
  { crop: 'Wheat', current: 2520, forecast: 2600, demand: 'Stable' },
  { crop: 'Onion', current: 2350, forecast: 2450, demand: 'Rising' },
  { crop: 'Pomegranate', current: 7200, forecast: 7800, demand: 'High' },
  { crop: 'Grapes', current: 4200, forecast: 4500, demand: 'Stable' },
  { crop: 'Soybean', current: 4800, forecast: 4900, demand: 'Rising' },
  { crop: 'Potato', current: 1800, forecast: 1950, demand: 'Rising' },
];

// Inventory Movement Data
export const INVENTORY_MOVEMENT_DATA = [
  { date: 'Aug 18', incoming: 4200, outgoing: 2800 },
  { date: 'Aug 19', incoming: 3800, outgoing: 3200 },
  { date: 'Aug 20', incoming: 5100, outgoing: 4100 },
  { date: 'Aug 21', incoming: 2900, outgoing: 3500 },
  { date: 'Aug 22', incoming: 4600, outgoing: 3800 },
  { date: 'Aug 23', incoming: 3200, outgoing: 2900 },
  { date: 'Aug 24', incoming: 5400, outgoing: 4200 },
  { date: 'Aug 25', incoming: 4800, outgoing: 5100 },
  { date: 'Aug 26', incoming: 3600, outgoing: 3400 },
  { date: 'Aug 27', incoming: 6200, outgoing: 4800 },
];
