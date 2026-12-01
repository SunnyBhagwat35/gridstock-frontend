import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{eyebrow}</p>}
        <h1 className="font-display text-4xl font-semibold leading-none tracking-tight">{title}</h1>
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

export function Forbidden({ what }: { what: string }) {
  return (
    <Card className="mx-auto flex max-w-md flex-col items-center gap-4 p-8 text-center" data-testid="forbidden">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted"><ShieldAlert className="h-6 w-6" /></span>
      <div className="space-y-1.5">
        <CardTitle className="text-lg">You don't have access to {what}</CardTitle>
        <CardDescription>Your role cannot open this page. The API refuses the same request, so hiding the link is not the only guard.</CardDescription>
      </div>
      <Link to="/map" className={buttonVariants({ variant: 'outline' })}>Back to the floor map</Link>
    </Card>
  );
}
