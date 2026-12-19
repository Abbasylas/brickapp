import React from 'react';
import { tr } from '../../src/i18n';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors } from '@brick/tokens';
import { useLookup } from '../../src/state/lookup';
import { useBranch } from '../../src/state/branch';
import { useBag } from '../../src/state/bag';
import { NoMatch, reasonFromCode } from '../../src/ui/NoMatch';
import { Art, BranchCard, Button, Header, Label, Money, Muted, Screen, StockBadge, T, H2, Banner } from '../../src/ui/kit';
import { relTime, STORE_NAMES } from '../../src/ui/format';

export default function Result() {
  const r = useRouter(); const { gtin, set } = useLocalSearchParams<{ gtin?: string; set?: string }>();
  const store = useBranch((s) => s.store); const { state, retry } = useLookup(gtin ? 'gtin' : 'set', gtin ?? set, store);
  const add = useBag((s) => s.add); const [msg, setMsg] = React.useState<string | null>(null);
  if (state.status === 'loading') return <Screen><View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color={colors.red} accessibilityLabel="Checking price" /></View></Screen>;
  if (state.status === 'error') return <NoMatch reason={reasonFromCode(state.code)} onRetry={retry} storeName={STORE_NAMES[store ?? '']} />;
  const d = state.data, b = d.branch, o = b.offer, name = STORE_NAMES[store ?? ''] ?? '';
  if (d.status === 'not_carried') return <NoMatch reason="not_carried" storeName={name} />;
  const soldOut = b.stock.status === 'sold_out', noPrice = !o || o.priceMinor === null;
  const addToBag = () => {
    if (!store || !o || o.priceMinor === null) return;
    const res = add(store, { set: d.set, name: d.name, theme: d.theme, imageKey: d.imageKey, priceMinor: o.priceMinor, currency: o.currency });
    setMsg(res === 'added' ? 'Added to your bag.' : res === 'max' ? 'You have the maximum of 3 of this set.' : 'Your bag is for another store.');
  };
  return <Screen>
    <Header title={tr('Price check')} onBack={() => r.back()} />
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
      <BranchCard name={name} onChange={() => r.push('/stores')} />
      <Art k={d.imageKey} size={260} style={{ alignSelf: 'center' }} />
      <Label>{d.theme} · #{d.set}</Label>
      <H2>{d.name}</H2>
      <View style={{ backgroundColor: colors.pricePanel, borderRadius: 22, padding: 18, gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Money priceMinor={o?.priceMinor ?? null} currency={o?.currency ?? 'USD'} style={noPrice ? { fontSize: 24 } : undefined} /><StockBadge status={b.stock.status} /></View>
        <Muted>{name} · {o?.freshness === 'suppressed' ? 'Price not confirmed. Ask a team member.' : `Checked ${relTime(o?.observedAt ?? b.stock.observedAt)}`}</Muted>
      </View>
      {noPrice ? <Banner tone="warn" text="We can’t confirm this price right now. Please ask a team member." /> : null}
      <Button title={soldOut ? 'Sold out here' : 'Add to bag'} disabled={soldOut || noPrice} onPress={addToBag} />
      {msg ? <T accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{msg}</T> : null}
      <Button title={tr('View set details')} kind="secondary" onPress={() => r.push(`/set/${d.set}`)} />
      <Button title={tr('Scan another')} kind="secondary" onPress={() => r.replace('/scan')} />
    </ScrollView>
  </Screen>;
}
