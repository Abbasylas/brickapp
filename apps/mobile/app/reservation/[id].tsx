import React, { useCallback, useEffect, useState } from 'react';
import { tr } from '../../src/i18n';
import { Alert, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatMoney } from '@brick/contracts';
import { colors, fonts } from '@brick/tokens';
import { reservations, type Reservation, type ResStatus } from '../../src/reservations';
import { useSession } from '../../src/auth/session';
import { Art, Banner, Button, Card, H2, Header, Muted, Screen, T } from '../../src/ui/kit';

export const HEAD: Record<ResStatus, { title: string; body: string; art: string }> = {
  pending: { title: 'Request sent', body: 'The store is checking your request. We’ll let you know as soon as it’s confirmed.', art: 'robot' },
  ready: { title: 'Ready to collect', body: 'Show this private code at the counter and pay in store.', art: 'trophy' },
  declined: { title: 'Couldn’t hold this one', body: 'The store couldn’t hold these sets. Nothing was charged.', art: 'robot' },
  cancelled: { title: 'Cancelled', body: 'This reservation was cancelled and the sets were released.', art: 'robot' },
  collected: { title: 'Collected', body: 'Thanks for picking these up. Enjoy the build!', art: 'trophy' },
  expired: { title: 'Expired', body: 'The hold ran out and the sets were released. You can reserve again if they’re still available.', art: 'robot' },
};
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Beirut', weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export default function ReservationScreen() {
  const r = useRouter(); const { id } = useLocalSearchParams<{ id: string }>(); const getAccess = useSession((s) => s.getAccess);
  const [res, setRes] = useState<Reservation | null>(null); const [err, setErr] = useState(false); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setRes(await reservations.get(await getAccess(), id!)); setErr(false); } catch { setErr(true); } }, [id, getAccess]);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]); // pending/ready change without the app being open: refresh while visible
  const cancel = () => Alert.alert('Cancel this reservation?', 'The sets will be released.', [{ text: 'Keep it', style: 'cancel' }, { text: 'Cancel reservation', style: 'destructive', onPress: async () => { setBusy(true); try { setRes(await reservations.cancel(await getAccess(), id!)); } catch { setErr(true); } finally { setBusy(false); } } }]);
  const h = res ? HEAD[res.status] : null;
  return <Screen><Header title={res?.ref ?? 'Reservation'} onBack={() => (r.canGoBack() ? r.back() : r.replace('/(tabs)'))} />
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      {err && !res ? <><Banner tone="warn" text="Can’t load this reservation right now." /><Button title={tr('Retry')} onPress={load} /></> : null}
      {res && h ? <>
        <View style={{ backgroundColor: res.status === 'ready' ? colors.yellow : colors.well, borderRadius: 22, padding: 20, gap: 10, alignItems: 'center' }}>
          <Art k={h.art} size={110} style={{ backgroundColor: '#fff' }} />
          <H2 style={{ textAlign: 'center' }}>{h.title}</H2>
          <T style={{ textAlign: 'center' }}>{h.body}</T>
          {res.pickupCode ? <T bold accessibilityLabel={`Pickup code ${res.pickupCode.split('').join(' ')}`} style={{ fontSize: 40, letterSpacing: 6, fontFamily: fonts.bold, writingDirection: 'ltr' }}>{res.pickupCode}</T> : null}
          {res.status === 'ready' && res.collectBy ? <Muted>Collect by {when(res.collectBy)}</Muted> : null}
          {res.status === 'pending' && res.pendingExpiresAt ? <Muted>We’ll confirm by about {when(res.pendingExpiresAt)}</Muted> : null}
        </View>
        {err ? <Banner tone="warn" text="Couldn’t refresh. Showing the last update." /> : null}
        <Card style={{ gap: 6 }}><T bold>{res.store.name}</T>{res.lines.map((l) => <View key={l.set} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{l.quantity} × {l.name}</T><T>{formatMoney({ priceMinor: l.unit.priceMinor * l.quantity, currency: l.unit.currency })}</T></View>)}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T bold>{tr('Subtotal')}</T><T bold>{formatMoney(res.subtotal)}</T></View><Muted>Pay at the store.</Muted></Card>
        {res.status === 'pending' || res.status === 'ready' ? <Button title={tr('Cancel reservation')} kind="secondary" loading={busy} onPress={cancel} /> : <Button title="Back to shop" onPress={() => r.replace('/(tabs)/shop')} />}
      </> : null}
    </ScrollView></Screen>;
}
