import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const COLS = ['A', 'B', 'C', 'D', 'E'] as const;
export const ROWS = [1, 2, 3, 4, 5] as const;
export const TRANSFER = 'A1';
export const CAPACITY = 24;
export const POLL_MS = 3000; // brief: other sessions' changes visible within 5 s
export const DAY = 86_400_000;

export const ROLE_LABEL = { admin: 'Admin', auditor: 'Auditor', technician: 'Technician' } as const;
export const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
export const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl';

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function fmtAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/** Whole days a pallet has been in stock (never negative, even with clock skew). */
export const daysIn = (iso: string, now = Date.now()) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY));

export const AGE_BUCKETS = [
  { key: 'under_1_day', label: 'Under 1 day', max: 1, cell: 'border-warn/25 bg-warn-soft text-warn-fg', swatch: 'bg-warn-soft border-warn/30' },
  { key: '1_3_days', label: '1–3 days', max: 3, cell: 'border-warn/40 bg-warn/25 text-warn-fg', swatch: 'bg-warn/25 border-warn/40' },
  { key: '3_7_days', label: '3–7 days', max: 7, cell: 'border-warn/60 bg-warn/50 text-foreground', swatch: 'bg-warn/50 border-warn/60' },
  { key: '7_plus_days', label: '7+ days', max: Infinity, cell: 'border-warn bg-warn text-white', swatch: 'bg-warn border-warn' },
] as const;
export const ageBucket = (iso: string, now = Date.now()) => {
  const d = Math.max(0, (now - new Date(iso).getTime()) / DAY);
  return AGE_BUCKETS.find((b) => d < b.max) ?? AGE_BUCKETS[3];
};

export const isTyping = (el: EventTarget | null) => {
  const e = el as HTMLElement | null;
  return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable);
};
