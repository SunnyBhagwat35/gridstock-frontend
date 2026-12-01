import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpDown, Search } from 'lucide-react';
import { Card, CardHead } from '@/components/ui/card';
import { Input } from '@/components/ui/form';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { PageHeader } from '@/components/layout/PageHeader';
import { useStock } from '@/features/map/StockContext';
import { useNow } from '@/hooks/useMedia';
import { useDashboard, useFloor, useMovements } from '@/lib/queries';
import type { Pallet } from '@/lib/types';
import { AGE_BUCKETS, CAPACITY, cn, daysIn, fmtAgo, fmtDateTime } from '@/lib/utils';
import { OccupancyChart, Sparkline } from './charts';

type SortKey = 'location' | 'qty' | 'age';
const SORTERS: Record<SortKey, (a: Pallet, b: Pallet) => number> = {
  location: (a, b) => Number(a.location.slice(1)) - Number(b.location.slice(1)) || a.location.localeCompare(b.location),
  qty: (a, b) => a.quantity - b.quantity,
  age: (a, b) => new Date(b.loaded_at).getTime() - new Date(a.loaded_at).getTime(),
};

export function DashboardPage() {
  const { data: dash } = useDashboard();
  const { data: floor } = useFloor();
  const { data: movements } = useMovements(8);
  const { goToLocation } = useStock();
  const now = useNow(30_000);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'location', dir: 1 });

  const pallets = useMemo(() => (floor?.locations ?? []).flatMap((c) => (c.pallet ? [c.pallet] : [])), [floor]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return pallets
      .filter((p) => !t || [p.pallet_number, p.barcode, p.product_name, p.location].some((x) => x.toLowerCase().includes(t)))
      .sort((a, b) => SORTERS[sort.key](a, b) * sort.dir);
  }, [pallets, q, sort]);

  if (!dash) return <div className="space-y-5"><PageHeader eyebrow="Warehouse 01" title="Dashboard" /><div className="h-64 animate-pulse rounded-lg bg-muted" /></div>;

  const series = dash.history;
  const delta = dash.occupied - (series.at(-2)?.occupied ?? dash.occupied);
  const sortBtn = (key: SortKey, label: string, right = false) => (
    <button type="button" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }))}
      className={cn('inline-flex items-center gap-1 uppercase hover:text-foreground', right && 'flex-row-reverse', sort.key === key && 'text-foreground')}>
      {label}<ArrowUpDown className={cn('h-3 w-3', sort.key === key ? 'opacity-100' : 'opacity-40')} />
    </button>
  );

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Warehouse 01" title="Dashboard" />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Occupied slots" value={dash.occupied} unit={`/${CAPACITY}`} tone="occ" testid="stat-occupied"
          foot={<span className={cn('font-medium', delta > 0 ? 'text-occ-fg' : delta < 0 ? 'text-free-fg' : 'text-muted-foreground')}>{delta > 0 ? '+' : ''}{delta} vs yesterday</span>}
          spark={series.map((d) => d.occupied)} />
        <Stat label="Free slots" value={dash.free} unit={`/${CAPACITY}`} tone="free" foot="Ready for loading" spark={series.map((d) => d.free)} testid="stat-free" />
        <Stat label="Units in stock" value={dash.units_in_stock.toLocaleString()} foot={`Across ${dash.occupied} pallets`} />
        <Stat label="Oldest pallet" value={dash.oldest?.location ?? '—'} mono
          foot={dash.oldest ? `${dash.oldest.pallet_number} · ${daysIn(dash.oldest.loaded_at, now)} days` : 'No stock'}
          onClick={dash.oldest ? () => goToLocation(dash.oldest!.location) : undefined} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <CardHead title="Occupancy, last 7 days" description="Past days: occupied slots at the end of the day. Today: live count.">
            <span className="flex gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-occ" />Occupied</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border border-free/50 bg-free/25" />Free</span>
            </span>
          </CardHead>
          <div className="px-5 pb-5">
            <OccupancyChart series={series} />
            <p className="mt-3 text-xs text-muted-foreground">{dash.history_definition}</p>
          </div>
        </Card>
        <div className="grid gap-5">
          <Card>
            <CardHead title="Stock age" description="How long pallets have been stored" />
            <BarList items={dash.stock_age.map((b) => ({
              key: b.key, label: b.label, value: b.count, max: Math.max(1, dash.occupied),
              bar: AGE_BUCKETS.find((x) => x.key === b.key)?.swatch ?? 'bg-warn',
            }))} />
          </Card>
          <Card>
            <CardHead title="Fill by row" description="Row 1 has 4 slots; A1 is the transfer point" />
            <BarList items={dash.by_row.map((r) => ({ key: String(r.row), label: `Row ${r.row}`, value: r.occupied, max: r.capacity, suffix: `/${r.capacity}`, bar: 'bg-occ border-occ' }))} />
          </Card>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <CardHead title="Pallets in stock" description={`${pallets.length} pallets · select a row to locate it on the floor`}>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter pallets" aria-label="Filter pallets" className="h-9 pl-9" />
            </div>
          </CardHead>
          <Table data-testid="pallet-table">
            <THead><TR className="hover:bg-transparent"><TH>{sortBtn('location', 'Slot')}</TH><TH>Pallet</TH><TH>Product</TH><TH className="text-right">{sortBtn('qty', 'Qty', true)}</TH><TH>Barcode</TH><TH>{sortBtn('age', 'Loaded')}</TH></TR></THead>
            <TBody>
              {rows.map((p) => (
                <TR key={p.id} className="cursor-pointer" onClick={() => goToLocation(p.location)}>
                  <TD><span className="inline-flex h-6 items-center rounded-[4px] border bg-card px-1.5 font-mono text-xs font-semibold">{p.location}</span></TD>
                  <TD className="font-mono text-[13px] font-medium">
                    <button type="button" className="hover:underline" onClick={(e) => { e.stopPropagation(); goToLocation(p.location); }}>{p.pallet_number}</button>
                  </TD>
                  <TD className="min-w-[170px]">{p.product_name}</TD>
                  <TD className="tabular text-right font-mono text-[13px]">{p.quantity.toLocaleString()}</TD>
                  <TD className="font-mono text-xs text-muted-foreground">{p.barcode}</TD>
                  <TD className="whitespace-nowrap text-muted-foreground">{fmtAgo(p.loaded_at, now)}</TD>
                </TR>
              ))}
              {rows.length === 0 && <TR><TD colSpan={6} className="py-10 text-center text-muted-foreground">{q ? `No pallets match “${q}”.` : 'No pallets in stock.'}</TD></TR>}
            </TBody>
          </Table>
        </Card>

        <Card className="min-w-0">
          <CardHead title="Activity" description="Loads and unloads, newest first" />
          <ol className="relative mx-5 mb-5 space-y-4 border-l pl-5">
            {(movements ?? []).map((a) => (
              <li key={a.id} className="relative text-sm">
                <span className={cn('absolute -left-[27px] top-1 flex h-3 w-3 rounded-full ring-4 ring-card', a.action === 'load' ? 'bg-free' : 'bg-occ')} />
                <p>
                  <span className="font-medium">{a.action === 'load' ? 'Loaded' : 'Unloaded'}</span>{' '}
                  <span className="font-mono text-[13px]">{a.pallet_number}</span> {a.action === 'load' ? 'into' : 'from'}{' '}
                  <span className="font-mono font-semibold">{a.location}</span>
                </p>
                <p className="truncate text-xs text-muted-foreground">{a.username} · {fmtDateTime(a.created_at)}</p>
              </li>
            ))}
            {movements?.length === 0 && <li className="text-sm text-muted-foreground">No activity yet.</li>}
          </ol>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, unit, foot, tone, spark, mono, onClick, testid }: {
  label: string; value: string | number; unit?: string; foot: ReactNode; tone?: 'occ' | 'free'; spark?: number[]; mono?: boolean; onClick?: () => void; testid?: string;
}) {
  const body = (
    <>
      <span className="flex w-full items-center gap-2 text-sm text-muted-foreground">
        {tone && <span className={cn('h-2 w-2 shrink-0 rounded-full', tone === 'occ' ? 'bg-occ' : 'bg-free')} />}
        <span className="truncate">{label}</span>
        {onClick && <ArrowRight className="ml-auto h-3.5 w-3.5 shrink-0" />}
      </span>
      <span className="flex w-full items-end justify-between gap-2">
        <span className={cn('tabular text-4xl font-semibold leading-none', mono ? 'font-mono text-3xl' : 'font-display')} data-testid={testid}>
          {value}{unit && <span className="text-xl font-medium text-muted-foreground">{unit}</span>}
        </span>
        {spark && <span className="hidden sm:block"><Sparkline values={spark} tone={tone ?? 'occ'} /></span>}
      </span>
      <span className="truncate text-xs text-muted-foreground">{foot}</span>
    </>
  );
  return (
    <Card className={cn('min-w-0', onClick && 'transition-transform duration-150 hover:-translate-y-0.5')}>
      {onClick ? (
        <button type="button" onClick={onClick} className="flex h-full w-full flex-col gap-3 rounded-lg p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</button>
      ) : (
        <div className="flex h-full w-full flex-col gap-3 p-5">{body}</div>
      )}
    </Card>
  );
}

function BarList({ items }: { items: { key: string; label: string; value: number; max: number; suffix?: string; bar: string }[] }) {
  return (
    <ul className="space-y-3 px-5 pb-5">
      {items.map((it) => (
        <li key={it.key} className="grid grid-cols-[84px_minmax(0,1fr)_44px] items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground">{it.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-muted">
            <span className={cn('block h-full rounded-full border', it.bar)} style={{ width: `${(it.value / it.max) * 100}%` }} />
          </span>
          <span className="tabular text-right font-mono text-[13px]">{it.value}{it.suffix && <span className="text-muted-foreground">{it.suffix}</span>}</span>
        </li>
      ))}
    </ul>
  );
}
