import { forwardRef } from 'react';
import { Package, RefreshCw } from 'lucide-react';
import type { Cell } from '@/lib/types';
import { ageBucket, cn, daysIn, TRANSFER } from '@/lib/utils';

export type FloorMode = 'status' | 'age';

interface Props {
  cell: Cell;
  selected: boolean;
  flash: boolean;
  mode: FloorMode;
  now: number;
  dim: boolean;
  hit: boolean;
  tabIndex: number;
  onSelect: () => void;
}

const BASE =
  'relative flex h-[68px] min-w-0 flex-col justify-between rounded-md border p-1.5 text-left ring-offset-background transition-[transform,opacity,border-color,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 sm:h-[84px] sm:p-2 xl:h-24 xl:p-2.5';

/** One slot. Status is carried by colour, an icon, a hatch pattern and text, never colour alone. */
export const FloorCell = forwardRef<HTMLButtonElement, Props>(function FloorCell(
  { cell, selected, flash, mode, now, dim, hit, tabIndex, onSelect }, ref,
) {
  const p = cell.pallet;
  const label = `${cell.code}: ${cell.code === TRANSFER ? 'Transfer point' : p ? 'Occupied' : 'Free'}` +
    (p ? `, pallet ${p.pallet_number}, ${p.product_name}, in stock ${daysIn(p.loaded_at, now)} days` : '');

  if (cell.kind === 'transfer') {
    return (
      <button ref={ref} type="button" role="gridcell" tabIndex={tabIndex} aria-selected={selected} aria-label={label} onClick={onSelect}
        data-testid={`cell-${cell.code}`} data-status="transfer"
        className={cn(BASE, 'hazard border-transparent p-[3px] sm:p-[3px] xl:p-[3px]', selected && 'ring-2 ring-signal ring-offset-2', dim && 'opacity-30')}>
        <span className="flex h-full w-full flex-col justify-between rounded-[4px] bg-card p-1 sm:p-1.5">
          <span className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold sm:text-sm">A1</span>
            <RefreshCw className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
          </span>
          <span className="truncate font-display text-[11px] font-semibold uppercase tracking-wider sm:text-sm">Transfer</span>
        </span>
      </button>
    );
  }

  const bucket = p && mode === 'age' ? ageBucket(p.loaded_at, now) : null;
  const tone = p
    ? bucket ? bucket.cell : 'hatch border-occ/30 bg-occ-soft text-occ-fg hover:border-occ/70'
    : mode === 'age' ? 'border-border bg-card/70 text-muted-foreground' : 'border-free/25 bg-free-soft/60 text-free-fg hover:border-free/60';

  return (
    <button ref={ref} type="button" role="gridcell" tabIndex={tabIndex} aria-selected={selected} aria-label={label} onClick={onSelect}
      data-testid={`cell-${cell.code}`} data-status={cell.status}
      className={cn(BASE, tone, selected && 'ring-2 ring-signal ring-offset-2', hit && !selected && 'ring-2 ring-foreground/70 ring-offset-1',
        dim && 'opacity-25 saturate-50', flash && 'animate-flash')}>
      <span className="flex items-center justify-between gap-1">
        <span className="font-mono text-xs font-semibold sm:text-sm">{cell.code}</span>
        {p ? <Package className="h-3 w-3 shrink-0 opacity-80 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          : <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60 sm:h-2 sm:w-2" aria-hidden="true" />}
      </span>
      <span className="min-w-0">
        <span className={cn('block truncate text-[10px] font-medium leading-tight tracking-tight sm:text-[11px] xl:text-xs', p && 'font-mono')}>
          {p ? p.pallet_number : 'Free'}
        </span>
        {p && mode === 'age' && <span className="hidden truncate text-[10px] opacity-80 xl:block">{daysIn(p.loaded_at, now)}d in stock</span>}
      </span>
    </button>
  );
});
