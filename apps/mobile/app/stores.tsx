import React, { useEffect, useState } from 'react';
import { tr } from '../src/i18n';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { client, type Store } from '../src/data';
import { useBranch } from '../src/state/branch';
import { useBag } from '../src/state/bag';
import { formatMoney } from '@brick/contracts';
import type { Repriced } from '../src/state/bag';
import { Button, Card, H1, Header, Muted, Screen, T, Banner } from '../src/ui/kit';
import { NoMatch } from '../src/ui/NoMatch';
import { colors } from '@brick/tokens';

/** Same rules as applyQuote, without mutating: so the sheet can show what switching would do. */
function previewQuote(q: import('../src/data').Quote): Repriced[] {
  const out: Repriced[] = [];
  for (const l of useBag.getState().lines) { const ql = q.lines.find((x) => x.set === l.set); const b = ql?.branch; if (!ql || !b) continue; const now = b.offer?.priceMinor ?? null;
    if (!b.carried || b.stock.status === 'sold_out') out.push({ set: l.set, name: l.name, was: l.priceMinor, now, stock: b.stock.status, removed: true }); else if (now !== l.priceMinor) out.push({ set: l.set, name: l.name, was: l.priceMinor, now, stock: b.stock.status, removed: false }); }
  return out;
}
export default function Stores() {
  const r = useRouter(); const cur = useBranch((s) => s.store); const setStore = useBranch((s) => s.setStore);
  const bagCount = useBag((s) => s.lines.length); const bagStore = useBag((s) => s.store);
  const [stores, setStores] = useState<Store[] | null>(null); const [err, setErr] = useState(false); const [pick, setPick] = useState<string | null>(cur);
  const load = () => { setErr(false); client.stores().then(setStores).catch(() => setErr(true)); };
  useEffect(load, []);
  if (err) return <NoMatch reason="offline" onRetry={load} />;
  const [lastQuote, setLast] = useState<import('../src/data').Quote | null>(null);
  const [diff, setDiff] = useState<Repriced[] | null>(null); const [busy, setBusy] = useState(false);
  const switching = !!(bagCount > 0 && pick && bagStore && pick !== bagStore);
  const review = async () => {
    setBusy(true);
    try { const q = await client.quote(pick!, useBag.getState().lines.map((l) => ({ set: l.set, quantity: l.quantity }))); setLast(q); setDiff(previewQuote(q)); }
    catch { setErr(true); } finally { setBusy(false); }
  };
  const done = () => { if (!pick) return; setStore(pick); r.canGoBack() ? r.back() : r.replace('/(tabs)'); };
  return <Screen>
    <Header title={tr('Choose your store')} onBack={cur ? () => r.back() : undefined} />
    <View style={{ padding: 20, gap: 14, flex: 1 }}>
      <H1 style={{ fontSize: 28, lineHeight: 30 }}>{tr('Where are you shopping?')}</H1>
      <Muted>{tr('Prices and stock are specific to each branch.')}</Muted>
      {(stores ?? []).map((s) => <Pressable key={s.slug} accessibilityRole="radio" accessibilityState={{ selected: pick === s.slug }} onPress={() => { setPick(s.slug); setDiff(null); }}>
        <Card style={{ borderWidth: 2, borderColor: pick === s.slug ? colors.selectedBorder : 'transparent', backgroundColor: pick === s.slug ? colors.selected : colors.well }}><T bold style={{ fontSize: 18 }}>{s.name}</T></Card></Pressable>)}
      {switching && diff ? <Card style={{ gap: 6 }}><T bold>Your bag at {stores?.find((x) => x.slug === pick)?.name}</T>{diff.length === 0 ? <Muted>Everything is available at the same prices.</Muted> : diff.map((c) => <Muted key={c.set}>{c.removed ? `Removed: ${c.name}` : `${c.name}: ${c.was === null ? '—' : formatMoney({ priceMinor: c.was, currency: 'USD' })} → ${c.now === null ? 'unavailable' : formatMoney({ priceMinor: c.now, currency: 'USD' })}`}</Muted>)}</Card> : null}
      <View style={{ flex: 1 }} />
      {switching && !diff ? <Button title="Review my bag at this store" loading={busy} onPress={review} /> :
        <Button title={switching && diff ? `Switch${diff.some((c) => c.removed) ? ` and remove ${diff.filter((c) => c.removed).length}` : ''}` : 'Use this store'} disabled={!pick} onPress={() => { if (switching) { useBag.getState().applyQuote(lastQuote!); useBag.setState({ store: pick }); } done(); }} />}
    </View>
  </Screen>;
}
