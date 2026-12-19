import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, errText, setToken, type Res, type StoreRole } from './api';
import './style.css';

const usd = (m: number) => `$${(m / 100).toFixed(2)}`;
const ago = (iso: string) => { const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };

function Login({ onDone }: { onDone: (email: string) => void }) {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [totp, setTotp] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(null); try { const r = await api.login(email, pw, totp || undefined); setToken(r.accessToken); onDone(r.staff.email); } catch (x) { setErr(errText(x)); } finally { setBusy(false); } };
  return <form className="card narrow" onSubmit={go}><h1>Staff sign in</h1>
    <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
    <label>Password<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
    <label>Authenticator code (if enabled)<input inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" value={totp} onChange={(e) => setTotp(e.target.value)} /></label>
    {err ? <p role="alert" className="err">{err}</p> : null}<button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form>;
}

function Row({ r, reload }: { r: Res; reload: () => void }) {
  const [code, setCode] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const act = async (f: () => Promise<void>) => { setBusy(true); setErr(null); try { await f(); reload(); } catch (x) { setErr(errText(x)); reload(); } finally { setBusy(false); } };
  return <li className={`res ${r.status}`}><div className="head"><b>{r.ref}</b><span className={`pill ${r.status}`}>{r.status}</span><span className="muted">{ago(r.createdAt)} · ••{r.member.phoneLast2}{r.member.name ? ` · ${r.member.name}` : ''}</span></div>
    <ul>{r.lines.map((l) => <li key={l.set}>{l.quantity} × {l.name} <span className="muted">#{l.set}</span></li>)}</ul>
    <div className="muted">Subtotal {usd(r.subtotal.priceMinor)} · pay at counter</div>
    {r.status === 'pending' ? <div className="actions"><button disabled={busy} onClick={() => act(() => api.accept(r.id))}>Accept</button><button className="secondary" disabled={busy} onClick={() => act(() => api.decline(r.id))}>Decline</button></div> : null}
    {r.status === 'ready' ? <form className="actions" onSubmit={(e) => { e.preventDefault(); act(() => api.collect(r.id, code.trim().toUpperCase())); }}><input aria-label={`Pickup code for ${r.ref}`} placeholder="Customer’s code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={12} autoCapitalize="characters" /><button disabled={busy || code.trim().length < 4}>Hand over</button></form> : null}
    {err ? <p role="alert" className="err">{err}</p> : null}</li>;
}

function Stock({ slug, manager }: { slug: string; manager: boolean }) {
  const [set, setSet] = useState(''), [n, setN] = useState(''), [price, setPrice] = useState(''), [msg, setMsg] = useState<string | null>(null);
  const run = async (f: () => Promise<void>) => { setMsg(null); try { await f(); setMsg('Saved.'); } catch (x) { setMsg(errText(x)); } };
  return <section className="card"><h2>Stock{manager ? ' & price' : ''}</h2><div className="actions wrap">
    <input aria-label="Set number" placeholder="Set number" value={set} onChange={(e) => setSet(e.target.value.replace(/\D/g, ''))} />
    <input aria-label="On hand" placeholder="On hand" inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ''))} />
    <button disabled={!set || n === ''} onClick={() => run(() => api.setStock(slug, set, Number(n)))}>Set stock</button>
    {manager ? <><input aria-label="Price in dollars" placeholder="Price (USD)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} /><button className="secondary" disabled={!set || !/^\d+(\.\d{1,2})?$/.test(price)} onClick={() => run(() => api.setPrice(slug, set, Math.round(Number(price) * 100)))}>Set price</button></> : null}
  </div>{msg ? <p role="status" className="muted">{msg}</p> : null}</section>;
}

function Board({ email, onOut }: { email: string; onOut: () => void }) {
  const [stores, setStores] = useState<StoreRole[]>([]), [slug, setSlug] = useState(''), [rows, setRows] = useState<Res[] | null>(null), [err, setErr] = useState<string | null>(null);
  useEffect(() => { api.stores().then((s) => { setStores(s); setSlug(s[0]?.slug ?? ''); }).catch((x) => setErr(errText(x))); }, []);
  const load = useCallback(() => { if (slug) api.list(slug).then((r) => { setRows(r); setErr(null); }).catch((x) => setErr(errText(x))); }, [slug]);
  useEffect(() => { setRows(null); load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);
  const role = stores.find((s) => s.slug === slug)?.role;
  return <main><header><h1>Pickup queue</h1><span className="muted">{email}</span><button className="secondary" onClick={() => { setToken(null); onOut(); }}>Sign out</button></header>
    <label>Branch<select value={slug} onChange={(e) => setSlug(e.target.value)}>{stores.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
    {err ? <p role="alert" className="err">{err}</p> : null}
    {rows && rows.length === 0 ? <p className="muted">Nothing waiting. New requests appear here automatically.</p> : null}
    <ul className="list">{(rows ?? []).map((r) => <Row key={r.id + r.status} r={r} reload={load} />)}</ul>
    {slug ? <Stock slug={slug} manager={role === 'manager'} /> : null}</main>;
}

function App() { const [email, setEmail] = useState<string | null>(null); return email ? <Board email={email} onOut={() => setEmail(null)} /> : <Login onDone={setEmail} />; }
createRoot(document.getElementById('root')!).render(<App />);
