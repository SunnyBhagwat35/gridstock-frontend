import { cn } from '@/lib/utils';

/** Logo: a 3x3 slot grid on signal yellow. */
export function Mark({ className }: { className?: string }) {
  return (
    <span className={cn('grid h-8 w-8 shrink-0 grid-cols-3 gap-[2px] rounded-md bg-signal p-[5px]', className)} aria-hidden="true">
      {[1, 0, 1, 1, 1, 0, 0, 1, 1].map((on, i) => (
        <span key={i} className={cn('rounded-[1px]', on ? 'bg-signal-foreground' : 'bg-signal-foreground/25')} />
      ))}
    </span>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-signal font-mono text-[11px] font-semibold uppercase text-signal-foreground', className)}>
      {name.replace('demo_', '').slice(0, 2)}
    </span>
  );
}
