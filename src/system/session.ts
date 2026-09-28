// ---------------------------------------------------------------------------
// Session / actor resolution.
//
// Every module (farmer, FPO, buyer, admin) needs to know WHO is looking at the
// screen so it can scope its queries. This used to be hardcoded in four
// different places (`'F102'`, `'U-F102'`, `DEMO_USERS.FARMER`, ...), which meant
// the farmer module could only ever show one farmer no matter who logged in —
// the single biggest reason the three modules felt disconnected.
//
// This file is the one place that answers "who am I?". It reads the signed-in
// user from localStorage and falls back to the demo account for the requested
// role when running unauthenticated (the normal case for the demo build).
// ---------------------------------------------------------------------------

import { db, DEMO_USERS } from './store';
import type { Role, User } from './types';

const USER_KEYS = ['kn_user', 'kisanexus_user'];

function safeStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** The signed-in user, or null when running unauthenticated. */
export function getSessionUser(): User | null {
  const store = safeStorage();
  if (!store) return null;
  for (const key of USER_KEYS) {
    const raw = store.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as User;
      if (parsed?.id) {
        // Prefer the live record so edits to the user are reflected.
        return db.users.find((u) => u.id === parsed.id) ?? parsed;
      }
    } catch {
      // Ignore malformed session payloads and try the next key.
    }
  }
  return null;
}

/** Signed-in user, falling back to the demo account for `role`. */
export function getCurrentUser(role?: Exclude<Role, 'ADMIN'>): User {
  const session = getSessionUser();
  if (session) return session;
  if (role) {
    const demo = DEMO_USERS[role];
    if (demo) return demo;
  }
  return (
    getSessionUser() ??
    DEMO_USERS.FARMER ??
    db.users[0] ??
    ({ id: '', name: 'Guest', email: '', phone: '', role: 'FARMER', status: 'ACTIVE', createdAt: '' } as User)
  );
}

export interface ActorIds {
  /** users.id of the acting account. */
  userId: string;
  role: Role;
  /** farmers.id when the actor is a farmer ('' otherwise). */
  farmerId: string;
  /** fpos.id when the actor belongs to an FPO ('' otherwise). */
  fpoId: string;
  /** users.id when the actor is a buyer ('' otherwise). */
  buyerId: string;
  name: string;
}

/**
 * Everything needed to scope a query for the current actor.
 *
 * A farmer sees only their own produce/orders; an FPO sees its own stock plus
 * its member farmers'; a buyer sees only their own purchases. Passing these ids
 * (rather than a hardcoded constant) is what makes the three modules read the
 * same records from different angles.
 */
export function getActorIds(role?: Exclude<Role, 'ADMIN'>): ActorIds {
  const user = getCurrentUser(role);
  const farmer = db.farmers.find((f) => f.userId === user.id);
  const fpo = db.fpos.find((f) => f.userId === user.id);

  // `fpoId` must be a *user* id, not the row's display id.
  //
  // Every FPO-scoped structure keys off users.id: ProduceListing.fpoId,
  // Order.sellerId for FPO sales, db.fpoFarmers rows written by backend-sync,
  // and the `fpoId` the FPO module matches on. But backend-sync stores the
  // FPO's *code* (e.g. "FPO-7wfpl9td") in `db.fpos.id` and keeps the real
  // user id in `userId`. Returning `fpo.id` therefore matched none of them, so
  // /fpo/settlements, /fpo/procurement and /fpo/aggregation all filtered their
  // (correctly loaded) data down to zero rows. Prefer the user id; fall back to
  // `id` so a purely offline fixture, where the two are the same, still works.
  const fpoId = fpo ? (fpo.userId || fpo.id) : '';

  return {
    userId: user.id,
    role: user.role,
    farmerId: farmer?.id ?? '',
    fpoId,
    buyerId: user.role === 'BUYER' ? user.id : '',
    name: user.name,
  };
}

/** The user id that should be notified about activity on a produce listing. */
export function sellerUserIdFor(listing: { sellerType?: 'FARMER' | 'FPO'; fpoId?: string; farmerId?: string }): string {
  if (listing.sellerType === 'FPO' && listing.fpoId) {
    return db.fpos.find((f) => f.id === listing.fpoId)?.userId ?? '';
  }
  const farmer = listing.farmerId ? db.farmers.find((f) => f.id === listing.farmerId) : undefined;
  if (farmer) {
    const u = db.users.find((x) => x.id === farmer.userId);
    if (u) return u.id;
  }
  // Legacy listings store the seller's user id directly.
  return listing.farmerId && db.users.some((u) => u.id === listing.farmerId) ? listing.farmerId : '';
}

/** Farmer profile id that owns a produce listing ('' for FPO-owned stock). */
export function farmerIdForListing(listing: { sellerType?: 'FARMER' | 'FPO'; farmerId?: string }): string {
  if (listing.sellerType === 'FPO') return '';
  return listing.farmerId ?? '';
}
