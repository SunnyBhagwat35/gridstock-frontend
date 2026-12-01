import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/auth/AuthContext';
import { can } from '@/auth/roles';
import { api, ApiError } from '@/lib/api';
import { STOCK_KEYS } from '@/lib/queries';
import type { LoadInput, Pallet } from '@/lib/types';

export interface Trip { to: string; kind: 'load' | 'unload'; key: number }

interface StockState {
  selected: string | null;
  setSelected: (code: string | null) => void;
  goToLocation: (code: string) => void;
  loadOpen: boolean;
  loadTarget: string;
  openLoad: (target?: string) => void;
  closeLoad: () => void;
  /** Throws ApiError so the dialog can show field errors. */
  loadPallet: (input: LoadInput) => Promise<Pallet>;
  unloadAt: (code: string, expectedPallet?: string) => Promise<void>;
  busy: boolean;
  trip: Trip | null;
}
const StockCtx = createContext<StockState | null>(null);

export function StockProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selected, setSelected] = useState<string | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [loadTarget, setLoadTarget] = useState('');
  const [trip, setTrip] = useState<Trip | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => Promise.all(STOCK_KEYS.map((k) => qc.invalidateQueries({ queryKey: [...k] }))), [qc]);
  const fail = (err: unknown) => {
    const msg = err instanceof ApiError ? err.message : 'Something went wrong. Try again.';
    toast.error('That did not go through', { description: msg });
    refresh(); // the floor probably changed under us: show the truth
  };

  const goToLocation = useCallback((code: string) => { setSelected(code); navigate('/map'); }, [navigate]);
  const openLoad = useCallback((target = '') => {
    if (!can(user, 'stock')) return;
    setLoadTarget(target);
    setLoadOpen(true);
  }, [user]);

  // Undo a load = unload the same pallet, only if it is still where we put it.
  const undoLoad = useCallback(async (p: Pallet) => {
    try {
      await api.unload(p.location, p.pallet_number);
      setTrip({ to: p.location, kind: 'unload', key: Date.now() });
      toast('Load undone', { description: `${p.pallet_number} went back to A1 and left stock.` });
    } catch (err) { fail(err); }
    refresh();
  }, [refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const putBack = useCallback(async (p: Pallet) => {
    try {
      await api.load({ pallet_number: p.pallet_number, barcode: p.barcode, product_name: p.product_name, quantity: p.quantity, location: p.location });
      setSelected(p.location);
      setTrip({ to: p.location, kind: 'load', key: Date.now() });
      toast(`${p.pallet_number} is back in ${p.location}`);
    } catch (err) { fail(err); }
    refresh();
  }, [refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadPallet = useCallback(async (input: LoadInput) => {
    setBusy(true);
    try {
      const p = await api.load(input);
      await refresh();
      setSelected(p.location);
      navigate('/map');
      setTrip({ to: p.location, kind: 'load', key: Date.now() });
      toast.success(`Loaded ${p.pallet_number} into ${p.location}`, {
        description: `${p.quantity.toLocaleString()} × ${p.product_name}`,
        action: { label: 'Undo', onClick: () => undoLoad(p) },
        duration: 6500,
      });
      return p;
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) refresh();
      throw err;
    } finally {
      setBusy(false);
    }
  }, [navigate, refresh, undoLoad]);

  const unloadAt = useCallback(async (code: string, expectedPallet?: string) => {
    setBusy(true);
    try {
      const p = await api.unload(code, expectedPallet);
      await refresh();
      setTrip({ to: code, kind: 'unload', key: Date.now() });
      toast.success(`Unloaded ${p.pallet_number} from ${code}`, {
        description: 'Returned to A1 and removed from stock.',
        action: { label: 'Put back', onClick: () => putBack(p) },
        duration: 6500,
      });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }, [refresh, putBack]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo<StockState>(() => ({
    selected, setSelected, goToLocation, loadOpen, loadTarget, openLoad, closeLoad: () => setLoadOpen(false),
    loadPallet, unloadAt, busy, trip,
  }), [selected, goToLocation, loadOpen, loadTarget, openLoad, loadPallet, unloadAt, busy, trip]);
  return <StockCtx.Provider value={value}>{children}</StockCtx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStock() {
  const ctx = useContext(StockCtx);
  if (!ctx) throw new Error('useStock must be used inside StockProvider');
  return ctx;
}
