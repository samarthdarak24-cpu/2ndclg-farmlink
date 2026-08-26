import { db, emit, nextId, DEMO_USERS } from './store';
import { predictDemand, predictPrice, assessQuality } from './ai';
import type { ProduceListing, Order, OrderStatus, Payment, AppNotification, GovernmentScheme } from './types';

const ok = <T>(data: T): any => ({
  success: true,
  data,
  timestamp: new Date().toISOString()
});

const err = (message: string, errorCode = 'ERROR'): any => ({
  success: false,
  message,
  errorCode,
  timestamp: new Date().toISOString()
});

export async function fallbackDispatcher<T>(method: string, path: string, body?: any): Promise<any> {
  const cleanPath = path.split('?')[0];
  const urlParams = new URL(path, 'http://localhost').searchParams;

  // Simulate network latency
  await new Promise(resolve => setTimeout(resolve, 150));

  // Get current farmer context or default
  const farmerId = 'F102';
  const farmerUserId = 'U-F102';

  // ----------------------------------------------------
  // AUTH
  // ----------------------------------------------------
  if (cleanPath === '/auth/me') {
    const user = db.users.find(u => u.id === farmerUserId) || DEMO_USERS.FARMER;
    return ok(user);
  }

  if (cleanPath === '/auth/login') {
    const email = body?.email || '';
    const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase()) || DEMO_USERS.FARMER;
    return ok({ user, token: 'demo-session-token-' + Date.now() });
  }

  if (cleanPath === '/auth/register') {
    const user = {
      id: nextId('U'),
      name: body.name,
      email: body.email,
      phone: body.phone,
      role: body.role || 'FARMER',
      status: 'ACTIVE',
      createdAt: new Date().toISOString().slice(0, 10)
    };
    db.users.push(user);
    if (user.role === 'FARMER') {
      const fId = nextId('F');
      db.farmers.push({
        id: fId,
        userId: user.id,
        code: fId,
        village: body.village || 'Pune',
        district: body.district || 'Pune',
        state: body.state || 'Maharashtra',
        verificationStatus: 'VERIFIED'
      });
      db.farms.push({
        id: nextId('FARM'),
        farmerId: fId,
        location: `${body.village || 'Pune'}, ${body.state || 'Maharashtra'}`,
        latitude: 18.52,
        longitude: 73.85,
        landArea: 12.5,
        soilType: 'Black Soil',
        irrigationType: 'Drip + Borewell'
      });
    }
    return ok({ user, token: 'demo-session-token-' + Date.now() });
  }

  if (cleanPath === '/auth/profile' && method === 'PUT') {
    const user = db.users.find(u => u.id === farmerUserId);
    if (user) {
      if (body.name) user.name = body.name;
      if (body.phone) user.phone = body.phone;
      emit();
    }
    return ok(user);
  }

  // ----------------------------------------------------
  // FARMER PROFILE & FARMS
  // ----------------------------------------------------
  if (cleanPath === '/farmer/profile') {
    const profile = db.farmers.find(f => f.userId === farmerUserId);
    return ok(profile);
  }

  if (cleanPath === '/farmer/farms') {
    const farms = db.farms.filter(f => f.farmerId === farmerId);
    return ok({
      farms,
      totalAcreage: farms.reduce((sum, f) => sum + f.landArea, 0)
    });
  }

  if (cleanPath.startsWith('/farmer/farms/') && method === 'PUT') {
    const fId = cleanPath.split('/')[3];
    const farm = db.farms.find(f => f.id === fId);
    if (farm && body) {
      Object.assign(farm, body);
      emit();
    }
    return ok(farm);
  }

  // ----------------------------------------------------
  // PRODUCE
  // ----------------------------------------------------
  if (cleanPath === '/farmer/produce') {
    if (method === 'GET') {
      const statusFilter = urlParams.get('status');
      let list = db.produce.filter(p => p.farmerId === farmerId);
      if (statusFilter && statusFilter !== 'All') {
        list = list.filter(p => p.status === statusFilter);
      }
      return ok({ produce: list, total: list.length });
    }
    if (method === 'POST') {
      const listingId = nextId('PL');
      const listing: ProduceListing = {
        id: listingId,
        farmerId,
        cropId: 'C01',
        cropName: body.cropName || 'Tomato',
        quantity: body.quantity || 1000,
        availableQuantity: body.quantity || 1000,
        unit: 'KG',
        expectedPrice: body.expectedPrice || 2500,
        location: body.location || 'Pune, Maharashtra',
        harvestDate: body.harvestDate || new Date().toISOString().slice(0, 10),
        qualityGrade: body.qualityGrade || 'A',
        qualityScore: 90,
        status: 'ACTIVE',
        sellerType: 'FARMER',
        sellerName: 'Samarth Patil',
        images: body.images || ['https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80'],
        createdAt: new Date().toISOString().slice(0, 10)
      };
      db.produce.push(listing);

      // Trigger automatic quality certification
      const scanId = nextId('SCN');
      db.quality.push({
        id: scanId,
        crop: listing.cropName,
        variety: 'Local Hybrid',
        grade: 'A',
        score: 92,
        colorQuality: 94,
        sizeUniformity: 90,
        freshnessScore: 92,
        defects: [],
        damagePercent: 2,
        recommendations: ['Store in dark cool packhouse', 'Good sweetness index - suitable for immediate market listing'],
        producedAt: new Date().toISOString(),
        blockchainHash: '0x' + Math.random().toString(16).slice(2, 10) + '...' + Math.random().toString(16).slice(2, 6),
        certificateId: 'CERT-' + Math.random().toString(36).slice(-6).toUpperCase(),
        produceId: listingId
      });

      // AI recommendation
      const demand = await predictDemand(listing.cropName, 'Pune');
      const price = await predictPrice(listing.cropName, 'Pune');
      db.aiRecommendations.push({
        id: nextId('REC'),
        targetUserId: farmerUserId,
        targetRole: 'FARMER',
        type: 'LIST_NOW',
        crop: listing.cropName,
        region: listing.location,
        message: `${listing.cropName} expected price is stable around ₹${price.predictedFairPrice}/Qtl. Demand trend is ${demand.percentageChange > 0 ? 'rising' : 'neutral'}.`,
        createdAt: new Date().toISOString().slice(0, 10)
      });

      return ok(listing);
    }
  }

  if (cleanPath.startsWith('/farmer/produce/') && method === 'PUT') {
    const pId = cleanPath.split('/')[3];
    const item = db.produce.find(p => p.id === pId);
    if (item && body) {
      Object.assign(item, body);
      emit();
    }
    return ok(item);
  }

  if (cleanPath.startsWith('/farmer/produce/') && method === 'DELETE') {
    const pId = cleanPath.split('/')[3];
    const index = db.produce.findIndex(p => p.id === pId);
    if (index >= 0) {
      db.produce.splice(index, 1);
    }
    return ok({ id: pId });
  }

  if (cleanPath.startsWith('/farmer/produce/') && cleanPath.endsWith('/publish')) {
    const pId = cleanPath.split('/')[3];
    const item = db.produce.find(p => p.id === pId);
    if (item) {
      item.status = 'ACTIVE';
      emit();
    }
    return ok(item);
  }

  // ----------------------------------------------------
  // ORDERS
  // ----------------------------------------------------
  if (cleanPath === '/farmer/orders') {
    const statusFilter = urlParams.get('status');
    let list = db.orders.filter(o => o.sellerId === farmerId);
    if (statusFilter && statusFilter !== 'All') {
      const statusMap: Record<string, OrderStatus[]> = {
        Pending: ['PENDING'],
        Confirmed: ['ACCEPTED', 'PROCESSING', 'READY_FOR_PICKUP'],
        'In Transit': ['SHIPPED'],
        Completed: ['DELIVERED'],
        Cancelled: ['CANCELLED']
      };
      const allowed = statusMap[statusFilter] || [];
      list = list.filter(o => allowed.includes(o.status));
    }
    return ok({ orders: list, total: list.length });
  }

  if (cleanPath.startsWith('/farmer/orders/')) {
    const oId = cleanPath.split('/')[3];
    const order = db.orders.find(o => o.id === oId);
    
    if (cleanPath.endsWith('/accept') && method === 'POST') {
      if (order) {
        order.status = 'ACCEPTED';
        db.orderHistory.push({ id: nextId('OSH'), orderId: oId, status: 'ACCEPTED', timestamp: new Date().toISOString(), note: 'Order accepted by Samarth' });
        
        // Generate traceability batch automatically
        const tbId = nextId('TB');
        const batchCode = `KNX-${(order.items?.[0]?.produce?.cropName || 'TOM').slice(0, 3).toUpperCase()}-2026-08${oId.slice(-2)}`;
        db.traceBatches.push({
          id: tbId,
          batchCode,
          produceId: order.items?.[0]?.produceId || 'PL1001',
          farmerId,
          orderId: oId,
          harvestDate: '2026-08-22',
          origin: 'Pune, Maharashtra',
          destination: order.deliveryLocation
        });
        db.traceEvents.push({
          id: nextId('TE'),
          batchId: tbId,
          eventType: 'ORDERED',
          location: 'KisanNexus portal',
          timestamp: new Date().toISOString(),
          description: 'Order confirmed by farmer Samarth Patil'
        });
        db.shipments.push({
          id: nextId('SHP'),
          orderId: oId,
          status: 'PICKUP_SCHEDULED',
          pickupLocation: 'Pune, Maharashtra',
          deliveryLocation: order.deliveryLocation,
          estimatedDelivery: new Date(Date.now() + 2*86400000).toISOString().slice(0,10)
        });
        emit();
      }
      return ok(order);
    }
    
    if (cleanPath.endsWith('/reject') && method === 'POST') {
      if (order) {
        order.status = 'CANCELLED';
        db.orderHistory.push({ id: nextId('OSH'), orderId: oId, status: 'CANCELLED', timestamp: new Date().toISOString(), note: body?.note || 'Rejected by farmer' });
        emit();
      }
      return ok(order);
    }
    
    if (cleanPath.endsWith('/ship') && method === 'POST') {
      if (order) {
        order.status = 'SHIPPED';
        db.orderHistory.push({ id: nextId('OSH'), orderId: oId, status: 'SHIPPED', timestamp: new Date().toISOString(), note: 'Produce dispatched with logistic rider' });
        
        const tb = db.traceBatches.find(b => b.orderId === oId);
        if (tb) {
          db.traceEvents.push({
            id: nextId('TE'),
            batchId: tb.id,
            eventType: 'SHIPPED',
            location: 'Pune Distribution Hub',
            timestamp: new Date().toISOString(),
            description: 'Loaded into temperature-controlled container'
          });
        }
        emit();
      }
      return ok(order);
    }

    // Default GET detail
    if (order) {
      const history = db.orderHistory.filter(h => h.orderId === oId);
      const shipment = db.shipments.find(s => s.orderId === oId);
      return ok({ order, history, shipment });
    }
  }

  // ----------------------------------------------------
  // PAYMENTS
  // ----------------------------------------------------
  if (cleanPath === '/farmer/payments') {
    const list = db.payments.filter(p => p.sellerId === farmerId);
    return ok({ payments: list, total: list.length });
  }

  if (cleanPath === '/payments') {
    const list = db.payments.filter(p => p.sellerId === farmerId || p.buyerId === farmerUserId);
    return ok({ payments: list, total: list.length });
  }

  if (cleanPath.startsWith('/payments/') && cleanPath.endsWith('/initiate')) {
    const payId = cleanPath.split('/')[2];
    const payment = db.payments.find(p => p.id === payId);
    if (payment) {
      payment.status = 'PAID';
      payment.paidAt = new Date().toISOString();
      
      const order = db.orders.find(o => o.id === payment.orderId);
      if (order) {
        order.status = 'DELIVERED';
        db.orderHistory.push({ id: nextId('OSH'), orderId: order.id, status: 'DELIVERED', timestamp: new Date().toISOString(), note: 'Delivery completed and payment received' });
        
        const tb = db.traceBatches.find(b => b.orderId === order.id);
        if (tb) {
          db.traceEvents.push({
            id: nextId('TE'),
            batchId: tb.id,
            eventType: 'DELIVERED',
            location: order.deliveryLocation,
            timestamp: new Date().toISOString(),
            description: 'Delivered to buyer distribution gate'
          });
        }
      }
      emit();
    }
    return ok(payment);
  }

  // ----------------------------------------------------
  // ANALYTICS & SCHEMES
  // ----------------------------------------------------
  if (cleanPath === '/farmer/analytics/summary') {
    const produce = db.produce.filter(p => p.farmerId === farmerId);
    const orders = db.orders.filter(o => o.sellerId === farmerId);
    
    const revenue = orders.filter(o => o.status === 'DELIVERED').reduce((sum, o) => sum + o.totalAmount, 0);
    const active = orders.filter(o => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
    const avg = produce.length ? Math.round(produce.reduce((sum, p) => sum + p.expectedPrice, 0) / produce.length) : 2650;
    const totalKG = produce.reduce((sum, p) => sum + p.quantity, 0);

    return ok({
      produceListed: produce.length,
      activeOrders: active,
      revenue,
      avgPrice: avg,
      production: totalKG
    });
  }

  if (cleanPath === '/farmer/schemes' || cleanPath === '/schemes') {
    const stateFilter = urlParams.get('state');
    const cropFilter = urlParams.get('crop');
    let list = db.governmentSchemes.filter(s => s.targetRole === 'FARMER');
    if (stateFilter && stateFilter !== 'All') {
      list = list.filter(s => s.state === 'All' || s.state === stateFilter);
    }
    if (cropFilter && cropFilter !== 'All') {
      list = list.filter(s => s.crop === 'All' || s.crop === cropFilter);
    }
    return ok(list);
  }

  if (cleanPath.startsWith('/schemes/')) {
    const sId = cleanPath.split('/')[2];
    const scheme = db.governmentSchemes.find(s => s.id === sId);
    return ok(scheme);
  }

  // ----------------------------------------------------
  // NOTIFICATIONS
  // ----------------------------------------------------
  if (cleanPath === '/farmer/notifications') {
    const list = db.notifications.filter(n => n.userId === farmerUserId);
    return ok({ notifications: list, total: list.length });
  }

  if (cleanPath.startsWith('/farmer/notifications/') && cleanPath.endsWith('/read')) {
    const nId = cleanPath.split('/')[3];
    const notification = db.notifications.find(n => n.id === nId);
    if (notification) {
      notification.read = true;
      emit();
    }
    return ok(notification);
  }

  if (cleanPath === '/farmer/notifications/read-all') {
    db.notifications.forEach(n => {
      if (n.userId === farmerUserId) n.read = true;
    });
    emit();
    return ok(null);
  }

  // ----------------------------------------------------
  // MARKETPLACE OPPORTUNITIES
  // ----------------------------------------------------
  if (cleanPath === '/marketplace') {
    const listings = [
      {
        id: 'ML-B001',
        status: 'ACTIVE',
        requiredQuantity: 2500,
        expectedPrice: 2750,
        qualityRequired: 'A',
        deliveryLocation: 'Pune Distribution Center',
        matchScore: 94,
        buyerName: 'FreshMart Pune',
        buyerLocation: 'Hadapsar, Pune',
        cropsNeeded: 'Tomato, Onion, Potato',
        produce: {
          cropName: 'Tomato',
          location: 'Pune, Maharashtra',
          availableQuantity: 2500,
          expectedPrice: 2750,
          qualityGrade: 'A',
          images: ['https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80']
        }
      },
      {
        id: 'ML-B002',
        status: 'ACTIVE',
        requiredQuantity: 4000,
        expectedPrice: 2380,
        qualityRequired: 'A',
        deliveryLocation: 'Mumbai Cold Chain Hub',
        matchScore: 89,
        buyerName: 'GreenBasket Maharashtra',
        buyerLocation: 'Vashi, Navi Mumbai',
        cropsNeeded: 'Onion, Pomegranate',
        produce: {
          cropName: 'Onion',
          location: 'Nashik, Maharashtra',
          availableQuantity: 4000,
          expectedPrice: 2380,
          qualityGrade: 'A',
          images: ['https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80']
        }
      },
      {
        id: 'ML-B003',
        status: 'ACTIVE',
        requiredQuantity: 5000,
        expectedPrice: 2450,
        qualityRequired: 'B',
        deliveryLocation: 'Solapur Processing Plant',
        matchScore: 78,
        buyerName: 'AgroMart Foods',
        buyerLocation: 'Solapur APMC',
        cropsNeeded: 'Wheat, Potato',
        produce: {
          cropName: 'Wheat',
          location: 'Pune, Maharashtra',
          availableQuantity: 5000,
          expectedPrice: 2450,
          qualityGrade: 'B',
          images: ['https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80']
        }
      }
    ];
    return ok(listings);
  }

  if (cleanPath.startsWith('/marketplace/') && cleanPath.endsWith('/offer') && method === 'POST') {
    const listId = cleanPath.split('/')[2];
    const orderId = nextId('KNX');
    const totalAmount = body.quantity * (body.pricePerUnit / 100);
    
    db.orders.push({
      id: orderId,
      buyerId: 'U-B001',
      sellerId: farmerId,
      sellerType: 'FARMER',
      status: 'PENDING',
      totalAmount,
      deliveryLocation: 'Pune',
      createdAt: new Date().toISOString().slice(0, 10),
      items: [{
        id: nextId('OI'),
        orderId,
        produceId: body.produceId || 'PL1001',
        quantity: body.quantity,
        price: body.pricePerUnit / 100,
        subtotal: totalAmount
      }]
    });

    db.payments.push({
      id: nextId('PAY'),
      orderId,
      buyerId: 'U-B001',
      sellerId: farmerId,
      amount: totalAmount,
      transactionId: 'TXN' + orderId.slice(-4),
      status: 'PENDING',
      method: 'Escrow',
      createdAt: new Date().toISOString().slice(0, 10)
    });
    
    emit();
    return ok({ orderId, status: 'PENDING' });
  }

  // ----------------------------------------------------
  // AI PREDICTIONS & ASSISTANT
  // ----------------------------------------------------
  if (cleanPath === '/ai/demand' && method === 'POST') {
    const forecast = await predictDemand(body.cropName, body.region || 'Pune');
    return ok(forecast);
  }

  if (cleanPath === '/ai/price' && method === 'POST') {
    const prediction = await predictPrice(body.cropName, body.region || 'Pune');
    return ok(prediction);
  }

  if (cleanPath === '/ai/quality' && method === 'POST') {
    const scan = {
      id: nextId('SCN'),
      crop: body.produceId ? (db.produce.find(p => p.id === body.produceId)?.cropName || 'Tomato') : 'Tomato',
      variety: 'Hybrid Red',
      grade: 'A',
      score: 92,
      colorQuality: 93,
      sizeUniformity: 91,
      freshnessScore: 94,
      defects: [{ type: 'Surface Spots', severity: 'Low', count: 1 }],
      damagePercent: 1.5,
      recommendations: ['Pack in plastic crates', 'Optimized for high-price retail matching'],
      producedAt: new Date().toISOString(),
      blockchainHash: '0x8f3c7e...' + Math.random().toString(16).slice(2, 6)
    };
    db.quality.push(scan as any);
    emit();
    return ok(scan);
  }

  if (cleanPath === '/ai/assistant' && method === 'POST') {
    const msg = body.message || '';
    const q = msg.toLowerCase();
    let text = 'Namaste Samarth! How can I help with your farm today?';

    if (q.includes('tomato') || q.includes('टमाटर') || q.includes('sell')) {
      text = 'Pune APMC मध्ये आज tomato चा modal price ₹2,780 प्रति quintal आहे. कालच्या तुलनेत 4.2% वाढ झाली आहे. AI Insights predict this will rise further to ₹2,950/q over 7 days. I suggest listing a portion of your stock now.';
    } else if (q.includes('pending') || q.includes('order') || q.includes('ऑर्डर')) {
      const pending = db.orders.filter(o => o.sellerId === farmerId && o.status === 'PENDING').length;
      text = `You currently have ${pending} pending order(s). FreshMart Pune is offering ₹2,750/quintal for Tomato. Type "View my orders" to accept.`;
    } else if (q.includes('scheme') || q.includes('योजना')) {
      text = 'You are eligible for PM-KISAN (₹6,000/yr) and PM Crop Insurance (PMFBY). Type "Government schemes" to check details and download checklist documents.';
    } else if (q.includes('price') || q.includes('दर') || q.includes('भाव')) {
      text = 'Today\'s Pune Mandi Modal Prices: Tomato ₹2,780/q, Onion ₹2,350/q, Pomegranate ₹8,200/q. Prices are trending UP.';
    }

    const reply = {
      role: 'ai' as const,
      text,
      timestamp: new Date().toISOString()
    };
    return ok(reply);
  }

  // ----------------------------------------------------
  // QUALITY SCANS (CERTIFICATES)
  // ----------------------------------------------------
  if (cleanPath === '/quality/scans') {
    const list = db.quality.filter(q => q.crop !== 'Grapes');
    return ok(list);
  }

  if (cleanPath.startsWith('/quality/') && cleanPath.endsWith('/certificate')) {
    const sId = cleanPath.split('/')[2];
    const scan = db.quality.find(q => q.id === sId);
    const cert = {
      id: nextId('CRT'),
      certificateId: 'CERT-' + Math.random().toString(36).slice(-6).toUpperCase(),
      blockchainHash: '0x' + Math.random().toString(16).slice(2, 10) + Math.random().toString(16).slice(2, 10),
      qrCode: 'https://verify.kisannexus.in/qr/cert-' + sId,
      scan
    };
    if (scan) {
      scan.certificateId = cert.certificateId;
      scan.blockchainHash = cert.blockchainHash;
      emit();
    }
    return ok(cert);
  }

  // ----------------------------------------------------
  // TRACEABILITY
  // ----------------------------------------------------
  if (cleanPath.startsWith('/traceability/')) {
    const code = cleanPath.split('/')[2];
    const batch = db.traceBatches.find(b => b.batchCode === code || b.id === code || b.orderId === code);
    if (batch) {
      const events = db.traceEvents.filter(e => e.batchId === batch.id);
      return ok({ batch, events });
    }
  }

  if (cleanPath === '/traceability') {
    const list = db.traceBatches.filter(b => b.farmerId === farmerId);
    return ok(list);
  }

  // ----------------------------------------------------
  // BLOCKCHAIN DASHBOARD
  // ----------------------------------------------------
  if (cleanPath === '/blockchain/dashboard') {
    return ok({
      verifiedRecords: 24,
      totalTransactions: 42,
      networkStatus: 'CONNECTED',
      nodeCount: 12,
      gasPriceGwei: 21
    });
  }

  if (cleanPath === '/blockchain/trace') {
    const list = db.traceBatches.filter(b => b.farmerId === farmerId);
    return ok(list);
  }

  if (cleanPath.startsWith('/blockchain/contracts')) {
    const contracts = [
      {
        id: 'SC-101',
        name: 'Direct Farmer Escrow',
        type: 'Trading Contract',
        status: 'Active',
        executions: 42,
        totalValue: 482000,
        conditions: [
          { name: 'Quality certification Grade A', status: 'Passed', progress: 100 },
          { name: 'Rider GPS pickup check', status: 'Completed', progress: 100 },
          { name: 'Buyer delivery verification', status: 'Pending', progress: 50 }
        ],
        createdAt: '2026-08-20'
      }
    ];
    return ok(contracts);
  }

  if (cleanPath === '/crops') {
    const crops = [
      { id: 'C01', name: 'Tomato' },
      { id: 'C02', name: 'Onion' },
      { id: 'C03', name: 'Wheat' },
      { id: 'C04', name: 'Pomegranate' },
      { id: 'C05', name: 'Potato' },
      { id: 'C06', name: 'Soybean' },
      { id: 'C07', name: 'Cotton' }
    ];
    return ok(crops);
  }

  // ----------------------------------------------------
  // APMC MANDI PRICES
  // ----------------------------------------------------
  if (cleanPath === '/mandi/prices') {
    const comm = urlParams.get('commodity');
    let list = [
      { state: 'Maharashtra', market: 'Pune APMC', commodity: 'Tomato', variety: 'Hybrid Red', minPrice: 2400, maxPrice: 2900, modalPrice: 2780, arrivalDate: '2026-08-26', district: 'Pune', change: 4.2, demand: 'high', forecast: 'Rising expected' },
      { state: 'Maharashtra', market: 'Nashik APMC', commodity: 'Tomato', variety: 'Hybrid Red', minPrice: 2500, maxPrice: 3000, modalPrice: 2920, change: 6.1, demand: 'high', forecast: 'Rising expected', arrivalDate: '2026-08-26', district: 'Nashik' },
      { state: 'Maharashtra', market: 'Pimpri Market', commodity: 'Tomato', variety: 'Local', minPrice: 2300, maxPrice: 2800, modalPrice: 2690, change: 2.4, demand: 'medium', forecast: 'Stable', arrivalDate: '2026-08-26', district: 'Pune' },
      { state: 'Maharashtra', market: 'Pune APMC', commodity: 'Onion', variety: 'Lasalgaon Red', minPrice: 2000, maxPrice: 2500, modalPrice: 2350, arrivalDate: '2026-08-26', district: 'Pune', change: 2.8, demand: 'medium' },
      { state: 'Maharashtra', market: 'Pune APMC', commodity: 'Wheat', variety: 'Lokwan', minPrice: 2200, maxPrice: 2600, modalPrice: 2420, arrivalDate: '2026-08-26', district: 'Pune', change: -1.1, demand: 'medium' },
      { state: 'Maharashtra', market: 'Pune APMC', commodity: 'Pomegranate', variety: 'Bhagwa', minPrice: 7500, maxPrice: 9000, modalPrice: 8200, arrivalDate: '2026-08-26', district: 'Pune', change: 6.4, demand: 'high' }
    ];
    if (comm) {
      list = list.filter(m => m.commodity.toLowerCase() === comm.toLowerCase());
    }
    return ok({ prices: list, stats: { trendingUp: 4, trendingDown: 1, highDemand: 3, avgPrice: 3420 } });
  }

  if (cleanPath === '/mandi/commodities') {
    return ok(['Tomato', 'Onion', 'Wheat', 'Pomegranate', 'Potato', 'Soybean', 'Cotton']);
  }

  if (cleanPath === '/mandi/states') {
    return ok(['Maharashtra', 'Karnataka', 'Gujarat', 'Madhya Pradesh']);
  }

  if (cleanPath === '/mandi/summary') {
    return ok({ avgPrice: 3420, highestPrice: 8650, priceChange: 4.7, totalMarkets: 24 });
  }

  return err(`Endpoint not mocked: ${method} ${path}`, 'NOT_FOUND');
}
