import { useEffect, useState } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import { BarChart3, LayoutGrid, LogOut, Menu, Moon, Search, Sun, Truck, Users } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useAuth } from '@/auth/AuthContext';
import { can, type Perm } from '@/auth/roles';
import { Button } from '@/components/ui/button';
import { SheetContent } from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/form';
import { LoadDialog } from '@/features/map/LoadDialog';
import { useStock } from '@/features/map/StockContext';
import { useNow } from '@/hooks/useMedia';
import { useFloor } from '@/lib/queries';
import { cn, isTyping, MOD_KEY, ROLE_LABEL } from '@/lib/utils';
import { CommandPalette } from './CommandPalette';
import { Avatar, Mark } from './Mark';

const NAV: { to: string; label: string; icon: typeof LayoutGrid; perm: Perm }[] = [
  { to: '/map', label: 'Floor map', icon: LayoutGrid, perm: 'view' },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3, perm: 'dashboard' },
  { to: '/shuttle', label: 'Shuttle', icon: Truck, perm: 'view' },
  { to: '/users', label: 'Users', icon: Users, perm: 'users' },
];

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('gridstock-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);
  return [dark, () => setDark((d) => !d)] as const;
}

/** "Live · 2s ago" from the floor query; amber "Reconnecting…" when polls are failing or late. */
function SyncIndicator() {
  const { dataUpdatedAt, isError } = useFloor();
  const fetching = useIsFetching({ queryKey: ['floor'] }) > 0;
  const now = useNow(1000);
  const secs = dataUpdatedAt ? Math.round((now - dataUpdatedAt) / 1000) : null;
  const stale = isError || (secs !== null && secs > 8);
  return (
    <span className="flex items-center gap-2 px-1 text-xs text-muted-foreground" data-testid="sync-indicator" title="Checks for changes every 3 seconds">
      <span className="relative flex h-2 w-2">
        {!stale && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-free opacity-60 motion-reduce:hidden" />}
        <span className={cn('relative h-2 w-2 rounded-full', stale ? 'bg-warn' : 'bg-free')} />
      </span>
      <span className="hidden whitespace-nowrap xl:inline">
        {stale ? 'Reconnecting…' : secs === null || fetching && secs > 3 ? 'Syncing…' : `Live · ${secs <= 1 ? 'just now' : `${secs}s ago`}`}
      </span>
    </span>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  return (
    <nav className="grid gap-0.5" aria-label="Main">
      {NAV.filter((n) => can(user, n.perm)).map(({ to, label, icon: I }) => (
        <NavLink key={to} to={to} onClick={onNavigate}
          className={({ isActive }) => cn(
            'relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal max-lg:h-11',
            isActive ? 'bg-side-hover text-side-foreground' : 'text-side-muted hover:bg-side-hover/70 hover:text-side-foreground',
          )}>
          {({ isActive }) => (
            <>
              <I className={cn('h-4 w-4', isActive && 'text-signal')} />{label}
              {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-signal" />}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function SideBody({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth();
  if (!user) return null;
  return (
    <>
      <div className="flex items-center gap-3 px-1">
        <Mark />
        <div className="leading-tight">
          <p className="font-display text-xl font-semibold tracking-tight">Gridstock</p>
          <p className="font-mono text-[11px] text-side-muted">WH-01 · 5×5 · 24 slots</p>
        </div>
      </div>
      <Nav onNavigate={onNavigate} />
      <div className="mt-auto space-y-3">
        <div className="rounded-lg border border-side-border p-3 text-xs text-side-muted">
          <p className="mb-2 font-medium text-side-foreground">Shortcuts</p>
          <ul className="space-y-1.5">
            <li className="flex justify-between gap-2"><span>Search anything</span><span className="font-mono">{MOD_KEY} K</span></li>
            <li className="flex justify-between gap-2"><span>Find on floor</span><span className="font-mono">/</span></li>
            {can(user, 'stock') && <li className="flex justify-between gap-2"><span>Load · unload</span><span className="font-mono">L · U</span></li>}
          </ul>
        </div>
        <div className="flex items-center gap-3 rounded-lg bg-side-hover p-2.5">
          <Avatar name={user.username} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" title={user.username} data-testid="current-user">{user.username}</p>
            <p className="text-xs text-side-muted" data-testid="current-role">{ROLE_LABEL[user.role]}</p>
          </div>
          <button type="button" onClick={() => void signOut()} aria-label="Sign out" title="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-md text-side-muted hover:bg-side hover:text-side-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal max-lg:h-11 max-lg:w-11">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );
}

export function AppShell() {
  const { user } = useAuth();
  const { selected, openLoad } = useStock();
  const { data: floor } = useFloor();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dark, toggleDark] = useTheme();
  const current = NAV.find((n) => location.pathname.startsWith(n.to));

  // Global shortcuts: Ctrl/⌘+K palette, / find on floor, L load (into the selected free slot).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); return; }
      if (isTyping(e.target) || document.querySelector('[role=dialog],[role=alertdialog]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        const el = document.getElementById('floor-find');
        if (el) el.focus(); else setPaletteOpen(true);
      } else if (e.key.toLowerCase() === 'l' && can(user, 'stock')) {
        e.preventDefault();
        const isFree = floor?.locations.find((c) => c.code === selected)?.status === 'free';
        openLoad(isFree && selected ? selected : '');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, selected, floor, openLoad]);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-signal focus:px-3 focus:py-2 focus:text-signal-foreground">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-7 bg-side p-4 text-side-foreground lg:flex">
        <SideBody />
      </aside>
      <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent aria-describedby={undefined}>
          <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
          <SideBody onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </DialogPrimitive.Root>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b bg-background px-4 sm:gap-3 sm:px-6">
          <Button variant="outline" size="icon-sm" className="shrink-0 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
            <Menu />
          </Button>
          <p className="hidden shrink-0 text-sm text-muted-foreground md:block">
            Warehouse 01 <span className="mx-1.5 text-border">/</span><span className="font-medium text-foreground">{current?.label ?? ''}</span>
          </p>
          <button type="button" onClick={() => setPaletteOpen(true)} aria-label="Search pallets, slots and actions"
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:h-11 md:ml-auto md:max-w-xs">
            <Search className="h-4 w-4 shrink-0" /><span className="truncate">Search pallets, slots, actions…</span><Kbd className="ml-auto hidden sm:inline-flex">{MOD_KEY} K</Kbd>
          </button>
          <div className="flex shrink-0 items-center gap-1">
            <SyncIndicator />
            <Button variant="ghost" size="icon-sm" onClick={toggleDark} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
              {dark ? <Sun /> : <Moon />}
            </Button>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-[1240px] px-4 py-6 pb-24 sm:px-6 sm:py-8">
          <div key={location.pathname} className="animate-enter"><Outlet /></div>
        </main>
      </div>
      <LoadDialog />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} dark={dark} toggleDark={toggleDark} />
    </div>
  );
}
