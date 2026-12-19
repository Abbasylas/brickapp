import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { client, type Store } from '../src/data';
import { useBranch } from '../src/state/branch';
import { useBag } from '../src/state/bag';
import { Button, Card, H1, Header, Muted, Screen, T, Banner } from '../src/ui/kit';
import { NoMatch } from '../src/ui/NoMatch';
import { colors } from '@brick/tokens';

export default function Stores() {
  const r = useRouter(); const cur = useBranch((s) => s.store); const setStore = useBranch((s) => s.setStore);
  const bagCount = useBag((s) => s.lines.length); const bagStore = useBag((s) => s.store);
  const [stores, setStores] = useState<Store[] | null>(null); const [err, setErr] = useState(false); const [pick, setPick] = useState<string | null>(cur);
  const load = () => { setErr(false); client.stores().then(setStores).catch(() => setErr(true)); };
  useEffect(load, []);
  if (err) return <NoMatch reason="offline" onRetry={load} />;
  const done = () => { if (!pick) return; setStore(pick); r.canGoBack() ? r.back() : r.replace('/(tabs)'); };
  return <Screen>
    <Header title="Choose your store" onBack={cur ? () => r.back() : undefined} />
    <View style={{ padding: 20, gap: 14, flex: 1 }}>
      <H1 style={{ fontSize: 28, lineHeight: 30 }}>Where are you shopping?</H1>
      <Muted>Prices and stock are specific to each branch.</Muted>
      {(stores ?? []).map((s) => <Pressable key={s.slug} accessibilityRole="radio" accessibilityState={{ selected: pick === s.slug }} onPress={() => setPick(s.slug)}>
        <Card style={{ borderWidth: 2, borderColor: pick === s.slug ? colors.selectedBorder : 'transparent', backgroundColor: pick === s.slug ? colors.selected : colors.well }}><T bold style={{ fontSize: 18 }}>{s.name}</T></Card></Pressable>)}
      {bagCount > 0 && pick && bagStore && pick !== bagStore ? <Banner tone="warn" text="Your bag belongs to another store. Switching will clear it." /> : null}
      <View style={{ flex: 1 }} />
      <Button title="Use this store" disabled={!pick} onPress={() => { if (bagStore && pick && pick !== bagStore) useBag.getState().clear(); done(); }} />
    </View>
  </Screen>;
}
