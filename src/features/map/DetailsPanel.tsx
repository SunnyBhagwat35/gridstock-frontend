import type { ReactNode } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Loader2, MapPin, Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Kbd } from '@/components/ui/form';
import type { Cell } from '@/lib/types';
import { cn, daysIn, fmtDateTime } from '@/lib/utils';

interface Props {
  cell: Cell | null;
  canStock: boolean;
  bare: boolean; // inside the phone bottom sheet, which brings its own frame and close button
  now: number;
  asking: boolean;
  busy: boolean;
  onAsk: () => void;
  onCancelAsk: () => void;
  onUnload: (code: string, pallet: string) => void;
  onLoadHere: (code: string) => void;
  onClear: () => void;
}

export function DetailsPanel({ cell, canStock, bare, now, asking, busy, onAsk, onCancelAsk, onUnload, onLoadHere, onClear }: Props) {
  const frame = (children: ReactNode) =>
    bare ? <div className="pt-2" data-testid="slot-details">{children}</div> : <Card className="p-5" data-testid="slot-details">{children}</Card>;

  if (!cell) {
    return (
      <Card className="flex flex-col items-center justify-center gap-4 border-dashed bg-transparent px-6 py-12 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full border bg-card"><MapPin className="h-4 w-4" /></span>
        <div className="space-y-1">
          <p className="font-medium">No slot selected</p>
          <p className="text-sm text-muted-foreground">Click a slot, use the arrow keys, or scan a barcode into the find box.</p>
        </div>
      </Card>
    );
  }
  const head = (badge: ReactNode) => (
    <div className={cn('flex items-center justify-between gap-3', bare && 'pr-10')}>
      <h2 className="font-display text-4xl font-semibold leading-none tracking-tight">{cell.code}</h2>
      {badge}
    </div>
  );

  if (cell.kind === 'transfer') {
    return frame(
      <div className="space-y-4">
        {head(<span className="hazard inline-flex h-6 items-center rounded-full px-0.5"><span className="rounded-full bg-card px-2.5 text-xs font-medium">Transfer point</span></span>)}
        <p className="text-sm text-muted-foreground">Pallets are built here and the shuttle carries them into storage. Unloaded pallets come back here and leave stock at once, so A1 never holds stock.</p>
        <Button variant="ghost" size="sm" onClick={onClear}>Clear selection</Button>
      </div>,
    );
  }

  const p = cell.pallet;
  if (!p) {
    return frame(
      <div className="space-y-4">
        {head(<Badge variant="free"><span className="h-1.5 w-1.5 rounded-full bg-free" />Free</Badge>)}
        <p className="text-sm text-muted-foreground">Empty storage slot. Holds one pallet.</p>
        <div className="flex flex-wrap gap-2">
          {canStock && <Button className="max-sm:flex-1" onClick={() => onLoadHere(cell.code)}><ArrowDownToLine />Load into {cell.code}</Button>}
          <Button variant="ghost" onClick={onClear}>Clear</Button>
        </div>
      </div>,
    );
  }

  const days = daysIn(p.loaded_at, now);
  const rows: [string, ReactNode][] = [
    ['Barcode', <span className="font-mono">{p.barcode}</span>],
    ['Quantity', <span className="tabular">{p.quantity.toLocaleString()} units</span>],
    ['In stock', <span className="tabular">{days === 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'}`}</span>],
    ['Loaded', fmtDateTime(p.loaded_at)],
    ['Loaded by', p.loaded_by ?? '—'],
  ];
  return frame(
    <div className="space-y-4">
      {head(<Badge variant="occ"><Package className="h-3 w-3" />Occupied</Badge>)}
      <div>
        <p className="font-mono text-sm font-semibold" data-testid="details-pallet">{p.pallet_number}</p>
        <p className="text-[15px] font-medium leading-snug">{p.product_name}</p>
      </div>
      <dl className="divide-y rounded-md border">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 px-3 py-2 text-sm">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="min-w-0 truncate text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {!canStock ? (
        <p className="text-sm text-muted-foreground">Only technicians and admins can unload.</p>
      ) : asking ? (
        <div className="space-y-3 rounded-md border border-occ/40 bg-occ-soft p-3 animate-in fade-in-0 zoom-in-95">
          <p className="text-sm text-occ-fg">
            The shuttle returns <span className="font-mono font-semibold">{p.pallet_number}</span> to A1 and it leaves stock. You can put it back from the notice that follows.
          </p>
          <div className="flex gap-2">
            <Button variant="destructive" size="sm" className="flex-1" disabled={busy} onClick={() => onUnload(cell.code, p.pallet_number)}>
              {busy ? <Loader2 className="animate-spin" /> : <ArrowUpFromLine />}Unload {p.pallet_number}
            </Button>
            <Button variant="outline" size="sm" onClick={onCancelAsk}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="flex-1 border-occ/40 text-occ-fg hover:bg-occ-soft hover:text-occ-fg" onClick={onAsk}>
            <ArrowUpFromLine />Unload to A1<Kbd className="ml-1 hidden sm:inline-flex">U</Kbd>
          </Button>
          <Button variant="ghost" onClick={onClear}>Clear</Button>
        </div>
      )}
    </div>,
  );
}
