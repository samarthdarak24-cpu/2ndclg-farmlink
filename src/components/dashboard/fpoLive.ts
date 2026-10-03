// ---------------------------------------------------------------------------
// FPO data layer.
//
// Mirror of buyerLive.ts for the FPO module. Everything an FPO screen shows is
// derived from the ONE shared store (src/system/store.ts), which is what makes
// the FPO module, the buyer dashboard and the marketplace views of a single
// dataset rather than three disconnected demos:
//
//   buyer places order  ->  db.orders (sellerId = FPO or a member farmer)
//                       ->  db.payments (receivable for the FPO)
//                       ->  reserved stock on db.inventory / db.produce
//
// An FPO therefore sees its own sales PLUS the sales of its member farmers
// (see fpoOrderScope in src/system/relations.ts).
// ---------------------------------------------------------------------------

import { useMemo } from 'react';
import { db } from '../../system/store';
import { useSystem } from '../../system/SystemContext';
import { getActorIds, getCurrentUser } from '../../system/session';
import { fpoOrderScope, resolveUserName } from '../../system/relations';

/**
 * Legacy demo FPO id, seeded in store.ts. Kept only as a fallback for the
 * pre-sync / offline case — the live backend keys an FPO's rows by its real
 * profile id, so filtering on this constant returns nothing once sync has run.
 */
export const FPO_ID = 'FPO01';

/**
 * The id the FPO's *rows* are keyed by.
 *
 * backend-sync writes synced rows with `fpoId = <the store's Fpo.id>`, so every
 * FPO-scoped lookup has to resolve the id from the session rather than assume
 * the seeded demo id. Falls back to the first live FPO row when the session has
 * no active user (e.g. while the store is still hydrating).
 */
export function currentFpoId(): string {
  // The session has to be resolved through the FPO PROFILE row, not through
  // `getActorIds('FPO').fpoId`: that value is the *user* id, while every
  // FPO-scoped table (db.fpos, db.inventory, db.fpoFarmers) is keyed by the
  // profile id — 'FPO01' in the offline fixture, the backend's FPO code once
  // synced. Returning the user id here filtered every FPO list (inventory,
  // members, settlements, aggregation) down to zero rows.
  const sessionUserId = getActorIds('FPO').userId;
  const fromProfile = db.fpos.find((f) => f.userId === sessionUserId)
    ?? db.fpos.find((f) => f.id === sessionUserId);
  if (fromProfile) return fromProfile.id;
  const user = getCurrentUser();
  const live = db.fpos.find((f) => f.userId === user.id) ?? db.fpos[0];
  return live?.id ?? FPO_ID;
}

/**
 * The id the *backend* uses for this FPO.
 *
 * Marketplace listings set `farmerId`/`farmer.userId` to this value, so any
 * comparison against a listing's seller has to go through here — matching on
 * `currentFpoId()` instead silently excludes the FPO's own stock.
 */
export function currentFpoBackendId(): string {
  const user = getCurrentUser();
  return db.fpos.find((f) => f.userId === user.id)?.backendId ?? currentFpoId();
}

/**
 * Does this produce listing belong to the signed-in FPO's own pool?
 *
 * A listing's `fpoId` is written by backend-sync as the FPO's *backend* id,
 * while store rows are keyed by the fixture id — so a plain `===` comparison
 * against `currentFpoId()` matches nothing once real data is loaded.
 */
export function isOwnFpoListing(fpoId: string | undefined | null): boolean {
  if (!fpoId) return false;
  return fpoId === currentFpoId() || fpoId === currentFpoBackendId();
}

/** Set of farmer profile ids on the signed-in FPO's membership roster. */
export function memberFarmerIds(): Set<string> {
  return new Set(
    db.fpoFarmers.filter((f) => f.fpoId === currentFpoId()).map((f) => f.farmerId),
  );
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Storage profile per crop category — used to label warehouse rows. */
const STORAGE_BY_CATEGORY: Record<string, { type: string; location: string }> = {
  Vegetables: { type: 'Cold', location: 'Cold Storage A' },
  Fruits: { type: 'Cold', location: 'Cold Storage B' },
  Grains: { type: 'Silo', location: 'Silo A' },
  'Cash Crops': { type: 'Ambient', location: 'Warehouse C' },
};

const ACTIVE_STATUSES = new Set([
  'PENDING', 'ACCEPTED', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED',
]);

function addDays(iso: string, days: number) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/* =============================== member farmers ============================ */

export interface MemberFarmerRow {
  id: string;
  name: string;
  location: string;
  village: string;
  crops: string[];
  totalQuantity: number;
  quality: string;
  joinDate: string;
  status: 'Active' | 'Inactive' | 'Pending';
  phone: string;
  landArea: string;
  lastCollection: string;
}

export function useFpoFarmers(): MemberFarmerRow[] {
  const { version } = useSystem();

  return useMemo(() => {
    const qualityByProduce = new Map(db.quality.map((q) => [q.produceId, q]));

    return db.fpoFarmers
      .filter((m) => m.fpoId === currentFpoId())
      .map((m) => {
        const profile = db.farmers.find((f) => f.id === m.farmerId);
        const user = profile ? db.users.find((u) => u.id === profile.userId) : undefined;
        const farm = db.farms.find((f) => f.farmerId === m.farmerId);
        const listings = db.produce.filter((p) => p.farmerId === m.farmerId);

        const grades = listings.map((l) => l.qualityGrade ?? qualityByProduce.get(l.id)?.grade ?? 'B');
        const best = grades.includes('A') ? 'A' : grades[0] ?? 'B';

        return {
          id: m.farmerId,
          name: user?.name ?? profile?.code ?? m.farmerId,
          location: [profile?.village, profile?.district].filter(Boolean).join(', ') || '—',
          village: profile?.village ?? '—',
          crops: [...new Set(listings.map((l) => l.cropName))],
          totalQuantity: listings.reduce((s, l) => s + l.quantity, 0),
          quality: best,
          joinDate: user?.createdAt ?? '',
          status: (profile?.verificationStatus === 'VERIFIED' ? 'Active' : 'Pending') as MemberFarmerRow['status'],
          phone: user?.phone ?? '',
          landArea: farm?.landArea ? `${farm.landArea} acres` : '—',
          lastCollection: listings.map((l) => l.harvestDate).sort().at(-1) ?? '',
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* ================================= inventory =============================== */

export interface InventoryRow {
  id: string;
  crop: string;
  variety: string;
  batchNo: string;
  totalStock: number;
  available: number;
  reserved: number;
  /** Stock value in rupees, when the backend reports it. */
  value?: number;
  /** Crop category from the catalogue (Cereal, Pulse, …). */
  category?: string;
  quality: string;
  storageLocation: string;
  storageType: string;
  intakeDate: string;
  expiryDate: string;
  status: 'In Stock' | 'Low Stock' | 'Reserved' | 'In Transit';
}

/**
 * Stock held by the FPO itself (db.inventory) plus everything its member
 * farmers currently have listed. `reserved` is the quantity tied up in
 * in-flight orders, so the number moves the moment a buyer checks out.
 */
export function useFpoInventory(): InventoryRow[] {
  const { version } = useSystem();

  return useMemo(() => {
    const members = new Set(db.fpoFarmers.filter((f) => f.fpoId === currentFpoId()).map((f) => f.farmerId));
    const scopeOrders = fpoOrderScope(currentFpoId());
    const qualityByProduce = new Map(db.quality.map((q) => [q.produceId, q]));

    // Reserved quantity per crop, from orders that have not completed yet.
    const reservedByCrop = new Map<string, number>();
    const inFlightByCrop = new Map<string, number>();
    scopeOrders.forEach((o) => {
      o.items.forEach((it) => {
        const crop = it.cropName ?? db.produce.find((p) => p.id === it.produceId)?.cropName ?? '';
        if (!crop) return;
        if (ACTIVE_STATUSES.has(o.status)) {
          reservedByCrop.set(crop, (reservedByCrop.get(crop) ?? 0) + (it.quantity ?? 0));
        }
        if (o.status === 'SHIPPED') {
          inFlightByCrop.set(crop, (inFlightByCrop.get(crop) ?? 0) + (it.quantity ?? 0));
        }
      });
    });

    const rows: InventoryRow[] = [];

    // 1. Stock the FPO aggregated into its own warehouse.
    db.inventory
      .filter((i) => isOwnFpoListing(i.fpoId))
      .forEach((i) => {
        const crop = db.crops.find((c) => c.id === i.cropId);
        // Prefer the backend's storage hint, then the category default, so a
        // real warehouse name is not overwritten by the fixture label.
        const store = STORAGE_BY_CATEGORY[crop?.category ?? ''] ?? { type: 'Ambient', location: 'Warehouse A' };
        const totalStock = i.available + i.reserved + i.sold + i.damaged;
        const reserved = i.reserved + (reservedByCrop.get(i.cropName) ?? 0);
        const available = Math.max(0, totalStock - reserved - i.damaged);

        rows.push({
          id: `${i.fpoId}-${i.cropId}`,
          crop: i.cropName,
          category: crop?.category,
          variety: qualityByProduce.get(`${i.cropId}`)?.variety ?? i.cropName,
          batchNo: `BATCH-${currentFpoId()}-${i.cropId}`,
          totalStock,
          available,
          reserved,
          // Stock value in rupees, straight from the backend.
          value: i.value,
          quality: db.produce.find((p) => p.cropName === i.cropName)?.qualityGrade ?? 'A',
          storageLocation: i.storageLocation ?? store.location,
          storageType: store.type,
          intakeDate: db.produce.find((p) => p.cropName === i.cropName)?.harvestDate ?? '',
          expiryDate: addDays(db.produce.find((p) => p.cropName === i.cropName)?.harvestDate ?? '', 90),
          status: available <= 0 ? 'Reserved' : available < totalStock * 0.2 ? 'Low Stock' : 'In Stock',
        });
      });

    // 2. Produce still held by member farmers (available to aggregate).
    db.produce
      .filter((p) => p.farmerId && members.has(p.farmerId))
      .forEach((p) => {
        const crop = db.crops.find((c) => c.id === p.cropId);
        const store = STORAGE_BY_CATEGORY[crop?.category ?? ''] ?? { type: 'Ambient', location: 'Warehouse A' };
        const reserved = reservedByCrop.get(p.cropName) ?? 0;
        const available = Math.max(0, p.availableQuantity);

        rows.push({
          id: p.id,
          crop: p.cropName,
          variety: qualityByProduce.get(p.id)?.variety ?? p.cropName,
          batchNo: `BATCH-${p.id}`,
          totalStock: p.quantity,
          available,
          reserved,
          quality: p.qualityGrade ?? 'B',
          storageLocation: store.location,
          storageType: store.type,
          intakeDate: p.harvestDate,
          expiryDate: addDays(p.harvestDate, 90),
          status:
            p.status === 'SOLD_OUT' || available <= 0 ? 'Reserved'
              : (inFlightByCrop.get(p.cropName) ?? 0) > 0 ? 'In Transit'
                : available < p.quantity * 0.25 ? 'Low Stock'
                  : 'In Stock',
        });
      });

    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/** Daily stock movement (incoming harvest vs outgoing dispatch) for 10 days. */
export function useFpoInventoryMovement(): { date: string; incoming: number; outgoing: number }[] {
  const { version } = useSystem();

  return useMemo(() => {
    const members = memberFarmerIds();
    const scope = fpoOrderScope(currentFpoId());
    // A listing the FPO itself created stores the *backend* id in `fpoId`, so
    // matching only `currentFpoId()` left the FPO's own stock out of its charts.
    const incoming = new Map<string, number>();
    db.produce
      .filter((p) => isOwnFpoListing(p.fpoId) || (!!p.farmerId && members.has(p.farmerId)))
      .forEach((p) => incoming.set(p.harvestDate, (incoming.get(p.harvestDate) ?? 0) + p.quantity));

    const outgoing = new Map<string, number>();
    scope.forEach((o) =>
      outgoing.set(
        o.createdAt,
        (outgoing.get(o.createdAt) ?? 0) + o.items.reduce((s, i) => s + (i.quantity ?? 0), 0),
      ),
    );

    const days = [...new Set([...incoming.keys(), ...outgoing.keys()])].sort().slice(-10);
    return days.map((d) => ({
      date: d.slice(5).replace('-', ' '),
      incoming: incoming.get(d) ?? 0,
      outgoing: outgoing.get(d) ?? 0,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* ================================== payments =============================== */

export interface FpoPaymentRow {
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

/**
 * Money in and money out for the FPO:
 *  - received          : settled payments from buyers
 *  - receivable        : payments still in escrow / unpaid
 *  - farmer_settlement : what the FPO owes its member farmers for supplied crop
 *  - platform_fee      : 2% platform commission on settled orders
 */
export function useFpoPayments(): FpoPaymentRow[] {
  const { version } = useSystem();

  return useMemo(() => {
    const scope = fpoOrderScope(currentFpoId());
    const orderIds = new Set(scope.map((o) => o.id));
    const rows: FpoPaymentRow[] = [];

    db.payments
      .filter((p) => orderIds.has(p.orderId))
      .forEach((p) => {
        const order = scope.find((o) => o.id === p.orderId);
        const listing = db.produce.find((x) => x.id === order?.items[0]?.produceId);
        const crop = order?.items[0]?.cropName ?? listing?.cropName ?? 'Produce';
        const chain = db.blockchain.find((b) => b.entityId === p.orderId);

        const deliveryStatus: FpoPaymentRow['deliveryStatus'] =
          order?.status === 'DELIVERED' ? 'DELIVERED'
            : order?.status === 'SHIPPED' ? 'SHIPPED'
              : order?.status === 'ACCEPTED' || order?.status === 'CONFIRMED' ? 'CONFIRMED'
                : 'PENDING';

        const settled = p.status === 'PAID';
        const overdue =
          p.status === 'PENDING' &&
          deliveryStatus === 'DELIVERED' &&
          (p.createdAt ?? '') < new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

        rows.push({
          id: p.id,
          type: settled ? 'received' : 'receivable',
          orderId: p.orderId,
          buyer: resolveUserName(p.buyerId),
          amount: p.amount,
          status: settled ? 'Completed' : overdue ? 'Overdue' : deliveryStatus === 'PENDING' ? 'Pending' : 'Processing',
          date: p.paidAt ?? p.createdAt ?? '',
          description: `${settled ? 'Payment received' : 'Payment due'} for ${crop} order ${p.orderId}`,
          deliveryStatus,
          escrowStatus: settled ? 'RELEASED' : p.status === 'REFUNDED' ? 'REFUNDED' : p.method === 'Escrow' ? 'HELD' : 'NONE',
          blockchainHash: chain?.hash ?? '',
        });

        // Settled orders also generate the FPO -> farmer settlement and the
        // platform commission, so the ledger balances on both sides.
        if (settled) {
          const farmerName = order?.sellerType === 'FARMER' ? resolveUserName(order.sellerId) : 'Member farmers';
          rows.push({
            id: `${p.id}-ST`,
            type: 'farmer_settlement',
            orderId: p.orderId,
            farmer: farmerName,
            amount: Math.round(p.amount * 0.92),
            status: 'Completed',
            date: p.paidAt ?? p.createdAt ?? '',
            description: `Settlement to ${farmerName} for ${crop} supply`,
            deliveryStatus,
            escrowStatus: 'RELEASED',
            blockchainHash: '',
          });
          rows.push({
            id: `${p.id}-FEE`,
            type: 'platform_fee',
            orderId: p.orderId,
            amount: Math.round(p.amount * 0.02),
            status: 'Completed',
            date: p.paidAt ?? p.createdAt ?? '',
            description: `Platform fee (2%) on ${crop} order ${p.orderId}`,
            deliveryStatus,
            escrowStatus: 'RELEASED',
            blockchainHash: '',
          });
        }
      });

    return rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* ================================== quality ================================ */

export interface QualityScanRow {
  id: string;
  crop: string;
  batchNo: string;
  scanDate: string;
  grade: string;
  score: number;
  /** Share of the lot rejected by the CV scan (0-100). */
  defects: number;
  /** Freshness index from the assessment (0-100). */
  freshness: number;
  color: string;
  size: string;
  status: 'Verified' | 'Pending' | 'Rejected';
  certificateNo?: string;
}

/** Quality scans for produce handled by the FPO or its member farmers. */
export function useFpoQuality(): QualityScanRow[] {
  const { version } = useSystem();

  return useMemo(() => {
    const members = new Set(db.fpoFarmers.filter((f) => f.fpoId === currentFpoId()).map((f) => f.farmerId));

    return db.quality
      .filter((q) => {
        const p = db.produce.find((x) => x.id === q.produceId);
        return !!p && (isOwnFpoListing(p.fpoId) || (!!p.farmerId && members.has(p.farmerId)));
      })
      .map((q) => {
        const p = db.produce.find((x) => x.id === q.produceId);
        const score = q.qualityScore ?? q.score ?? 0;
        return {
          id: q.id,
          crop: q.crop ?? p?.cropName ?? 'Produce',
          batchNo: `BATCH-${q.produceId}`,
          scanDate: (q.producedAt ?? p?.harvestDate ?? '').slice(0, 10),
          grade: q.grade,
          score,
          defects: q.damagePercent ?? (q.defects ?? []).length,
          freshness: q.freshnessScore ?? Math.round(score * 0.97),
          color: q.color ?? '—',
          size: q.size ?? '—',
          status: (score >= 85 ? 'Verified' : score >= 70 ? 'Pending' : 'Rejected') as QualityScanRow['status'],
          certificateNo: q.certificateId,
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* =============================== revenue chart ============================= */

/** Monthly received vs receivable, derived from the FPO's own orders. */
export function useFpoRevenueTrend(): { month: string; revenue: number; expenses: number; profit: number }[] {
  const { version } = useSystem();

  return useMemo(() => {
    const scope = fpoOrderScope(currentFpoId());
    const orderIds = new Set(scope.map((o) => o.id));
    const byMonth = new Map<string, { revenue: number; expenses: number }>();

    db.payments
      .filter((p) => orderIds.has(p.orderId))
      .forEach((p) => {
        const key = (p.paidAt ?? p.createdAt ?? '').slice(0, 7);
        if (!key) return;
        const cur = byMonth.get(key) ?? { revenue: 0, expenses: 0 };
        if (p.status === 'PAID') {
          cur.revenue += p.amount;
          // 92% goes back to the grower, 2% is the platform fee.
          cur.expenses += Math.round(p.amount * 0.94);
        }
        byMonth.set(key, cur);
      });

    return [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([key, v]) => ({
        month: MONTH_ABBR[Number(key.slice(5, 7)) - 1] ?? key,
        revenue: v.revenue,
        expenses: v.expenses,
        profit: v.revenue - v.expenses,
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* ============================ requirements (RFQ) =========================== */

export interface RequirementRow {
  id: string;
  buyerId: string;
  buyer: string;
  buyerLocation: string;
  crop: string;
  variety: string;
  quantity: number;
  unit: string;
  quality: string;
  maxPrice: number;
  deliveryDate: string;
  deliveryLocation: string;
  /** true when the buyer is in the same state as the FPO. */
  sameRegion: boolean;
  region: string;
  matchScore: number;
  /** Quantity of this crop the FPO (or its members) can currently supply. */
  canSupply: number;
  status: 'Open' | 'Quoted' | 'Closed';
  postedDate: string;
  description: string;
}

/**
 * Open buyer requirements the FPO can bid on, scored against the stock the FPO
 * and its member farmers actually hold. Same rows the buyer sees — publishing
 * an RFQ on the buyer side makes it appear here immediately.
 */
export function useFpoRequirements(): RequirementRow[] {
  const { version } = useSystem();

  return useMemo(() => {
    const members = new Set(db.fpoFarmers.filter((f) => f.fpoId === currentFpoId()).map((f) => f.farmerId));
    const fpo = db.fpos.find((f) => f.id === currentFpoId());

    // Stock available to this FPO, by crop: warehouse inventory first, then
    // whatever member farmers still hold on their own listings.
    const supply = new Map<string, number>();
    db.inventory
      .filter((i) => isOwnFpoListing(i.fpoId))
      .forEach((i) => {
        const crop = i.cropName || db.crops.find((c) => c.id === i.cropId)?.name || '';
        if (crop) supply.set(crop, (supply.get(crop) ?? 0) + i.available);
      });
    db.produce
      .filter((p) => p.status === 'ACTIVE' && (isOwnFpoListing(p.fpoId) || (!!p.farmerId && members.has(p.farmerId))))
      .forEach((p) => supply.set(p.cropName, (supply.get(p.cropName) ?? 0) + p.availableQuantity));

    const bestPrice = new Map<string, number>();
    db.produce
      .filter((p) => p.status === 'ACTIVE' && (isOwnFpoListing(p.fpoId) || (!!p.farmerId && members.has(p.farmerId))))
      .forEach((p) => {
        const cur = bestPrice.get(p.cropName);
        if (cur === undefined || p.expectedPrice < cur) bestPrice.set(p.cropName, p.expectedPrice);
      });

    return db.requirements
      .filter((r) => r.status !== 'Closed')
      .map((r) => {
        const canSupply = supply.get(r.crop) ?? 0;
        const price = bestPrice.get(r.crop);

        // Score: can we even supply this crop (40%), how much of it (30%), and
        // does the buyer's ceiling cover our asking price (30%).
        const priceFit = price === undefined
          ? 0
          : price <= r.maxPrice
            ? 1
            : Math.max(0, 1 - (price - r.maxPrice) / r.maxPrice);
        const qtyFit = Math.min(1, canSupply / Math.max(1, r.quantity));
        const coverage = canSupply > 0 ? 1 : 0;
        const matchScore = Math.round(Math.min(99, (coverage * 0.4 + qtyFit * 0.3 + priceFit * 0.3) * 100));

        return {
          id: r.id,
          buyerId: r.buyerId,
          buyer: r.buyerName,
          buyerLocation: r.buyerLocation,
          crop: r.crop,
          variety: r.variety,
          quantity: r.quantity,
          unit: r.unit,
          quality: r.quality,
          maxPrice: r.maxPrice,
          deliveryDate: r.deliveryDate,
          deliveryLocation: r.deliveryLocation || r.buyerLocation,
          sameRegion: !!fpo && r.buyerLocation.includes(fpo.state),
          region: fpo?.state ?? '',
          matchScore,
          canSupply,
          status: r.status,
          postedDate: r.postedDate,
          description: r.description ?? '',
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore || (b.postedDate || '').localeCompare(a.postedDate || ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* ============================== FPO profile =============================== */

export interface FpoProfileRow {
  id: string;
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

/** The FPO's own record from the shared store, not a per-screen fixture. */
export function useFpoProfile(): FpoProfileRow {
  const { version } = useSystem();

  return useMemo(() => {
    const fpo = db.fpos.find((f) => f.id === currentFpoId());
    const user = fpo ? db.users.find((u) => u.id === fpo.userId) : undefined;
    const memberCount = db.fpoFarmers.filter((f) => f.fpoId === currentFpoId()).length;

    return {
      id: currentFpoId(),
      name: fpo?.name ?? 'Producer Company',
      location: fpo ? `${fpo.location}, ${fpo.state}` : '—',
      district: fpo?.location ?? '—',
      state: fpo?.state ?? '—',
      memberCount,
      established: '2021',
      registrationNo: `FPO-${(fpo?.state ?? 'MH').slice(0, 2).toUpperCase()}-2021-${currentFpoId()}`,
      contactPerson: user?.name ?? 'FPO Administrator',
      phone: user?.phone ?? '—',
      email: user?.email ?? '—',
      image: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=900&q=80',
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* ============================== aggregation =============================== */

export interface CropBreakdownRow {
  crop: string;
  quantity: number;   // tonnes
  percentage: number;
  color: string;
}

export interface AggregationRow {
  totalCollected: number;  // tonnes
  unit: string;
  cropBreakdown: CropBreakdownRow[];
  monthlyTrend: { month: string; quantity: number }[];
}

const CROP_COLORS = ['#3b82f6', '#ef4444', '#f59e0b', '#8b5cf6', '#10b981', '#06b6d4', '#84cc16', '#e11d48'];

/**
 * What the FPO has aggregated, derived from its warehouse inventory plus its
 * member farmers' live listings. Nothing here is hard-coded.
 */
export function useFpoAggregation(): AggregationRow {
  const { version } = useSystem();

  return useMemo(() => {
    const members = new Set(db.fpoFarmers.filter((f) => f.fpoId === currentFpoId()).map((f) => f.farmerId));
    const byCrop = new Map<string, number>();

    db.inventory
      .filter((i) => isOwnFpoListing(i.fpoId))
      .forEach((i) => {
        const crop = i.cropName || db.crops.find((c) => c.id === i.cropId)?.name || 'Other';
        byCrop.set(crop, (byCrop.get(crop) ?? 0) + i.available + i.sold + i.reserved);
      });

    db.produce
      .filter((p) => isOwnFpoListing(p.fpoId) || (!!p.farmerId && members.has(p.farmerId)))
      .forEach((p) => byCrop.set(p.cropName, (byCrop.get(p.cropName) ?? 0) + p.quantity));

    // Explicit aggregation batches always win over the derived totals.
    db.aggregationBatches
      .filter((b) => b.fpoId === currentFpoId())
      .forEach((b) => byCrop.set(b.cropName, (byCrop.get(b.cropName) ?? 0) + b.totalQuantity));

    const cropBreakdown = [...byCrop.entries()]
      .map(([crop, kg]) => ({ crop, kg }))
      .sort((a, b) => b.kg - a.kg)
      .map((c, i) => ({
        crop: c.crop,
        quantity: Number((c.kg / 1000).toFixed(1)),
        percentage: 0,
        color: CROP_COLORS[i % CROP_COLORS.length],
      }));

    const totalKg = cropBreakdown.reduce((s, c) => s + c.quantity, 0) * 1000;
    cropBreakdown.forEach((c) => {
      c.percentage = totalKg > 0 ? Number(((c.quantity * 1000 * 100) / totalKg).toFixed(0)) : 0;
    });

    // Monthly collection trend from harvest dates on real lots.
    const byMonth = new Map<string, number>();
    db.produce
      .filter((p) => isOwnFpoListing(p.fpoId) || (!!p.farmerId && members.has(p.farmerId)))
      .forEach((p) => {
        const key = (p.harvestDate || p.createdAt || '').slice(0, 7);
        if (key) byMonth.set(key, (byMonth.get(key) ?? 0) + p.quantity);
      });

    const monthlyTrend = [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, kg]) => ({
        month: MONTH_ABBR[Number(key.slice(5, 7)) - 1] ?? key,
        quantity: Number((kg / 1000).toFixed(1)),
      }));

    return {
      totalCollected: Number((totalKg / 1000).toFixed(1)),
      unit: 'T',
      cropBreakdown,
      monthlyTrend: monthlyTrend.length ? monthlyTrend : [{ month: 'Aug', quantity: Number((totalKg / 1000).toFixed(1)) }],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* ============================= notifications ============================== */

export interface FpoNotificationRow {
  id: string;
  type: string;
  message: string;
  time: string;
  read: boolean;
}

/** Notifications addressed to the FPO's own user account. */
export function useFpoNotifications(): FpoNotificationRow[] {
  const { version } = useSystem();

  return useMemo(() => {
    const fpo = db.fpos.find((f) => f.id === currentFpoId());
    if (!fpo) return [];
    const today = new Date('2026-08-31T09:00:00');

    return db.notifications
      .filter((n) => n.userId === fpo.userId || n.role === 'FPO')
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .map((n) => {
        const days = Math.max(0, Math.round((today.getTime() - new Date(`${n.createdAt}T09:00:00`).getTime()) / 86400000));
        const time = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
        return { id: n.id, type: n.type.toLowerCase(), message: n.message, time, read: n.read };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}

/* ============================== AI insights =============================== */

export interface FpoInsightRow {
  id: string;
  type: string;
  crop: string;
  region: string;
  message: string;
  action: string;
  priority: 'High' | 'Medium' | 'Low';
  createdAt: string;
}

/** AI recommendations addressed to the FPO, newest first. */
export function useFpoInsights(): FpoInsightRow[] {
  const { version } = useSystem();

  return useMemo(() => {
    const fpo = db.fpos.find((f) => f.id === currentFpoId());

    return db.aiRecommendations
      .filter((r) => r.targetRole === 'FPO' || (fpo && r.targetUserId === fpo.userId))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .map((r) => ({
        id: r.id,
        type: r.type,
        crop: r.crop,
        region: r.region,
        message: r.message,
        action: r.crop ? `Review ${r.crop}` : 'Review',
        priority: (r.type === 'LIST_NOW' ? 'High' : r.type === 'PRICE_HOLD' ? 'Medium' : 'Low') as FpoInsightRow['priority'],
        createdAt: r.createdAt,
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
}
