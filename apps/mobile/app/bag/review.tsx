import React, { useEffect, useState } from 'react';
import { tr } from '../../src/i18n';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatMoney } from '@brick/contracts';
import { client } from '../../src/data';
import { reservations, ReserveError, type ChangedLine } from '../../src/reservations';
import { useBag } from '../../src/state/bag';
import { keyFor, clearKey } from '../../src/state/reserveKey';
import { useSession } from '../../src/auth/session';
import { Banner, Button, Card, H2, Header, Muted, Screen, T } from '../../src/ui/kit';
import { STORE_NAMES } from '../../src/ui/format';

type Ln = { set: string; name: string; quantity: number; unit: number; currency: string; version: number };
const MESSAGES: Record<string, string> = {
  TOO_MANY_OPEN_RESERVATIONS: 'You already have open reservations. Collect or cancel one first.',
  RESERVATIONS_UNAVAILABLE: 'Reservations aren’t available at this store yet. Please visit us in store.',
  OFFLINE: 'You’re offline. Reconnect and try again. Your bag is safe.',
  UNAUTHORIZED: 'Please sign in again.', UNEXPECTED: 'Something went wrong. Please try again.', IDEMPOTENCY_KEY_REUSED: 'Something changed. Please review and try again.',
};

export default function Review() {
  const r = useRouter(); const { store, clear } = useBag(); const bag = useBag((s) => s.lines); const getAccess = useSession((s) => s.getAccess); const member = useSession((s) => s.member);
  const [lines, setLines] = useState<Ln[] | null>(null); const [note, setNote] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [changed, setChanged] = useState<ChangedLine[]>([]); const [loadErr, setLoadErr] = useState(false);
  // Reprice on entry: the reservation is made against these exact offer versions.
  const load = () => {
    if (!store) return; setLoadErr(false);
    client.quote(store, bag.map((l) => ({ set: l.set, quantity: l.quantity }))).then((q) => {
      const out: Ln[] = [];
      for (const l of bag) { const ql = q.lines.find((x) => x.set === l.set); const o = ql?.branch?.offer;
        if (!ql?.known || !ql.branch?.carried || ql.branch.stock.status === 'sold_out' || !o || o.priceMinor === null || o.freshness !== 'current') { setNote(`${l.name} can’t be reserved right now and was left out.`); continue; }
        out.push({ set: l.set, name: l.name, quantity: l.quantity, unit: o.priceMinor, currency: o.currency, version: o.version }); }
      setLines(out);
    }).catch(() => setLoadErr(true));
  };
  useEffect(load, []);
  if (!store || bag.length === 0) return <Screen><Header title={tr('Review pickup')} onBack={() => r.back()} /><View style={{ padding: 20 }}><H2>{tr('Your bag is empty')}</H2></View></Screen>;
  const total = (lines ?? []).reduce((a, l) => a + l.unit * l.quantity, 0);
  const reserve = async () => {
    if (busy || !lines?.length) return; setBusy(true); setNote(null); setChanged([]);
    const payload = lines.map((l) => ({ set: l.set, quantity: l.quantity, offerVersion: l.version }));
    try {
      const res = await reservations.create(await getAccess(), { store, lines: payload, key: keyFor(store, payload) });
      clearKey(); clear(); r.replace(`/reservation/${res.id}`);
    } catch (e) {
      if (e instanceof ReserveError) {
        if (e.code === 'QUOTE_CHANGED' || e.code === 'INSUFFICIENT_STOCK') { clearKey(); setChanged(e.lines); setNote(e.code === 'QUOTE_CHANGED' ? 'Some prices changed. Review the new prices and reserve again.' : 'Some sets aren’t available in that quantity any more.'); load(); }
        else { if (e.code !== 'OFFLINE') clearKey(); setNote(MESSAGES[e.code] ?? MESSAGES.UNEXPECTED!); } // offline keeps the key so a retry can't double-reserve
      } else setNote(MESSAGES.UNEXPECTED!);
    } finally { setBusy(false); }
  };
  return <Screen><Header title={tr('Review pickup')} onBack={() => r.back()} />
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Card><T bold style={{ fontSize: 18 }}>{STORE_NAMES[store] ?? store}</T><Muted>Pickup in store · pay at the counter</Muted></Card>
      {loadErr ? <><Banner tone="warn" text="Can’t check prices right now." /><Button title={tr('Retry')} kind="secondary" onPress={load} /></> : null}
      {(lines ?? []).map((l) => <View key={l.set} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><T style={{ flex: 1 }}>{l.quantity} × {l.name}</T><T bold>{formatMoney({ priceMinor: l.unit * l.quantity, currency: l.currency })}</T></View>)}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T bold style={{ fontSize: 18 }}>{tr('Subtotal')}</T><T bold style={{ fontSize: 18 }}>{lines ? formatMoney({ priceMinor: total, currency: lines[0]?.currency ?? 'USD' }) : '…'}</T></View>
      <Muted>We’ll hold these for you once the store confirms. You’ll get a notification when they’re ready, then show your private code at the counter. Holds that aren’t confirmed in about 2 hours are released.</Muted>
      <Muted>Reserving as {member?.phoneMasked}.</Muted>
      {note ? <Banner tone="warn" text={note} /> : null}
      {changed.map((c) => <Muted key={c.set}>Set {c.set}: {c.available !== undefined ? `only ${c.available} available` : c.reason === 'price_unavailable' ? 'price unavailable' : 'price or availability changed'}</Muted>)}
      <Button title={tr('Reserve')} onPress={reserve} loading={busy} disabled={!lines?.length} />
    </ScrollView></Screen>;
}
