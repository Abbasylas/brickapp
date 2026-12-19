import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatMoney } from '@brick/contracts';
import { useBag, MAX_PER_SET } from '../src/state/bag';
import { Art, Button, Card, H2, Header, Muted, Screen, T, Banner } from '../src/ui/kit';
import { STORE_NAMES } from '../src/ui/format';

export default function Bag() {
  const r = useRouter(); const { lines, store, setQty, remove } = useBag();
  const known = lines.filter((l) => l.priceMinor !== null);
  const cur = lines[0]?.currency ?? 'USD'; const total = known.reduce((a, l) => a + l.priceMinor! * l.quantity, 0);
  return <Screen><Header title="Bag" onBack={() => r.back()} />
    {lines.length === 0 ? <View style={{ padding: 20, gap: 14 }}><H2>Your bag is empty</H2><Muted>Scan a box to check this store’s price, then add it here.</Muted><Button title="Scan a barcode" onPress={() => r.push('/scan')} /></View> :
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Muted>Pickup at {STORE_NAMES[store ?? ''] ?? 'your store'} · pay at the counter</Muted>
      {lines.map((l) => <Card key={l.set} style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Art k={l.imageKey} size={72} />
          <View style={{ flex: 1 }}><T bold>{l.name}</T><Muted>#{l.set}</Muted><T bold>{l.priceMinor === null ? 'Price unavailable' : formatMoney({ priceMinor: l.priceMinor, currency: l.currency })}</T></View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${l.name}`} disabled={l.quantity <= 1} onPress={() => setQty(l.set, l.quantity - 1)} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T bold style={{ fontSize: 24, opacity: l.quantity <= 1 ? 0.3 : 1 }}>−</T></Pressable>
            <T bold accessibilityLabel={`Quantity ${l.quantity}`} style={{ minWidth: 24, textAlign: 'center', fontSize: 18 }}>{l.quantity}</T>
            <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${l.name}`} disabled={l.quantity >= MAX_PER_SET} onPress={() => setQty(l.set, l.quantity + 1)} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T bold style={{ fontSize: 24, opacity: l.quantity >= MAX_PER_SET ? 0.3 : 1 }}>+</T></Pressable>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${l.name}`} onPress={() => remove(l.set)} style={{ minHeight: 48, justifyContent: 'center' }}><T bold style={{ color: '#DB251E' }}>Remove</T></Pressable>
        </View>
      </Card>)}
      <Muted>Max {MAX_PER_SET} per set. Prices are rechecked when you reserve.</Muted>
      {known.length < lines.length ? <Banner tone="warn" text="Some prices are unavailable and aren’t in the total." /> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T bold style={{ fontSize: 18 }}>Subtotal</T><T bold style={{ fontSize: 18 }}>{formatMoney({ priceMinor: total, currency: cur })}</T></View>
      <Button title="Reserve for pickup" disabled onPress={() => {}} />
      <Muted>Reservations open with Brick Club sign-in (coming in the next milestone).</Muted>
    </ScrollView>}
  </Screen>;
}
