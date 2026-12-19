import React from 'react';
import { tr } from '../../src/i18n';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatMoney } from '@brick/contracts';
import { colors } from '@brick/tokens';
import { useLookup } from '../../src/state/lookup';
import { useBranch } from '../../src/state/branch';
import { useBag } from '../../src/state/bag';
import { NoMatch, reasonFromCode } from '../../src/ui/NoMatch';
import { Art, Button, Card, H2, Header, Label, Money, Muted, Screen, StockBadge, T } from '../../src/ui/kit';
import { STORE_NAMES } from '../../src/ui/format';
import { useWishlist } from '../../src/state/wishlist';
import { Pressable } from 'react-native';
import { memberCall, memberApiAvailable } from '../../src/member/api';
import { useSession } from '../../src/auth/session';
import type { SetDetail } from '../../src/data/types';

export default function SetDetails() {
  const r = useRouter(); const { number } = useLocalSearchParams<{ number: string }>(); const store = useBranch((s) => s.store);
  const { state, retry } = useLookup('set', number, store); const add = useBag((s) => s.add); const wish = useWishlist(); const member = useSession((x) => x.status === 'member'); const [alertOn, setAlertOn] = React.useState(false); const [alertMsg, setAlertMsg] = React.useState<string | null>(null);
  React.useEffect(() => { if (member && memberApiAvailable && store && number) memberCall<{ items: { store: string; set: string }[] }>('GET', '/v1/me/alerts').then((x) => setAlertOn(x.items.some((a) => a.store === store && a.set === number))).catch(() => {}); }, [member, store, number]);
  const toggleAlert = async () => {
    if (!member) return r.push({ pathname: '/join', params: { returnTo: `/set/${number}` } });
    if (!memberApiAvailable) return setAlertMsg('Alerts need the live server.');
    try { if (alertOn) await memberCall('DELETE', `/v1/me/alerts?store=${store}&set=${number}`); else await memberCall('PUT', '/v1/me/alerts', { store, set: number }); setAlertOn(!alertOn); setAlertMsg(alertOn ? 'Alert removed.' : 'We’ll tell you when it’s back in stock here.'); } catch { setAlertMsg('Couldn’t update the alert.'); }
  };
  if (state.status === 'loading') return <Screen><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color={colors.red} /></View></Screen>;
  if (state.status === 'error') return <NoMatch reason={reasonFromCode(state.code)} onRetry={retry} storeName={STORE_NAMES[store ?? '']} />;
  const d = state.data, o = d.branch.offer, ex = { pieces: (d as Partial<SetDetail>).pieces ?? null, minAge: (d as Partial<SetDetail>).minAge ?? null };
  const canAdd = d.branch.carried && d.branch.stock.status !== 'sold_out' && o?.priceMinor != null;
  return <Screen><Header title={tr('Set details')} onBack={() => r.back()} right={<Pressable accessibilityRole="button" accessibilityLabel={wish.has(d.set) ? 'Remove from wishlist' : 'Save to wishlist'} onPress={() => wish.toggle(d.set)} style={{ minHeight: 48, justifyContent: 'center' }}><T style={{ fontSize: 24, color: colors.red }}>{wish.has(d.set) ? '♥' : '♡'}</T></Pressable>} />
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <Art k={d.imageKey} size={280} style={{ alignSelf: 'center' }} />
      <Label>{d.theme} · #{d.set}</Label><H2>{d.name}</H2>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Card style={{ flex: 1 }}><Muted>Pieces</Muted><T bold style={{ fontSize: 22 }}>{ex.pieces ?? '—'}</T></Card>
        <Card style={{ flex: 1 }}><Muted>Ages</Muted><T bold style={{ fontSize: 22 }}>{ex.minAge ? `${ex.minAge}+` : '—'}</T></Card>
      </View>
      <Money priceMinor={o?.priceMinor ?? null} currency={o?.currency ?? 'USD'} style={{ fontSize: o?.priceMinor == null ? 22 : 32 }} />
      <H2 style={{ fontSize: 19 }}>Availability by store</H2>
      {d.stores.map((s) => <Card key={s.store} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}><T bold>{s.name}</T><Muted>{!s.branch.carried ? 'Not carried' : s.branch.offer?.priceMinor == null ? 'Price unavailable' : formatMoney({ priceMinor: s.branch.offer.priceMinor, currency: s.branch.offer.currency })}</Muted></View>
        {s.branch.carried ? <StockBadge status={s.branch.stock.status} /> : null}
      </Card>)}
      {d.branch.stock.status === 'sold_out' || !d.branch.carried ? <><Button title={alertOn ? 'Stop restock alert' : 'Alert me when back in stock'} kind="secondary" onPress={toggleAlert} />{alertMsg ? <T accessibilityLiveRegion="polite">{alertMsg}</T> : null}</> : null}
      <Button title={tr('Add to bag')} disabled={!canAdd} onPress={() => { if (store && o?.priceMinor != null) add(store, { set: d.set, name: d.name, theme: d.theme, imageKey: d.imageKey, priceMinor: o.priceMinor, currency: o.currency }); r.push('/bag'); }} />
    </ScrollView></Screen>;
}
