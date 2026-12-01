import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/AuthContext';
import { Avatar } from '@/components/layout/Mark';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, Field, Input, Select } from '@/components/ui/form';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, ApiError } from '@/lib/api';
import { useUsers } from '@/lib/queries';
import type { Role, User } from '@/lib/types';
import { fmtDate, ROLE_LABEL } from '@/lib/utils';

const roleBadge = (role: Role) => <Badge variant={role === 'admin' ? 'default' : role === 'auditor' ? 'info' : 'secondary'}>{ROLE_LABEL[role]}</Badge>;
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

function passwordErrors(pw: string, confirm: string) {
  const f: { password?: string; confirm?: string } = {};
  if (!pw) f.password = 'Enter a password.';
  else if (/\s/.test(pw)) f.password = 'Passwords cannot contain spaces.';
  else if (pw.length < 12 || pw.length > 128) f.password = 'Use 12 to 128 characters.';
  if (!f.password && pw !== confirm) f.confirm = 'Passwords do not match.';
  return f;
}

export function UsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const { data: users, isLoading } = useUsers();
  const [createOpen, setCreateOpen] = useState(false);
  const [resetFor, setResetFor] = useState<User | null>(null);
  const [removeFor, setRemoveFor] = useState<User | null>(null);

  const update = useMutation({
    mutationFn: ({ id, body }: { id: number; body: { role?: Role; is_active?: boolean } }) => api.updateUser(id, body),
    onSuccess: (u, { body }) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(body.role ? `${u.username} is now ${ROLE_LABEL[u.role]}` : body.is_active ? `Restored access for ${u.username}` : `Removed access for ${u.username}`);
    },
    onError: (e) => toast.error('Action failed', { description: errMsg(e) }),
  });

  const sorted = [...(users ?? [])].sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.username.localeCompare(b.username));
  const counts = (['admin', 'auditor', 'technician'] as Role[]).map((r) => [r, (users ?? []).filter((u) => u.role === r && u.is_active).length] as const);

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Administration" title="Users">
        <Button onClick={() => setCreateOpen(true)}><Plus />Create user</Button>
      </PageHeader>
      <div className="flex flex-wrap gap-2">
        {counts.map(([r, n]) => (
          <span key={r} className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm">
            <span className="tabular font-mono font-semibold">{n}</span><span className="text-muted-foreground">{ROLE_LABEL[r]}{n === 1 ? '' : 's'}</span>
          </span>
        ))}
      </div>
      <Card className="overflow-hidden">
        <Table data-testid="users-table">
          <THead><TR className="hover:bg-transparent"><TH>User</TH><TH>Role</TH><TH>Status</TH><TH>Created</TH><TH className="text-right">Actions</TH></TR></THead>
          <TBody>
            {isLoading && <TR><TD colSpan={5} className="py-10 text-center text-muted-foreground">Loading users…</TD></TR>}
            {sorted.map((u) => {
              const self = u.id === me?.id;
              return (
                <TR key={u.id} className={!u.is_active ? 'opacity-60' : ''} data-testid={`user-row-${u.username}`}>
                  <TD>
                    <div className="flex items-center gap-3">
                      <Avatar name={u.username} className={!u.is_active ? 'bg-muted text-muted-foreground' : ''} />
                      <div><p className="font-medium">{u.username}</p>{self && <p className="text-xs text-muted-foreground">You</p>}</div>
                    </div>
                  </TD>
                  <TD className="min-w-[150px]">
                    {u.role === 'admin' || self ? roleBadge(u.role) : (
                      <Select aria-label={`Role for ${u.username}`} value={u.role} disabled={!u.is_active || update.isPending} className="h-9 w-36"
                        onChange={(e) => update.mutate({ id: u.id, body: { role: e.target.value as Role } })}>
                        <option value="technician">Technician</option>
                        <option value="auditor">Auditor</option>
                      </Select>
                    )}
                  </TD>
                  <TD>{u.is_active ? <Badge variant="free"><span className="h-1.5 w-1.5 rounded-full bg-free" />Active</Badge> : <Badge variant="outline">Access removed</Badge>}</TD>
                  <TD className="whitespace-nowrap text-muted-foreground">{fmtDate(u.date_joined)}</TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setResetFor(u)} disabled={!u.is_active} aria-label={`Reset password for ${u.username}`}>
                        <KeyRound /><span className="hidden md:inline">Reset password</span>
                      </Button>
                      {!self && (u.is_active ? (
                        <Button variant="ghost" size="sm" className="text-occ-fg hover:bg-occ-soft hover:text-occ-fg" onClick={() => setRemoveFor(u)} aria-label={`Remove access for ${u.username}`}>
                          <Trash2 /><span className="hidden md:inline">Remove access</span>
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => update.mutate({ id: u.id, body: { is_active: true } })} aria-label={`Restore access for ${u.username}`}>
                          <RotateCcw /><span className="hidden md:inline">Restore</span>
                        </Button>
                      ))}
                    </div>
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </Card>

      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ResetPasswordDialog user={resetFor} onClose={() => setResetFor(null)} />
      <ConfirmDialog
        open={!!removeFor} onOpenChange={(o) => !o && setRemoveFor(null)} busy={update.isPending}
        title={`Remove access for ${removeFor?.username ?? ''}?`}
        description="They are signed out and cannot sign in again. Their past loads and unloads stay in the activity log. You can restore access later."
        confirmLabel={`Remove ${removeFor?.username ?? ''}`}
        onConfirm={() => removeFor && update.mutate({ id: removeFor.id, body: { is_active: false } }, { onSettled: () => setRemoveFor(null) })}
      />
    </div>
  );
}

function CreateUserDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const empty = { username: '', role: 'technician' as Role, password: '', confirm: '' };
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { if (open) { setV(empty); setErrors({}); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const create = useMutation({
    mutationFn: () => api.createUser({ username: v.username.trim(), role: v.role, password: v.password }),
    onSuccess: (u) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(`Created ${u.username}`, { description: `${ROLE_LABEL[u.role]} account is ready to sign in.` });
      onOpenChange(false);
    },
    onError: (e) => setErrors(e instanceof ApiError ? { ...e.fields, form: e.message } : { form: errMsg(e) }),
  });
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => {
    const value = e.target.value;
    setV((p) => ({ ...p, [k]: value }));
    setErrors((p) => ({ ...p, [k]: '', form: '' }));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const f: Record<string, string> = { ...passwordErrors(v.password, v.confirm) };
    if (!/^[a-z0-9_.]{3,30}$/i.test(v.username.trim())) f.username = 'Use 3–30 letters, digits, dots or underscores.';
    if (Object.keys(f).length) return setErrors(f);
    create.mutate();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Create user</DialogTitle><DialogDescription>New accounts get the Auditor or Technician role.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          {errors.form && <Alert>{errors.form}</Alert>}
          <Field id="cu-username" label="Username" error={errors.username} hint="Letters, digits, dots, underscores">
            <Input value={v.username} onChange={set('username')} invalid={!!errors.username} placeholder="a.sharma" autoFocus autoComplete="off" />
          </Field>
          <Field id="cu-role" label="Role" error={errors.role}>
            <Select value={v.role} onChange={set('role')}>
              <option value="technician">Technician · loads and unloads pallets</option>
              <option value="auditor">Auditor · read-only, dashboard</option>
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="cu-pw" label="Password" error={errors.password} hint="12–128 characters, no spaces">
              <Input type="password" autoComplete="new-password" value={v.password} onChange={set('password')} invalid={!!errors.password} />
            </Field>
            <Field id="cu-pw2" label="Confirm password" error={errors.confirm}>
              <Input type="password" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} invalid={!!errors.confirm} />
            </Field>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}><Plus />Create user</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const [v, setV] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { setV({ password: '', confirm: '' }); setErrors({}); }, [user]);
  const reset = useMutation({
    mutationFn: () => api.setPassword(user!.id, v.password),
    onSuccess: () => { toast.success(`Password reset for ${user?.username}`, { description: 'Their existing sessions are signed out.' }); onClose(); },
    onError: (e) => setErrors(e instanceof ApiError ? { ...e.fields, form: e.message } : { form: errMsg(e) }),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const f = passwordErrors(v.password, v.confirm);
    if (Object.keys(f).length) return setErrors(f as Record<string, string>);
    reset.mutate();
  };
  return (
    <Dialog open={!!user} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Reset password</DialogTitle><DialogDescription>Set a new password for <span className="font-medium text-foreground">{user?.username}</span>.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          {errors.form && <Alert>{errors.form}</Alert>}
          <Field id="rp-pw" label="New password" error={errors.password} hint="12–128 characters, no spaces">
            <Input type="password" autoComplete="new-password" value={v.password} onChange={(e) => { setV({ ...v, password: e.target.value }); setErrors({}); }} invalid={!!errors.password} autoFocus />
          </Field>
          <Field id="rp-pw2" label="Confirm password" error={errors.confirm}>
            <Input type="password" autoComplete="new-password" value={v.confirm} onChange={(e) => { setV({ ...v, confirm: e.target.value }); setErrors({}); }} invalid={!!errors.confirm} />
          </Field>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={reset.isPending}><KeyRound />Reset password</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
