import { useMemo, type ReactNode } from 'react';
import { Command } from 'cmdk';
import { ArrowDownToLine, ArrowRight, BarChart3, LayoutGrid, LogOut, MapPin, Moon, Package, Search, Sun, Truck, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { can } from '@/auth/roles';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/form';
import { useStock } from '@/features/map/StockContext';
import { useFloor, useUsers } from '@/lib/queries';
import { cn, ROLE_LABEL } from '@/lib/utils';

const itemCls =
  'flex cursor-pointer select-none items-center gap-3 rounded-md px-3 py-2.5 text-sm outline-none data-[selected=true]:bg-accent data-[disabled=true]:opacity-50';
const groupCls = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground';

function Icon({ children, tone }: { children: ReactNode; tone?: string }) {
  return <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md border [&_svg]:size-3.5', tone || 'bg-card text-muted-foreground')}>{children}</span>;
}

/** Ctrl/⌘+K: search pallets, barcodes and slots, and run the actions your role allows. */
export function CommandPalette({ open, onOpenChange, dark, toggleDark }: { open: boolean; onOpenChange: (o: boolean) => void; dark: boolean; toggleDark: () => void }) {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { goToLocation, openLoad } = useStock();
  const { data: floor } = useFloor();
  const isAdmin = can(user, 'users');
  const { data: users } = useUsers(isAdmin);
  const run = (fn: () => void) => () => { onOpenChange(false); setTimeout(fn, 0); };

  const pallets = useMemo(() => (floor?.locations ?? []).flatMap((c) => (c.pallet ? [c.pallet] : [])), [floor]);
  const firstFree = floor?.locations.find((c) => c.status === 'free')?.code;
  const pages = [
    { to: '/map', label: 'Floor map', icon: <LayoutGrid />, ok: true },
    { to: '/dashboard', label: 'Dashboard', icon: <BarChart3 />, ok: can(user, 'dashboard') },
    { to: '/shuttle', label: 'Shuttle', icon: <Truck />, ok: true },
    { to: '/users', label: 'Users', icon: <Users />, ok: isAdmin },
  ].filter((p) => p.ok);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideClose aria-describedby={undefined}
        className="top-[10vh] max-w-xl gap-0 overflow-hidden p-0 max-sm:inset-x-3 max-sm:bottom-auto max-sm:rounded-lg sm:top-[12vh] sm:translate-y-0">
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <Command label="Command palette" loop>
          <div className="flex items-center gap-3 border-b px-4">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Command.Input autoFocus placeholder="Search pallets, barcodes, slots or actions…" className="h-14 w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
            <Kbd>Esc</Kbd>
          </div>
          <Command.List className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-10 text-center text-sm text-muted-foreground">Nothing matches. Try a pallet number, barcode or a slot like C3.</Command.Empty>
            <Command.Group heading="Actions" className={groupCls}>
              {can(user, 'stock') && (
                <Command.Item value="load a pallet add new put away" onSelect={run(() => openLoad(''))} className={itemCls}>
                  <Icon><ArrowDownToLine /></Icon><span className="flex-1">Load a pallet</span><Kbd>L</Kbd>
                </Command.Item>
              )}
              {can(user, 'stock') && firstFree && (
                <Command.Item value={`load into next free slot ${firstFree}`} onSelect={run(() => openLoad(firstFree))} className={itemCls}>
                  <Icon><ArrowDownToLine /></Icon><span className="flex-1">Load into the next free slot ({firstFree})</span>
                </Command.Item>
              )}
              <Command.Item value="toggle theme dark light mode" onSelect={run(toggleDark)} className={itemCls}>
                <Icon>{dark ? <Sun /> : <Moon />}</Icon><span className="flex-1">{dark ? 'Switch to light mode' : 'Switch to dark mode'}</span>
              </Command.Item>
              <Command.Item value="sign out log out" onSelect={run(() => { void signOut(); })} className={itemCls}>
                <Icon><LogOut /></Icon><span className="flex-1">Sign out</span>
              </Command.Item>
            </Command.Group>
            <Command.Group heading="Pallets" className={groupCls}>
              {pallets.map((p) => (
                <Command.Item key={p.id} value={`${p.pallet_number} ${p.product_name} ${p.barcode} ${p.location}`} onSelect={run(() => goToLocation(p.location))} className={itemCls}>
                  <Icon tone="border-occ/30 bg-occ-soft text-occ-fg"><Package /></Icon>
                  <span className="min-w-0 flex-1 truncate"><span className="font-mono">{p.pallet_number}</span> · {p.product_name}</span>
                  <span className="text-xs text-muted-foreground">in {p.location}</span>
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Pages" className={groupCls}>
              {pages.map((p) => (
                <Command.Item key={p.to} value={`go to page ${p.label}`} onSelect={run(() => navigate(p.to))} className={itemCls}>
                  <Icon>{p.icon}</Icon><span className="flex-1">{p.label}</span><ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Slots" className={groupCls}>
              {(floor?.locations ?? []).map((c) => (
                <Command.Item key={c.code} value={`go to slot location ${c.code} ${c.pallet?.pallet_number ?? ''}`} onSelect={run(() => goToLocation(c.code))} className={itemCls}>
                  <Icon tone={c.status === 'occupied' ? 'border-occ/30 bg-occ-soft text-occ-fg' : c.status === 'free' ? 'border-free/30 bg-free-soft text-free-fg' : undefined}><MapPin /></Icon>
                  <span className="flex-1">Go to {c.code}</span>
                  <span className="truncate text-xs text-muted-foreground">{c.kind === 'transfer' ? 'Transfer point' : c.pallet ? `${c.pallet.pallet_number} · ${c.pallet.product_name}` : 'Free'}</span>
                </Command.Item>
              ))}
            </Command.Group>
            {isAdmin && (
              <Command.Group heading="Users" className={groupCls}>
                {(users ?? []).map((u) => (
                  <Command.Item key={u.id} value={`user ${u.username} ${u.role}`} onSelect={run(() => navigate('/users'))} className={itemCls}>
                    <Icon><Users /></Icon><span className="flex-1">{u.username}</span>
                    <span className="text-xs text-muted-foreground">{ROLE_LABEL[u.role]}{u.is_active ? '' : ' · access removed'}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd> move</span>
            <span className="flex items-center gap-1.5"><Kbd>Enter</Kbd> open</span>
            <span className="ml-auto hidden items-center gap-1.5 sm:flex"><Kbd>/</Kbd> find on floor · <Kbd>L</Kbd> load · <Kbd>U</Kbd> unload</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
