import React, { useEffect, useState } from 'react';
import { tr } from '../src/i18n';
import { ScrollView, View, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { formatMoney } from '@brick/contracts';
import { colors } from '@brick/tokens';
import { client, type SetSummary } from '../src/data';
import { useBranch } from '../src/state/branch';
import { useWishlist } from '../src/state/wishlist';
import { Art, Button, H2, Header, Muted, Screen, StockBadge, T } from '../src/ui/kit';

export default function Wishlist() {
  const r = useRouter(); const store = useBranch((s) => s.store); const { sets, toggle } = useWishlist(); const [rows, setRows] = useState<SetSummary[] | null>(null);
  useEffect(() => { if (!store) return; const ac = new AbortController(); client.search({ store }, ac.signal).then((x) => setRows(x.items)).catch(() => setRows([])); return () => ac.abort(); }, [store]);
  const mine = (rows ?? []).filter((x) => sets.includes(x.set));
  return <Screen><Header title={tr('Wishlist')} onBack={() => r.back()} />
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      {sets.length === 0 ? <><H2>Nothing saved yet</H2><Muted>Tap the heart on a set to keep it here. Your list stays on this phone until you join Brick Club.</Muted><Button title="Browse the shop" onPress={() => r.replace('/(tabs)/shop')} /></> :
      mine.map((s) => <Pressable key={s.set} onPress={() => r.push(`/set/${s.set}`)} accessibilityRole="button" style={{ flexDirection: 'row', gap: 12, backgroundColor: colors.well, borderRadius: 19, padding: 12, alignItems: 'center' }}>
        <Art k={s.imageKey} size={80} /><View style={{ flex: 1, gap: 2 }}><T bold>{s.name}</T><T>{s.branch.offer?.priceMinor == null ? 'Price unavailable' : formatMoney({ priceMinor: s.branch.offer.priceMinor, currency: s.branch.offer.currency })}</T>{s.branch.carried ? <StockBadge status={s.branch.stock.status} /> : <Muted>Not carried here</Muted>}</View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${s.name} from wishlist`} onPress={() => toggle(s.set)} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T style={{ fontSize: 24, color: colors.red }}>♥</T></Pressable>
      </Pressable>)}
    </ScrollView></Screen>;
}
