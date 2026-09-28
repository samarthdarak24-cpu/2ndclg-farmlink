import React, { useState, useEffect, useMemo } from 'react';
import { Truck, Package, Clock, TrendingDown, MapPin, Navigation, Phone, Star, ChevronRight, Loader2, AlertCircle, CheckCircle2, Route } from 'lucide-react';
import { useToast, Modal } from '../components/dashboard/ui';
import { CheckAllBar, CheckAllCheckbox, CheckAllStatus, Checkbox } from '../components/selection/CheckboxUI';
import { useSelection } from '../components/selection/useSelection';
import { 
  getLogisticsStats, 
  getActiveShipments, 
  getShipmentDetails, 
  optimizeRoute, 
  getDeliveryHistory,
  type Shipment,
  type RouteOptimization,
  type LogisticsStats,
  type DeliveryHistory
} from '../system/logistics-service';

export const FarmerLogisticsPage: React.FC = () => {
  const toast = useToast();
  const [stats, setStats] = useState<LogisticsStats | null>(null);
  const [activeShipments, setActiveShipments] = useState<Shipment[]>([]);
  const [deliveryHistory, setDeliveryHistory] = useState<DeliveryHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [optimizationOpen, setOptimizationOpen] = useState(false);
  const [optimization, setOptimization] = useState<RouteOptimization | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'delivered' | 'delayed'>('all');

  // Check-all over the delivery history. `orderId` is the natural key (rows were
  // previously keyed by array index, which is unstable once a filter is applied).
  const visibleHistory = useMemo(
    () => deliveryHistory.filter(h => historyFilter === 'all' || h.status.toLowerCase() === historyFilter),
    [deliveryHistory, historyFilter],
  );
  const historyIds = useMemo(() => visibleHistory.map(h => h.orderId), [visibleHistory]);
  const allHistoryIds = useMemo(() => deliveryHistory.map(h => h.orderId), [deliveryHistory]);
  const selection = useSelection({ ids: historyIds, allIds: allHistoryIds });
  const [bulkNotice, setBulkNotice] = useState('');

  const bulkExportHistory = () => {
    const rows = deliveryHistory.filter(h => selection.selectedSet.has(h.orderId));
    const total = rows.reduce((s, h) => s + h.cost, 0);
    setBulkNotice(`Exported ${rows.length} deliver${rows.length === 1 ? 'y' : 'ies'} · ₹${total.toLocaleString()} freight`);
    selection.clear();
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [statsRes, shipmentsRes, historyRes] = await Promise.all([
        getLogisticsStats(),
        getActiveShipments(),
        getDeliveryHistory(undefined, 'all'),
      ]);
      
      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (shipmentsRes.success && shipmentsRes.data) setActiveShipments(shipmentsRes.data);
      if (historyRes.success && historyRes.data) setDeliveryHistory(historyRes.data);
    } catch (error) {
      toast.error('Failed to load logistics data');
    } finally {
      setLoading(false);
    }
  };

  const handleTrackShipment = async (shipment: Shipment) => {
    setSelectedShipment(shipment);
    setTrackingOpen(true);
  };

  const handleOptimizeRoute = async (shipment: Shipment) => {
    setSelectedShipment(shipment);
    setOptimizationOpen(true);
    setOptimizing(true);
    setOptimization(null);
    
    try {
      const res = await optimizeRoute(shipment.id);
      if (res.success && res.data) {
        setOptimization(res.data);
        toast.success('Route optimized successfully');
      } else {
        toast.error('Failed to optimize route');
      }
    } catch (error) {
      toast.error('Error optimizing route');
    } finally {
      setOptimizing(false);
    }
  };

  const getStatusColor = (status: Shipment['status']) => {
    const colors = {
      ORDER_CONFIRMED: 'bg-blue-100 text-blue-700',
      PICKUP_SCHEDULED: 'bg-purple-100 text-purple-700',
      PICKED_UP: 'bg-yellow-100 text-yellow-700',
      IN_TRANSIT: 'bg-orange-100 text-orange-700',
      OUT_FOR_DELIVERY: 'bg-green-100 text-green-700',
      DELIVERED: 'bg-emerald-100 text-emerald-700',
    };
    return colors[status] || 'bg-gray-100 text-gray-700';
  };

  const formatStatus = (status: string) => {
    return status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  };

  const formatETA = (eta: string) => {
    const date = new Date(eta);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (diffHrs < 1) return `${diffMins} minutes`;
    if (diffHrs < 24) return `${diffHrs}h ${diffMins}m`;
    return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-brand-fresh animate-spin mx-auto mb-3" />
          <p className="text-sm text-foreground-secondary">Loading logistics data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <h1 className="text-2xl font-bold text-foreground">Smart Logistics</h1>
          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-brand-fresh/10 text-brand-fresh">
            AI-Optimized
          </span>
        </div>
        <p className="text-sm text-foreground-secondary">
          Track your produce, optimize delivery and reduce transportation delays.
        </p>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-border p-5 hover:shadow-card transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                <Truck className="w-5 h-5 text-orange-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-foreground mb-1">{stats.activeShipments.toString().padStart(2, '0')}</p>
            <p className="text-xs text-foreground-secondary">Currently in transit</p>
          </div>

          <div className="bg-white rounded-2xl border border-border p-5 hover:shadow-card transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-foreground mb-1">{stats.deliveriesCompleted}</p>
            <p className="text-xs text-green-600 font-medium">+{stats.deliveriesCompletedChange}% this month</p>
          </div>

          <div className="bg-white rounded-2xl border border-border p-5 hover:shadow-card transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <TrendingDown className="w-5 h-5 text-blue-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-foreground mb-1">₹{stats.estimatedTransportCost.toLocaleString()}</p>
            <p className="text-xs text-foreground-secondary">Estimated cost this month</p>
          </div>

          <div className="bg-white rounded-2xl border border-border p-5 hover:shadow-card transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-purple-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-foreground mb-1">{stats.averageDeliveryTime} days</p>
            <p className="text-xs text-green-600 font-medium">↓ {Math.abs(stats.deliveryTimeChange)}% with optimization</p>
          </div>
        </div>
      )}

      {/* Active Shipments */}
      <div className="bg-white rounded-2xl border border-border overflow-hidden">
        <div className="p-5 border-b border-border">
          <h2 className="text-lg font-bold text-foreground">Active Shipments</h2>
          <p className="text-xs text-foreground-secondary mt-0.5">Real-time tracking for all in-transit produce</p>
        </div>
        <div className="p-5">
          {activeShipments.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-full bg-background mx-auto mb-4 flex items-center justify-center">
                <Package className="w-8 h-8 text-foreground-muted" />
              </div>
              <p className="text-sm font-medium text-foreground mb-1">No Active Shipments</p>
              <p className="text-xs text-foreground-secondary">Your shipments will appear here once orders are dispatched</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeShipments.map((shipment) => (
                <div key={shipment.id} className="border border-border rounded-xl p-4 hover:border-brand-fresh/30 hover:bg-brand-fresh/5 transition-all">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-bold text-foreground">Order {shipment.orderId}</p>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(shipment.status)}`}>
                          {formatStatus(shipment.status)}
                        </span>
                      </div>
                      <p className="text-xs text-foreground-secondary">{shipment.produceType} • {shipment.quantity} kg</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-foreground">₹{shipment.transportCost.toLocaleString()}</p>
                      <p className="text-xs text-foreground-secondary">Transport cost</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-foreground">{shipment.pickupLocation}</p>
                        <p className="text-xs text-foreground-secondary">Pickup</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-foreground">{shipment.destination}</p>
                        <p className="text-xs text-foreground-secondary">Destination</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-border">
                    <div className="flex items-center gap-4 text-xs text-foreground-secondary">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>ETA: {formatETA(shipment.eta)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5" />
                        <span>{shipment.logisticsPartner}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleOptimizeRoute(shipment)}
                        className="px-3 py-1.5 text-xs font-medium text-brand-deep bg-brand-fresh/10 hover:bg-brand-fresh/20 rounded-lg transition-colors"
                      >
                        Optimize
                      </button>
                      <button
                        onClick={() => handleTrackShipment(shipment)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-brand-deep hover:bg-brand-deep/90 rounded-lg transition-colors flex items-center gap-1"
                      >
                        Track
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delivery History */}
      <div className="bg-white rounded-2xl border border-border overflow-hidden">
        <div className="p-5 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-foreground">Delivery History</h2>
              <p className="text-xs text-foreground-secondary mt-0.5">Past shipments and performance</p>
            </div>
            <div className="flex gap-2">
              {(['all', 'delivered', 'delayed'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setHistoryFilter(filter)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    historyFilter === filter
                      ? 'bg-brand-deep text-white'
                      : 'bg-background text-foreground-secondary hover:bg-background-secondary'
                  }`}
                >
                  {filter.charAt(0).toUpperCase() + filter.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Check-all toolbar */}
          <div className="flex flex-wrap items-center gap-3 mt-3">
            <CheckAllCheckbox
              summary={selection.summary}
              onToggleAll={selection.toggleAll}
              noun="deliveries"
              testId="deliveries-check-all"
            />
            <span className="text-xs text-foreground-muted font-mono" data-testid="deliveries-rowcount">
              {visibleHistory.length} of {deliveryHistory.length} deliveries shown
            </span>
          </div>
        </div>

        <div className="px-5 pt-4 space-y-3">
          <CheckAllStatus
            summary={selection.summary}
            selectedIds={selection.selected}
            idPrefix="deliveries-check-all"
          />

          <CheckAllBar
            summary={selection.summary}
            noun="delivery"
            plural="deliveries"
            onClear={selection.clear}
            onInvert={selection.invert}
            idPrefix="deliveries-check-all"
            actions={
              <button
                onClick={bulkExportHistory}
                className="h-8 px-3 rounded-lg bg-brand-deep text-white text-xs font-medium hover:bg-brand-primary"
                data-testid="deliveries-bulk-export"
              >
                Export selected
              </button>
            }
          />

          {bulkNotice && (
            <div
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
              data-testid="deliveries-bulk-notice"
            >
              {bulkNotice}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-background text-xs text-foreground-secondary">
              <tr>
                <th className="px-5 py-3 w-10">
                  <Checkbox
                    checked={selection.summary.all}
                    indeterminate={selection.summary.some}
                    onChange={selection.toggleAll}
                    label={selection.summary.all ? 'Deselect all deliveries' : 'Select all deliveries'}
                    size="md"
                    testId="deliveries-head-checkbox"
                  />
                </th>
                <th className="px-5 py-3 text-left font-medium">Order ID</th>
                <th className="px-5 py-3 text-left font-medium">Produce</th>
                <th className="px-5 py-3 text-left font-medium">Destination</th>
                <th className="px-5 py-3 text-left font-medium">Delivered</th>
                <th className="px-5 py-3 text-left font-medium">Time</th>
                <th className="px-5 py-3 text-left font-medium">Cost</th>
                <th className="px-5 py-3 text-left font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleHistory.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-sm text-foreground-muted">
                    No deliveries match this filter.
                  </td>
                </tr>
              ) : visibleHistory.map((delivery) => (
                <tr
                  key={delivery.orderId}
                  className={`hover:bg-background/50 transition-colors ${
                    selection.selectedSet.has(delivery.orderId) ? 'bg-brand-subtle/60' : ''
                  }`}
                  data-testid="delivery-row"
                  data-row-id={delivery.orderId}
                  data-checked={selection.selectedSet.has(delivery.orderId) ? 'true' : 'false'}
                >
                  <td className="px-5 py-3">
                    <Checkbox
                      checked={selection.selectedSet.has(delivery.orderId)}
                      onChange={() => selection.toggle(delivery.orderId)}
                      label={`Select delivery ${delivery.orderId}`}
                      testId={`delivery-check-${delivery.orderId}`}
                    />
                  </td>
                  <td className="px-5 py-3 text-sm font-medium text-foreground">{delivery.orderId}</td>
                  <td className="px-5 py-3 text-sm text-foreground-secondary">{delivery.produceType}</td>
                  <td className="px-5 py-3 text-sm text-foreground-secondary">{delivery.destination}</td>
                  <td className="px-5 py-3 text-sm text-foreground-secondary">
                    {new Date(delivery.deliveredDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                  </td>
                  <td className="px-5 py-3 text-sm text-foreground-secondary">{delivery.deliveryTime}h</td>
                  <td className="px-5 py-3 text-sm font-medium text-foreground">₹{delivery.cost.toLocaleString()}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                      delivery.status === 'DELIVERED' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {delivery.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Tracking Modal */}
      {selectedShipment && (
        <Modal
          open={trackingOpen}
          onClose={() => setTrackingOpen(false)}
          title="Live Shipment Tracking"
          subtitle={`Order ${selectedShipment.orderId}`}
          widthClass="max-w-2xl"
        >
          <div className="space-y-6">
            {/* Map Placeholder */}
            <div className="relative h-64 bg-gradient-to-br from-brand-fresh/5 to-brand-deep/5 rounded-2xl border-2 border-dashed border-border overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <MapPin className="w-12 h-12 text-brand-fresh mx-auto mb-3" />
                  <p className="text-sm font-medium text-foreground mb-1">Live Tracking Map</p>
                  <p className="text-xs text-foreground-secondary max-w-xs">
                    Real-time GPS tracking visualization will appear here
                  </p>
                </div>
              </div>
              {/* Route visualization overlay */}
              <div className="absolute top-4 left-4 bg-white rounded-xl p-3 shadow-card">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                  <p className="text-xs font-medium text-foreground">Live</p>
                </div>
                <p className="text-xs text-foreground-secondary">{selectedShipment.currentLocation}</p>
              </div>
            </div>

            {/* Tracking Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-background rounded-xl p-4">
                <p className="text-xs text-foreground-secondary mb-1">Distance Remaining</p>
                <p className="text-2xl font-bold text-foreground">{selectedShipment.distanceRemaining} km</p>
              </div>
              <div className="bg-background rounded-xl p-4">
                <p className="text-xs text-foreground-secondary mb-1">Estimated Arrival</p>
                <p className="text-2xl font-bold text-foreground">{formatETA(selectedShipment.eta)}</p>
              </div>
            </div>

            {/* Logistics Partner */}
            <div className="bg-background rounded-xl p-4">
              <p className="text-sm font-bold text-foreground mb-3">Logistics Partner</p>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-foreground-secondary mb-1">Partner</p>
                  <p className="font-medium text-foreground">{selectedShipment.logisticsPartner}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground-secondary mb-1">Vehicle</p>
                  <p className="font-medium text-foreground">{selectedShipment.vehicleNumber}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground-secondary mb-1">Driver</p>
                  <p className="font-medium text-foreground">{selectedShipment.driverName}</p>
                </div>
                <div>
                  <p className="text-xs text-foreground-secondary mb-1">Contact</p>
                  <a href={`tel:${selectedShipment.driverContact}`} className="font-medium text-brand-fresh hover:underline flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    {selectedShipment.driverContact}
                  </a>
                </div>
              </div>
            </div>

            {/* Timeline */}
            <div className="bg-background rounded-xl p-4">
              <p className="text-sm font-bold text-foreground mb-4">Shipment Timeline</p>
              <div className="space-y-3">
                {[
                  { label: 'Order Confirmed', status: 'ORDER_CONFIRMED', completed: true },
                  { label: 'Pickup Scheduled', status: 'PICKUP_SCHEDULED', completed: true },
                  { label: 'Picked Up', status: 'PICKED_UP', completed: true },
                  { label: 'In Transit', status: 'IN_TRANSIT', completed: selectedShipment.status === 'IN_TRANSIT' || selectedShipment.status === 'OUT_FOR_DELIVERY' || selectedShipment.status === 'DELIVERED' },
                  { label: 'Out for Delivery', status: 'OUT_FOR_DELIVERY', completed: selectedShipment.status === 'OUT_FOR_DELIVERY' || selectedShipment.status === 'DELIVERED' },
                  { label: 'Delivered', status: 'DELIVERED', completed: selectedShipment.status === 'DELIVERED' },
                ].map((step, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div className="relative">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        step.completed ? 'bg-brand-fresh text-white' : 'bg-background-secondary text-foreground-muted'
                      }`}>
                        {step.completed ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-2 h-2 rounded-full bg-current" />}
                      </div>
                      {idx < 5 && (
                        <div className={`absolute left-4 top-8 w-0.5 h-6 ${step.completed ? 'bg-brand-fresh' : 'bg-border'}`} />
                      )}
                    </div>
                    <div className="flex-1 pt-1">
                      <p className={`text-sm font-medium ${step.completed ? 'text-foreground' : 'text-foreground-muted'}`}>
                        {step.label}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Route Optimization Modal */}
      {selectedShipment && (
        <Modal
          open={optimizationOpen}
          onClose={() => setOptimizationOpen(false)}
          title="AI Route Optimization"
          subtitle={`Order ${selectedShipment.orderId}`}
          widthClass="max-w-2xl"
        >
          <div className="space-y-6">
            {optimizing ? (
              <div className="py-12 text-center">
                <div className="w-16 h-16 rounded-full bg-brand-fresh/10 mx-auto mb-4 flex items-center justify-center">
                  <Route className="w-8 h-8 text-brand-fresh animate-pulse" />
                </div>
                <p className="text-sm font-medium text-foreground mb-2">Analyzing Route...</p>
                <p className="text-xs text-foreground-secondary max-w-sm mx-auto">
                  Processing traffic data, distance constraints and delivery windows
                </p>
              </div>
            ) : optimization ? (
              <>
                {/* Comparison */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-background rounded-xl p-4 border-2 border-border">
                    <p className="text-xs text-foreground-secondary mb-3">Current Route</p>
                    <div className="space-y-2">
                      <div>
                        <p className="text-2xl font-bold text-foreground">{optimization.currentRoute.distance} km</p>
                        <p className="text-xs text-foreground-secondary">Distance</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-foreground">{Math.floor(optimization.currentRoute.time / 60)}h {optimization.currentRoute.time % 60}m</p>
                        <p className="text-xs text-foreground-secondary">Time</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-foreground">₹{optimization.currentRoute.cost.toLocaleString()}</p>
                        <p className="text-xs text-foreground-secondary">Cost</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-brand-fresh/10 to-brand-deep/10 rounded-xl p-4 border-2 border-brand-fresh">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-xs font-medium text-brand-deep">AI Optimized Route</p>
                      <span className="px-2 py-0.5 bg-brand-fresh text-white text-xs font-medium rounded-full">
                        Recommended
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div>
                        <p className="text-2xl font-bold text-foreground">{optimization.optimizedRoute.distance} km</p>
                        <p className="text-xs text-green-600 font-medium">-{optimization.savings.distance} km</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-foreground">{Math.floor(optimization.optimizedRoute.time / 60)}h {optimization.optimizedRoute.time % 60}m</p>
                        <p className="text-xs text-green-600 font-medium">-{optimization.savings.time} min</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-foreground">₹{optimization.optimizedRoute.cost.toLocaleString()}</p>
                        <p className="text-xs text-green-600 font-medium">Save ₹{optimization.savings.cost}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Savings Summary */}
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                      <TrendingDown className="w-5 h-5 text-green-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-green-900 mb-1">Potential Savings</p>
                      <div className="grid grid-cols-3 gap-4 text-xs">
                        <div>
                          <p className="text-green-700 font-medium">{optimization.savings.distance} km</p>
                          <p className="text-green-600">Shorter distance</p>
                        </div>
                        <div>
                          <p className="text-green-700 font-medium">{optimization.savings.time} min</p>
                          <p className="text-green-600">Faster delivery</p>
                        </div>
                        <div>
                          <p className="text-green-700 font-medium">₹{optimization.savings.cost}</p>
                          <p className="text-green-600">{optimization.savings.percentage}% cost reduction</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => setOptimizationOpen(false)}
                    className="flex-1 px-4 py-2.5 text-sm font-medium text-foreground bg-background hover:bg-background-secondary rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      toast.success('Optimized route applied successfully');
                      setOptimizationOpen(false);
                    }}
                    className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-brand-deep hover:bg-brand-deep/90 rounded-xl transition-colors"
                  >
                    Apply Optimized Route
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </Modal>
      )}
    </div>
  );
};

export default FarmerLogisticsPage;
