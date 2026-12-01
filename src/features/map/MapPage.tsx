import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AlertCircle, ArrowDownToLine, Clock, Eye, LayoutGrid, ScanLine, X } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { can } from '@/auth/roles';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input, Kbd, Segmented } from '@/components/ui/form';
import { PageHeader } from '@/components/layout/PageHeader';
import { useMedia, useNow } from '@/hooks/useMedia';
import { useFloor, useShuttle } from '@/lib/queries';
import type { Cell } from '@/lib/types';
import { AGE_BUCKETS, CAPACITY, cn, COLS, isTyping, ROWS, TRANSFER } from '@/lib/utils';
import { DetailsPanel } from './DetailsPanel';
import { FloorCell, type FloorMode } from './FloorCell';
import { ShuttleTrip } from './ShuttleTrip';
import { useStock } from './StockContext';

const matches = (c: Cell, q: string) =>
  c.code.toLowerCase() === q ||
  (!!c.pallet && [c.pallet.pallet_number, c.pallet.barcode, c.pallet.product_name].some((x) => x.toLowerCase().includes(q)));

export function MapPage() {
  const { user } = useAuth();
  const canStock = can(user, 'stock');
  const { data: floor, isError, error } = useFloor();
  const { data: shuttle } = useShuttle();
  const { selected, setSelected, openLoad, unloadAt, busy, trip } = useStock();
  const now = useNow(30_000);
  const wide = useMedia('(min-width: 768px)'); // phones get details in a bottom sheet
  const [find, setFind] = useState('');
  const [mode, setMode] = useState<FloorMode>('status');
  const [asking, setAsking] = useState(false);
  const [flash, setFlash] = useState<Record<string, boolean>>({});
  const gridRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const byCode = useMemo(() => Object.fromEntries((floor?.locations ?? []).map((c) => [c.code, c])), [floor]);
  const occupied = floor?.summary.occupied ?? 0;
  const q = find.trim().toLowerCase();
  const hits = useMemo(() => (q ? (floor?.locations ?? []).filter((c) => matches(c, q)).map((c) => c.code) : null), [q, floor]);
  const sel = selected ? byCode[selected] ?? null : null;

  useEffect(() => setAsking(false), [selected]);

  // Briefly ring slots whose occupant changed since the last poll (another session's work).
  const prev = useRef<Record<string, number | null> | null>(null);
  useEffect(() => {
    if (!floor) return;
    const ids = Object.fromEntries(floor.locations.map((c) => [c.code, c.pallet?.id ?? null]));
    const before = prev.current;
    prev.current = ids;
    if (!before) return;
    const changed = Object.fromEntries(Object.keys(ids).filter((k) => ids[k] !== before[k]).map((k) => [k, true]));
    if (Object.keys(changed).length) {
      setFlash(changed);
      const t = setTimeout(() => setFlash({}), 2200);
      return () => clearTimeout(t);
    }
  }, [floor]);

  // U: unload the selected pallet (asks first). Esc: clear.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (isTyping(e.target) || document.querySelector('[role=dialog],[role=alertdialog]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === 'u' && canStock && sel?.pallet) { e.preventDefault(); setAsking(true); }
      if (e.key === 'Escape') { setAsking(false); setSelected(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canStock, sel, setSelected]);

  // ARIA grid pattern: arrows move and select; Home/End along the row; Ctrl+Home/End to the corners.
  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cur = selected || TRANSFER;
    let c = COLS.indexOf(cur[0] as (typeof COLS)[number]);
    let r = Number(cur.slice(1)) - 1;
    switch (e.key) {
      case 'ArrowRight': c = Math.min(4, c + 1); break;
      case 'ArrowLeft': c = Math.max(0, c - 1); break;
      case 'ArrowDown': r = Math.min(4, r + 1); break;
      case 'ArrowUp': r = Math.max(0, r - 1); break;
      case 'Home': c = 0; if (e.ctrlKey) r = 0; break;
      case 'End': c = 4; if (e.ctrlKey) r = 4; break;
      default: return;
    }
    e.preventDefault();
    const code = `${COLS[c]}${r + 1}`;
    setSelected(code);
    cellRefs.current[code]?.focus();
  };

  const onFindKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { setFind(''); e.currentTarget.blur(); }
    // A barcode scanner types the code and presses Enter: jump straight to the slot.
    if (e.key === 'Enter' && hits?.length) { setSelected(hits[0]); setFind(''); }
  };

  const details = (
    <DetailsPanel
      cell={sel} canStock={canStock} bare={!wide} now={now} asking={asking} busy={busy}
      onAsk={() => setAsking(true)} onCancelAsk={() => setAsking(false)}
      onUnload={async (code, pallet) => { await unloadAt(code, pallet); setAsking(false); }}
      onLoadHere={(code) => openLoad(code)} onClear={() => setSelected(null)}
    />
  );
  const tabCode = selected || TRANSFER;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Warehouse 01" title="Floor map">
        {canStock ? (
          <Button onClick={() => openLoad(sel?.status === 'free' ? sel.code : '')}>
            <ArrowDownToLine />Load pallet
            <Kbd className="ml-1 hidden border-primary-foreground/20 bg-primary-foreground/10 text-primary-foreground/80 sm:inline-flex">L</Kbd>
          </Button>
        ) : (
          <Badge variant="outline" className="h-10 gap-1.5 px-3 text-sm"><Eye className="h-3.5 w-3.5" />Read-only</Badge>
        )}
      </PageHeader>

      {isError && (
        <div role="alert" className="flex items-center gap-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn-fg">
          <AlertCircle className="h-4 w-4" />
          {(error as Error)?.message || 'Could not load the floor.'} Retrying…
        </div>
      )}

      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_272px] lg:grid-cols-[minmax(0,1fr)_288px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b px-5 py-4">
            <CapacityMeter occupied={occupied} loading={!floor} />
            <Segmented label="Colour the floor by" value={mode} onChange={setMode}
              options={[{ value: 'status', label: 'Status', icon: <LayoutGrid /> }, { value: 'age', label: 'Stock age', icon: <Clock /> }]} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/40 px-5 py-3">
            <div className="relative w-full sm:max-w-xs">
              <ScanLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="floor-find" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={onFindKey} className="h-9 pl-9 pr-10"
                placeholder="Find or scan pallet, barcode, product" aria-label="Find on floor" aria-describedby="floor-find-hint" autoComplete="off" />
              {find ? (
                <button type="button" onClick={() => setFind('')} aria-label="Clear search" className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-accent">
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : <Kbd className="absolute right-2 top-1/2 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>}
            </div>
            <div id="floor-find-hint" className="text-xs text-muted-foreground" aria-live="polite">
              {hits ? (hits.length ? <span><span className="font-medium text-foreground">{hits.length}</span> {hits.length === 1 ? 'match' : 'matches'} · Enter to select</span> : 'No pallet matches') : <Legend mode={mode} />}
            </div>
          </div>

          <div className="floor p-4 sm:p-6">
            {!floor ? (
              <div className="grid grid-cols-5 gap-2" aria-busy="true" aria-label="Loading floor">
                {Array.from({ length: 25 }, (_, i) => <div key={i} className="h-[68px] animate-pulse rounded-md bg-muted sm:h-[84px] xl:h-24" />)}
              </div>
            ) : (
              <div ref={gridRef} role="grid" aria-label="Warehouse floor, 5 by 5" onKeyDown={onGridKey} data-testid="floor-grid"
                className="relative grid grid-cols-[16px_repeat(5,minmax(0,1fr))] gap-1.5 sm:grid-cols-[22px_repeat(5,minmax(0,1fr))] sm:gap-2.5">
                <div role="row" className="contents">
                  <div />
                  {COLS.map((c) => <div key={c} role="columnheader" className="pb-1 text-center font-display text-sm font-semibold tracking-wide text-muted-foreground">{c}</div>)}
                </div>
                {ROWS.map((r) => (
                  <div role="row" key={r} className="contents">
                    <div role="rowheader" className="flex items-center justify-center font-display text-sm font-semibold text-muted-foreground">{r}</div>
                    {COLS.map((c) => {
                      const code = `${c}${r}`;
                      const cell = byCode[code];
                      if (!cell) return <div key={code} />;
                      return (
                        <FloorCell key={code} ref={(el) => { cellRefs.current[code] = el; }} cell={cell} now={now} mode={mode}
                          selected={selected === code} flash={!!flash[code]} tabIndex={code === tabCode ? 0 : -1}
                          dim={!!hits && !hits.includes(code)} hit={!!hits && hits.includes(code)}
                          onSelect={() => setSelected(selected === code ? null : code)} />
                      );
                    })}
                  </div>
                ))}
                <ShuttleTrip trip={trip} gridRef={gridRef} cellRefs={cellRefs} />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 text-xs text-muted-foreground">
            <span className="hidden items-center gap-1.5 sm:flex">
              <Kbd>←</Kbd><Kbd>↑</Kbd><Kbd>↓</Kbd><Kbd>→</Kbd> move between slots
              {canStock && <span className="flex items-center gap-1.5"> · <Kbd>U</Kbd> unload selected</span>}
            </span>
            <span className="sm:hidden">Tap a slot to see its pallet.</span>
            {shuttle && <span className="font-mono">Shuttle {shuttle.code} · resting at {shuttle.position ?? '—'}</span>}
          </div>
        </Card>

        {wide && <div className="md:sticky md:top-20">{details}</div>}
      </div>

      {!wide && (
        <Dialog open={!!sel} onOpenChange={(o) => !o && setSelected(null)}>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle className="sr-only">Slot {sel?.code}</DialogTitle>
            {details}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/** One segment per storage slot, so the bar reads in the floor's own unit. */
function CapacityMeter({ occupied, loading }: { occupied: number; loading: boolean }) {
  return (
    <div className="min-w-0 space-y-2.5" data-testid="capacity">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="tabular font-display text-4xl font-semibold leading-none">
          <span data-testid="occupied-count">{loading ? '–' : occupied}</span>
          <span className="text-xl font-medium text-muted-foreground">/{CAPACITY}</span>
        </span>
        <span className="text-sm text-muted-foreground">
          slots occupied · <span className="tabular font-medium text-foreground">{loading ? '–' : CAPACITY - occupied}</span> free · {Math.round((occupied / CAPACITY) * 100)}% used
        </span>
      </p>
      <div className="flex gap-[3px]" aria-hidden="true">
        {Array.from({ length: CAPACITY }, (_, i) => (
          <span key={i} className={cn('h-2 w-2 rounded-[2px] transition-colors sm:w-2.5', i < occupied ? 'bg-occ' : 'bg-free/30')} />
        ))}
      </div>
    </div>
  );
}

function Legend({ mode }: { mode: FloorMode }) {
  const item = (cls: string, label: string) => (
    <span key={label} className="flex items-center gap-1.5"><span className={cn('h-3 w-3 rounded-[3px] border', cls)} />{label}</span>
  );
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {mode === 'age'
        ? AGE_BUCKETS.map((b) => item(b.swatch, b.label))
        : [item('border-free/40 bg-free-soft', 'Free'), item('hatch border-occ/40 bg-occ-soft', 'Occupied'), item('hazard border-transparent', 'Transfer A1')]}
    </span>
  );
}
