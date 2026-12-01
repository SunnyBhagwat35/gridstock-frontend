import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { POLL_MS } from './utils';

// Polling keeps every session within POLL_MS of the database. React Query pauses it while
// the tab is hidden and refetches on focus, so an inactive tab costs nothing.
export const useFloor = () => useQuery({ queryKey: ['floor'], queryFn: api.floor, refetchInterval: POLL_MS });
export const useMovements = (limit = 20) =>
  useQuery({ queryKey: ['movements', limit], queryFn: () => api.movements(limit), refetchInterval: POLL_MS * 2 });
export const useShuttle = () => useQuery({ queryKey: ['shuttle'], queryFn: api.shuttle, refetchInterval: POLL_MS * 2 });
export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard, refetchInterval: POLL_MS * 2 });
export const useUsers = (enabled = true) => useQuery({ queryKey: ['users'], queryFn: api.users, enabled });

/** Everything a stock change can affect. */
export const STOCK_KEYS = [['floor'], ['movements'], ['dashboard'], ['shuttle']] as const;
