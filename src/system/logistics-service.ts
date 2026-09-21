// Smart Logistics Service
// Mock data and API-ready structure for Smart Logistics feature

import { ApiResponse } from './api';

export interface Shipment {
  id: string;
  orderId: string;
  produceType: string;
  quantity: number;
  buyer: string;
  pickupLocation: string;
  destination: string;
  logisticsPartner: string;
  status: 'ORDER_CONFIRMED' | 'PICKUP_SCHEDULED' | 'PICKED_UP' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  eta: string;
  transportCost: number;
  vehicleNumber?: string;
  driverName?: string;
  driverContact?: string;
  currentLocation?: string;
  distanceRemaining?: number;
  createdAt: string;
  updatedAt: string;
}

export interface RouteOptimization {
  currentRoute: {
    distance: number; // km
    time: number; // minutes
    cost: number; // INR
  };
  optimizedRoute: {
    distance: number;
    time: number;
    cost: number;
  };
  savings: {
    distance: number;
    time: number;
    cost: number;
    percentage: number;
  };
}

export interface LogisticsStats {
  activeShipments: number;
  deliveriesCompleted: number;
  deliveriesCompletedChange: number;
  estimatedTransportCost: number;
  averageDeliveryTime: number; // days
  deliveryTimeChange: number; // percentage
}

export interface DeliveryHistory {
  orderId: string;
  produceType: string;
  destination: string;
  deliveredDate: string;
  deliveryTime: number; // hours
  cost: number;
  status: 'DELIVERED' | 'DELAYED';
}

// Mock data
const mockShipments: Shipment[] = [
  {
    id: 'SHP001',
    orderId: 'FL-1048',
    produceType: 'Grapes',
    quantity: 500,
    buyer: 'FreshMart',
    pickupLocation: 'Nashik Farm',
    destination: 'Pune',
    logisticsPartner: 'FastTrack Logistics',
    status: 'IN_TRANSIT',
    eta: new Date(Date.now() + 4.5 * 60 * 60 * 1000).toISOString(),
    transportCost: 2850,
    vehicleNumber: 'MH 15 AB 1234',
    driverName: 'Rajesh Kumar',
    driverContact: '+91 98765 43210',
    currentLocation: 'Lonavala Bypass',
    distanceRemaining: 124,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'SHP002',
    orderId: 'FL-1052',
    produceType: 'Tomatoes',
    quantity: 300,
    buyer: 'VeggieMart',
    pickupLocation: 'Nashik Farm',
    destination: 'Mumbai',
    logisticsPartner: 'AgriTransport Co.',
    status: 'PICKED_UP',
    eta: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    transportCost: 3200,
    vehicleNumber: 'MH 12 CD 5678',
    driverName: 'Amit Patil',
    driverContact: '+91 98765 43211',
    currentLocation: 'Nashik',
    distanceRemaining: 168,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'SHP003',
    orderId: 'FL-1046',
    produceType: 'Onions',
    quantity: 800,
    buyer: 'SuperMart',
    pickupLocation: 'Nashik Farm',
    destination: 'Nashik City',
    logisticsPartner: 'LocalExpress',
    status: 'OUT_FOR_DELIVERY',
    eta: new Date(Date.now() + 1.5 * 60 * 60 * 1000).toISOString(),
    transportCost: 850,
    vehicleNumber: 'MH 15 EF 9012',
    driverName: 'Suresh Desai',
    driverContact: '+91 98765 43212',
    currentLocation: 'Nashik City - Sector 12',
    distanceRemaining: 8,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockDeliveryHistory: DeliveryHistory[] = [
  { orderId: 'FL-1045', produceType: 'Grapes', destination: 'Pune', deliveredDate: new Date(Date.now() - 86400000).toISOString(), deliveryTime: 4.5, cost: 2650, status: 'DELIVERED' },
  { orderId: 'FL-1042', produceType: 'Tomatoes', destination: 'Mumbai', deliveredDate: new Date(Date.now() - 2 * 86400000).toISOString(), deliveryTime: 5.2, cost: 3100, status: 'DELIVERED' },
  { orderId: 'FL-1038', produceType: 'Onions', destination: 'Nashik', deliveredDate: new Date(Date.now() - 3 * 86400000).toISOString(), deliveryTime: 1.8, cost: 800, status: 'DELIVERED' },
  { orderId: 'FL-1035', produceType: 'Grapes', destination: 'Mumbai', deliveredDate: new Date(Date.now() - 4 * 86400000).toISOString(), deliveryTime: 6.5, cost: 3500, status: 'DELAYED' },
  { orderId: 'FL-1032', produceType: 'Wheat', destination: 'Pune', deliveredDate: new Date(Date.now() - 5 * 86400000).toISOString(), deliveryTime: 4.0, cost: 2200, status: 'DELIVERED' },
];

const net = (ms = 180) => new Promise((r) => setTimeout(r, ms));
const ok = <T,>(data: T, message?: string): ApiResponse<T> => ({ 
  success: true, 
  data, 
  message, 
  timestamp: new Date().toISOString() 
});

// Service functions
export async function getLogisticsStats(): Promise<ApiResponse<LogisticsStats>> {
  await net();
  const stats: LogisticsStats = {
    activeShipments: mockShipments.filter(s => !['DELIVERED'].includes(s.status)).length,
    deliveriesCompleted: 28,
    deliveriesCompletedChange: 12,
    estimatedTransportCost: 8450,
    averageDeliveryTime: 1.8,
    deliveryTimeChange: -18,
  };
  return ok(stats);
}

export async function getActiveShipments(farmerId?: string): Promise<ApiResponse<Shipment[]>> {
  await net(200);
  // In production, filter by farmerId
  const active = mockShipments.filter(s => !['DELIVERED'].includes(s.status));
  return ok(active);
}

export async function getShipmentDetails(shipmentId: string): Promise<ApiResponse<Shipment>> {
  await net(150);
  const shipment = mockShipments.find(s => s.id === shipmentId);
  if (!shipment) {
    return { success: false, message: 'Shipment not found', errorCode: 'NOT_FOUND', timestamp: new Date().toISOString() };
  }
  return ok(shipment);
}

export async function optimizeRoute(shipmentId: string): Promise<ApiResponse<RouteOptimization>> {
  await net(1200); // Simulate AI processing
  const shipment = mockShipments.find(s => s.id === shipmentId);
  if (!shipment) {
    return { success: false, message: 'Shipment not found', errorCode: 'NOT_FOUND', timestamp: new Date().toISOString() };
  }

  // Calculate optimized route
  const currentDistance = 168;
  const optimizedDistance = 142;
  const currentTime = 220; // minutes
  const optimizedTime = 185;
  const currentCost = shipment.transportCost;
  const optimizedCost = Math.round(currentCost * 0.84); // 16% savings

  const optimization: RouteOptimization = {
    currentRoute: {
      distance: currentDistance,
      time: currentTime,
      cost: currentCost,
    },
    optimizedRoute: {
      distance: optimizedDistance,
      time: optimizedTime,
      cost: optimizedCost,
    },
    savings: {
      distance: currentDistance - optimizedDistance,
      time: currentTime - optimizedTime,
      cost: currentCost - optimizedCost,
      percentage: Math.round(((currentCost - optimizedCost) / currentCost) * 100),
    },
  };

  return ok(optimization, 'Route optimization completed');
}

export async function getDeliveryHistory(farmerId?: string, filter?: 'all' | 'delivered' | 'delayed'): Promise<ApiResponse<DeliveryHistory[]>> {
  await net(180);
  let history = [...mockDeliveryHistory];
  
  if (filter && filter !== 'all') {
    history = history.filter(h => h.status.toLowerCase() === filter);
  }
  
  return ok(history);
}

export async function getLogisticsPartners(): Promise<ApiResponse<Array<{ id: string; name: string; rating: number; vehicleTypes: string[] }>>> {
  await net();
  const partners = [
    { id: 'LP001', name: 'FastTrack Logistics', rating: 4.7, vehicleTypes: ['Mini Truck', 'Tempo', 'Large Truck'] },
    { id: 'LP002', name: 'AgriTransport Co.', rating: 4.5, vehicleTypes: ['Refrigerated Van', 'Large Truck'] },
    { id: 'LP003', name: 'LocalExpress', rating: 4.8, vehicleTypes: ['Mini Truck', 'Tempo'] },
  ];
  return ok(partners);
}

// Real API integration template (commented out for now)
/*
export async function getActiveShipments(farmerId: string): Promise<ApiResponse<Shipment[]>> {
  const response = await fetch(`/api/logistics/shipments/active?farmerId=${farmerId}`, {
    headers: { 'Authorization': `Bearer ${getToken()}` }
  });
  return response.json();
}

export async function optimizeRoute(shipmentId: string): Promise<ApiResponse<RouteOptimization>> {
  const response = await fetch(`/api/logistics/optimize-route`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getToken()}`
    },
    body: JSON.stringify({ shipmentId })
  });
  return response.json();
}
*/
