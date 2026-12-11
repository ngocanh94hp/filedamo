import { useEffect, useState, type FormEvent } from 'react';
import { Outlet } from 'react-router-dom';
import { supabase } from '@/lib/supabase.ts';
import { ShieldCheck } from 'lucide-react';

type GateState = 'loading' | 'login' | 'denied' | 'allowed';

export default function AdminGate() {
  const [state, setState] = useState<GateState>('loading');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    async function check() {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (!alive) return;
      if (authError || !user) { setState('login'); return; }
      // RPC performs the admin check on the server; never trust email or client flags.
      const { data, error: rpcError } = await supabase.rpc('is_active_admin');
      if (!alive) return;
      setState(!rpcError && data === true ? 'allowed' : 'denied');
    }
    void check();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => { setTimeout(() => { if (alive) void check(); }, 0); });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError('');
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) setError('Không đăng nhập được. Hãy kiểm tra email và mật khẩu.');
    setBusy(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setState('login');
  }

  if (state === 'allowed') return <Outlet />;
  return <main className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
    <section className="w-full max-w-sm rounded-xl border bg-background p-6 shadow-sm space-y-4">
      <ShieldCheck className="mx-auto size-9 text-primary" />
      <h1 className="text-center text-xl font-semibold">PHỦ LÝ VIP 1-1</h1>
      {state === 'loading' ? <p className="text-center">Đang xác thực...</p> :
        state === 'denied' ? <>
          <p className="text-center text-sm text-destructive">Tài khoản chưa được cấp quyền Admin hoặc đã bị khóa.</p>
          <button className="w-full rounded-md border p-2" onClick={() => void signOut()}>Đăng xuất</button>
        </> : <form onSubmit={(e) => void signIn(e)} className="space-y-3">
          <label className="block text-sm">Email Admin<input type="email" required autoComplete="username" className="mt-1 w-full rounded-md border bg-background p-2" value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label className="block text-sm">Mật khẩu<input type="password" required autoComplete="current-password" className="mt-1 w-full rounded-md border bg-background p-2" value={password} onChange={e => setPassword(e.target.value)} /></label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <button disabled={busy} type="submit" className="w-full rounded-md bg-primary p-2 text-primary-foreground disabled:opacity-50">{busy ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>
        </form>}
    </section>
  </main>;
}
