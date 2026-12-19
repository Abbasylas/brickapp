import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { formatMoney } from '@brick/contracts';
import { reservations, type Reservation } from '../src/reservations';
import { useSession } from '../src/auth/session';
import { Banner, Card, H2, Header, Muted, Screen, T } from '../src/ui/kit';
import { HEAD } from './reservation/[id]';

export default function Reservations() {
  const r = useRouter(); const getAccess = useSession((s) => s.getAccess); const [rows, setRows] = useState<Reservation[] | null>(null); const [err, setErr] = useState(false);
  useEffect(() => { getAccess().then((t) => reservations.list(t)).then(setRows).catch(() => setErr(true)); }, [getAccess]);
  return <Screen><Header title={'Reservations'} onBack={() => r.back()} /><ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
    {err ? <Banner tone="warn" text="Can’t load your reservations right now." /> : null}
    {rows && rows.length === 0 ? <><H2>No reservations yet</H2><Muted>Reserve a set from your bag and it shows up here.</Muted></> : null}
    {(rows ?? []).map((x) => <Pressable key={x.id} accessibilityRole="button" onPress={() => r.push(`/reservation/${x.id}`)}><Card style={{ gap: 4 }}><T bold>{x.ref} · {HEAD[x.status].title}</T><Muted>{x.store.name} · {(() => { const n = x.lines.reduce((a, l) => a + l.quantity, 0); return `${n} ${n === 1 ? 'item' : 'items'}`; })()} · {formatMoney(x.subtotal)}</Muted></Card></Pressable>)}
  </ScrollView></Screen>;
}
