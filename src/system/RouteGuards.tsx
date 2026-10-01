// ---------------------------------------------------------------------------
// Route guards — Phase 31 (RBAC on the client).
//
// Before this file the router had NO access control: any signed-in user could
// open any role's dashboard and the page would happily resolve the *session*
// user and render that person's data under the wrong chrome. A buyer loading
// /farmer/dashboard saw a farmer console headed "Namaste, <buyer name>".
//
// Two responsibilities, deliberately separated:
//
//   AuthenticatedRoute — is anyone signed in at all?
//   RoleRoute          — is the signed-in user allowed into this section?
//
// The role used for the decision comes from the session the SERVER issued at
// login (`POST /api/auth/login` → `user.role`), never from a query param, form
// field, or anything else the browser can forge by hand. A user cannot promote
// themselves by editing localStorage: every API call re-derives the role from
// the token server-side (server/src/middleware/auth.ts), so a tampered client
// only ever reaches pages whose data requests will be rejected anyway.
//
// ADMIN is treated as the oversight role and may read every section (it is the
// government-officer monitoring console); every other role is confined to its
// own prefix.
// ---------------------------------------------------------------------------

import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, Loader2, ArrowLeft } from 'lucide-react';
import { useAuth } from './AuthContext';

export type GuardRole = 'FARMER' | 'FPO' | 'BUYER' | 'ADMIN';

/** Landing section for each role, used when a guard has to bounce someone. */
const HOME_FOR: Record<GuardRole, string> = {
  FARMER: '/farmer/dashboard',
  FPO: '/fpo/dashboard',
  BUYER: '/buyer/dashboard',
  ADMIN: '/admin/dashboard',
};

export const homeForRole = (role?: string | null): string =>
  HOME_FOR[(role ?? '').toUpperCase() as GuardRole] ?? '/login';

/**
 * The role the app should trust for routing.
 *
 * Prefers AuthContext (populated from the login response and hydrated from
 * localStorage), then falls back to the persisted session blob. Both are
 * written from the server's `user` payload.
 */
export function useSessionRole(): { role: GuardRole | null; ready: boolean; user: { id: string; name: string; email: string } | null } {
  const { user, loading } = useAuth();

  const persisted = React.useMemo(() => {
    try {
      const raw = localStorage.getItem('kisanexus_user');
      return raw ? (JSON.parse(raw) as { id?: string; name?: string; email?: string; role?: string }) : null;
    } catch {
      return null;
    }
  }, [user]);

  const source = user ?? persisted;
  const raw = (source?.role ?? '').toString().toUpperCase();
  const role = (['FARMER', 'FPO', 'BUYER', 'ADMIN'] as const).includes(raw as GuardRole)
    ? (raw as GuardRole)
    : null;

  return {
    role,
    ready: !loading,
    user: source ? { id: source.id ?? '', name: source.name ?? '', email: source.email ?? '' } : null,
  };
}

const Centered: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen flex items-center justify-center px-5 py-16 bg-background">
    <div className="w-full max-w-lg">{children}</div>
  </div>
);

const SessionLoading: React.FC = () => (
  <Centered>
    <div className="flex flex-col items-center gap-3 text-foreground-secondary" data-testid="session-loading">
      <Loader2 className="w-6 h-6 animate-spin text-brand-deep" />
      <span className="text-sm">Checking your session…</span>
    </div>
  </Centered>
);

/**
 * 403 page. Shown instead of silently redirecting, so an unauthorised attempt is
 * visible and diagnosable rather than looking like a broken link.
 */
export const ForbiddenPage: React.FC<{ required: GuardRole; actual: GuardRole | null }> = ({ required, actual }) => {
  const { logout } = useAuth();
  return (
    <Centered>
      <div
        className="rounded-3xl border border-red-200 bg-white p-8 shadow-card text-center"
        data-testid="rbac-forbidden"
      >
        <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 grid place-items-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-2xl text-foreground mt-5">403 — Not your section</h1>
        <p className="text-sm text-foreground-secondary mt-2">
          This area is restricted to <strong className="text-foreground">{required}</strong> accounts.
          {actual ? <> You are signed in as <strong className="text-foreground">{actual}</strong>.</> : null}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-6">
          <Link
            to={homeForRole(actual)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-brand-deep text-white text-sm font-semibold hover:bg-[#1c2e24] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Go to my dashboard
          </Link>
          <button
            onClick={logout}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white border border-border text-foreground text-sm font-semibold hover:bg-background-secondary transition-colors"
          >
            Switch account
          </button>
        </div>

        <p className="text-[11px] text-foreground-muted mt-5">
          Role is issued by the server at login and re-checked on every API call, so this
          restriction is enforced in both the UI and the backend.
        </p>
      </div>
    </Centered>
  );
};

/**
 * Requires a signed-in user. Unauthenticated visitors are sent to /login with
 * the attempted path preserved so they land where they meant to go.
 */
export const AuthenticatedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role, ready } = useSessionRole();
  const location = useLocation();

  if (!ready) return <SessionLoading />;
  if (!role) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
};

/**
 * Requires a signed-in user whose role matches `allow`.
 *
 * ADMIN is the oversight role and passes every check.
 */
export const RoleRoute: React.FC<{ allow: GuardRole; children: React.ReactNode }> = ({ allow, children }) => {
  const { role, ready } = useSessionRole();
  const location = useLocation();

  if (!ready) return <SessionLoading />;
  if (!role) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role === 'ADMIN' || role === allow) return <>{children}</>;
  return <ForbiddenPage required={allow} actual={role} />;
};

export default RoleRoute;
