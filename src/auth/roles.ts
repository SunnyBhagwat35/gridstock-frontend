import type { Role, User } from '@/lib/types';

// Mirrors the API's permission table; the API is still the real guard.
export const PERMS = {
  view: ['admin', 'auditor', 'technician'],
  stock: ['admin', 'technician'],
  dashboard: ['admin', 'auditor'],
  users: ['admin'],
} as const satisfies Record<string, readonly Role[]>;
export type Perm = keyof typeof PERMS;

export const can = (user: User | null, perm: Perm) => !!user && user.is_active && (PERMS[perm] as readonly Role[]).includes(user.role);

/** Where each role lands after sign-in: auditors on the dashboard, everyone else on the map. */
export const homeFor = (role: Role) => (role === 'auditor' ? '/dashboard' : '/map');
