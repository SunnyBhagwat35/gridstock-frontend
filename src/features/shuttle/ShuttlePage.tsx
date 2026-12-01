import { useMemo } from 'react';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { Card, CardHead } from '@/components/ui/card';
import { PageHeader } from '@/components/layout/PageHeader';
import { useNow } from '@/hooks/useMedia';
import { useMovements, useShuttle } from '@/lib/queries';
import { cn, DAY, fmtAgo } from '@/lib/utils';

export function ShuttlePage() {
  const { data: s, isError, error } = useShuttle();
  const { data: moves } = useMovements(100);
  const now = useNow(5000);

  // Moves per day, counted from the activity log (no simulated values).
  const days = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return [6, 5, 4, 3, 2, 1, 0].map((ago) => {
      const start = today.getTime() - ago * DAY, end = start + DAY;
      const inDay = (moves ?? []).filter((m) => { const t = new Date(m.created_at).getTime(); return t >= start && t < end; });
      return { start, ago, loads: inDay.filter((m) => m.action === 'load').length, unloads: inDay.filter((m) => m.action === 'unload').length };
    });
  }, [moves]);
  const maxMoves = Math.max(1, ...days.map((d) => d.loads + d.unloads));

  if (isError) return <div className="space-y-5"><PageHeader eyebrow="Equipment" title="Shuttle" /><p role="alert" className="text-sm text-destructive">{(error as Error).message}</p></div>;
  if (!s) return <div className="space-y-5"><PageHeader eyebrow="Equipment" title="Shuttle" /><div className="h-64 animate-pulse rounded-lg bg-muted" /></div>;

  const tone = s.battery_percent >= 50 ? 'bg-free' : s.battery_percent >= 20 ? 'bg-warn' : 'bg-occ';
  const ok = s.status === 'idle' || s.status === 'busy';
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Equipment" title="Shuttle" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="flex items-start justify-between gap-4 border-b bg-side p-6 text-side-foreground">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-wider text-side-muted">{s.name}</p>
              <p className="font-mono text-4xl font-semibold tracking-tight" data-testid="shuttle-code">{s.code}</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-side-border px-3 py-1 text-sm" data-testid="shuttle-status">
              <span className={cn('h-2 w-2 rounded-full', ok ? 'bg-free' : 'bg-warn')} />{s.status_label}
            </span>
          </div>
          <div className="space-y-6 p-6">
            <div>
              <div className="mb-3 flex items-end justify-between">
                <span className="text-sm text-muted-foreground">Battery</span>
                <span className="tabular font-display text-5xl font-semibold leading-none" data-testid="shuttle-battery">{s.battery_percent}<span className="text-2xl text-muted-foreground">%</span></span>
              </div>
              <div className="flex items-center gap-1" role="meter" aria-valuenow={s.battery_percent} aria-valuemin={0} aria-valuemax={100} aria-label="Battery">
                <div className="flex flex-1 gap-1 rounded-md border p-1">
                  {Array.from({ length: 10 }, (_, i) => <span key={i} className={cn('h-6 flex-1 rounded-[3px]', i < Math.round(s.battery_percent / 10) ? tone : 'bg-muted')} />)}
                </div>
                <span className="h-4 w-1.5 rounded-r-sm bg-border" />
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
              <div><dt className="text-muted-foreground">Resting at</dt><dd className="mt-0.5 font-mono font-semibold">{s.position ?? '—'}</dd></div>
              <div><dt className="text-muted-foreground">Record updated</dt><dd className="mt-0.5 font-medium">{fmtAgo(s.updated_at, now)}</dd></div>
              <div><dt className="text-muted-foreground">Transfers</dt><dd className="mt-0.5 font-medium">Instant</dd></div>
            </dl>
            <p className="text-xs text-muted-foreground">Status and battery are read from the database. Editing them and simulating the battery are out of scope.</p>
          </div>
        </Card>

        <div className="grid gap-5">
          <Card>
            <CardHead title="Moves per day" description="Loads and unloads in the last 7 days" />
            <div className="grid grid-cols-7 items-end gap-2 px-5 pb-5">
              {days.map((d) => (
                <div key={d.start} className="flex flex-col items-center gap-2">
                  <span className="tabular text-xs font-medium">{d.loads + d.unloads}</span>
                  <div className="flex h-20 w-full flex-col-reverse overflow-hidden rounded-[4px] bg-muted" title={`${d.loads} loads, ${d.unloads} unloads`}>
                    <span className="bg-free" style={{ height: `${(d.loads / maxMoves) * 100}%` }} />
                    <span className="bg-occ" style={{ height: `${(d.unloads / maxMoves) * 100}%` }} />
                  </div>
                  <span className={cn('text-[11px]', d.ago === 0 ? 'font-semibold' : 'text-muted-foreground')}>
                    {d.ago === 0 ? 'Today' : new Date(d.start).toLocaleDateString(undefined, { weekday: 'short' })}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex gap-4 border-t px-5 py-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-free" />Loads</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-occ" />Unloads</span>
            </div>
          </Card>
          <Card>
            <CardHead title="Recent movements" />
            <ol className="space-y-1 px-3 pb-3">
              {(moves ?? []).slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-md px-2 py-2 text-sm">
                  <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md', a.action === 'load' ? 'bg-free-soft text-free-fg' : 'bg-occ-soft text-occ-fg')}>
                    {a.action === 'load' ? <ArrowDownToLine className="h-3.5 w-3.5" /> : <ArrowUpFromLine className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{a.action === 'load' ? `A1 → ${a.location}` : `${a.location} → A1`} · {a.pallet_number}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{fmtAgo(a.created_at, now)}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
