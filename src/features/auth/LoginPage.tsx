import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { homeFor } from '@/auth/roles';
import { Mark } from '@/components/layout/Mark';
import { Button } from '@/components/ui/button';
import { Alert, Field, Input } from '@/components/ui/form';
import { useMedia } from '@/hooks/useMedia';
import { ApiError } from '@/lib/api';

export function LoginPage() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return setError('Enter your username and password.');
    setBusy(true);
    try {
      const u = await signIn(username.trim(), password);
      navigate(homeFor(u.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-side p-10 text-side-foreground lg:flex">
        <LoginFilm />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-52 bg-gradient-to-b from-side via-side/85 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[26rem] bg-gradient-to-t from-side from-30% via-side/85 to-transparent" />
        <div className="relative flex items-center gap-3"><Mark /><span className="font-display text-2xl font-semibold tracking-tight">Gridstock</span></div>
        <div className="relative space-y-4 pr-14 animate-enter">
          <p className="max-w-md font-display text-5xl font-semibold leading-[1.02] tracking-tight">Every pallet on the floor, live.</p>
          <p className="font-mono text-xs text-side-muted">Warehouse 01 · 24 storage slots · shuttle SH-01</p>
        </div>
      </aside>

      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <div className="flex items-center gap-3 lg:hidden"><Mark /><span className="font-display text-2xl font-semibold">Gridstock</span></div>
            <h1 className="font-display text-4xl font-semibold tracking-tight">Sign in</h1>
            <p className="text-sm text-muted-foreground">Use the account your admin created for you.</p>
          </div>
          <form onSubmit={submit} className="grid gap-4" noValidate aria-label="Sign in">
            {error && <Alert>{error}</Alert>}
            <Field id="login-username" label="Username">
              <Input autoComplete="username" value={username} onChange={(e) => { setUsername(e.target.value); setError(''); }} autoFocus />
            </Field>
            <Field id="login-password" label="Password">
              <Input type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} />
            </Field>
            <Button className="mt-2 w-full" type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />}Sign in</Button>
          </form>
          <p className="text-xs text-muted-foreground">Admins create accounts and reset passwords. Roles: admin, auditor (read-only) and technician.</p>
        </div>
      </main>
    </div>
  );
}

/** Blueprint loop: muted, with a pause control; reduced-motion users get the still. */
function LoginFilm() {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useMedia('(prefers-reduced-motion: reduce)');
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => { /* autoplay refused: the poster stays */ });
  }, [paused, reduce]);
  if (failed) return null;
  if (reduce) return <img src="/film/poster.jpg" alt="" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />;
  return (
    <>
      <video ref={ref} aria-hidden="true" tabIndex={-1} muted loop playsInline autoPlay preload="auto" poster="/film/first-frame.jpg"
        src="/film/gridstock-blueprint-720.mp4" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
      <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play background animation' : 'Pause background animation'}
        className="absolute bottom-8 right-8 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-side/70 text-side-foreground backdrop-blur-sm transition-colors hover:bg-side focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal">
        {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
      </button>
    </>
  );
}
