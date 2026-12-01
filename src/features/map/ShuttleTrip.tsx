import { useEffect, useState, type RefObject } from 'react';
import { Truck } from 'lucide-react';
import { TRANSFER } from '@/lib/utils';
import type { Trip } from './StockContext';

interface Pos { x: number; y: number; o: number; t: string }

/** The shuttle runs along the aisle (across, then down) between A1 and the slot. Skipped under reduced motion. */
export function ShuttleTrip({ trip, gridRef, cellRefs }: {
  trip: Trip | null; gridRef: RefObject<HTMLDivElement>; cellRefs: RefObject<Record<string, HTMLButtonElement | null>>;
}) {
  const [st, setSt] = useState<Pos | null>(null);
  useEffect(() => {
    if (!trip || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = gridRef.current?.getBoundingClientRect();
    const a = cellRefs.current?.[TRANSFER]?.getBoundingClientRect();
    const b = cellRefs.current?.[trip.to]?.getBoundingClientRect();
    if (!g || !a || !b) return;
    const pt = (r: DOMRect) => ({ x: r.left - g.left + r.width / 2, y: r.top - g.top + r.height / 2 });
    const [from, to] = trip.kind === 'load' ? [pt(a), pt(b)] : [pt(b), pt(a)];
    const ease = 'transform 380ms cubic-bezier(.65,0,.35,1)';
    const timers = [
      setTimeout(() => setSt({ x: to.x, y: from.y, o: 1, t: ease }), 30),
      setTimeout(() => setSt({ ...to, o: 1, t: ease }), 430),
      setTimeout(() => setSt((s) => s && { ...s, o: 0, t: 'opacity 250ms' }), 950),
      setTimeout(() => setSt(null), 1250),
    ];
    setSt({ ...from, o: 1, t: 'none' });
    return () => timers.forEach(clearTimeout);
  }, [trip?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!st) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-10" style={{ transform: `translate(${st.x}px, ${st.y}px)`, transition: st.t, opacity: st.o }}>
      <div className="flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md bg-signal text-signal-foreground shadow-lg ring-2 ring-card">
        <Truck className="h-4 w-4" />
      </div>
    </div>
  );
}
