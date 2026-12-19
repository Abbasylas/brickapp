import React, { useEffect, useState } from 'react';
import { tr } from '../../src/i18n';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatMoney } from '@brick/contracts';
import { colors, fonts } from '@brick/tokens';
import { client, ClientError, type SetSummary } from '../../src/data';
import { useBranch } from '../../src/state/branch';
import { useFilters, activeCount } from '../../src/state/shopFilters';
import { useWishlist } from '../../src/state/wishlist';
import { Art, Button, H2, Muted, Screen, StockBadge, T } from '../../src/ui/kit';
import { NoMatch, reasonFromCode } from '../../src/ui/NoMatch';

const THEMES = ['Technic', 'NINJAGO', 'Art', 'Harry Potter'];
const BUDGETS: [string, number][] = [['Under $100', 10000], ['Under $200', 20000]];
const Chip = ({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', backgroundColor: on ? colors.chipDark : colors.well }}><T bold style={{ color: on ? '#fff' : colors.ink, fontSize: 14 }}>{label}</T></Pressable>;

export default function Shop() {
  const r = useRouter(); const store = useBranch((s) => s.store); const { f, set, clear } = useFilters(); const wish = useWishlist();
  const [q, setQ] = useState(f.q ?? ''); const [items, setItems] = useState<SetSummary[] | null>(null); const [err, setErr] = useState<ClientError['code'] | null>(null); const [n, setN] = useState(0);
  useEffect(() => { const t = setTimeout(() => set({ q: q.trim() || undefined }), 250); return () => clearTimeout(t); }, [q, set]);
  useEffect(() => {
    if (!store) return; const ac = new AbortController(); setErr(null);
    client.search({ store, ...f }, ac.signal).then((x) => !ac.signal.aborted && setItems(x.items)).catch((e) => { if ((e as Error).name !== 'AbortError') setErr(e instanceof ClientError ? e.code : 'UNEXPECTED'); });
    return () => ac.abort();
  }, [store, f, n]);
  if (err) return <NoMatch reason={reasonFromCode(err) === 'unknown' ? 'unexpected' : reasonFromCode(err)} onRetry={() => setN(n + 1)} />;
  const filtered = activeCount(f) + (f.q ? 1 : 0) > 0;
  return <Screen>
    <View style={{ padding: 20, gap: 12 }}>
      <H2>{tr('Shop')}</H2>
      <TextInput accessibilityLabel="Search name, theme or set number" placeholder="Search name, theme or set number" value={q} onChangeText={setQ} returnKeyType="search" maxLength={80}
        style={{ backgroundColor: colors.well, borderRadius: 14, minHeight: 52, paddingHorizontal: 16, fontSize: 15, fontFamily: fonts.body, color: colors.ink }} />
      <FlatList horizontal showsHorizontalScrollIndicator={false} data={THEMES} keyExtractor={(x) => x} contentContainerStyle={{ gap: 8 }} renderItem={({ item }) => <Chip label={item} on={f.theme === item} onPress={() => set({ theme: f.theme === item ? undefined : item })} />} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {BUDGETS.map(([l, v]) => <Chip key={l} label={l} on={f.maxPriceMinor === v} onPress={() => set({ maxPriceMinor: f.maxPriceMinor === v ? undefined : v })} />)}
        <Chip label="In stock here" on={!!f.available} onPress={() => set({ available: f.available ? undefined : true })} />
        <Chip label="Price ↑" on={f.sort === 'price_asc'} onPress={() => set({ sort: f.sort === 'price_asc' ? undefined : 'price_asc' })} />
        <Chip label="Price ↓" on={f.sort === 'price_desc'} onPress={() => set({ sort: f.sort === 'price_desc' ? undefined : 'price_desc' })} />
      </View>
    </View>
    <FlatList data={items ?? []} keyExtractor={(x) => x.set} contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingBottom: 24 }}
      ListEmptyComponent={items ? (<View style={{ gap: 12, paddingTop: 20 }}><H2 style={{ fontSize: 19 }}>{tr('Nothing matches')}</H2><Muted>Try a different word, or remove a filter.</Muted>{filtered ? <Button title={tr('Clear filters')} kind="secondary" onPress={() => { clear(); setQ(''); }} /> : null}</View>) : undefined}
      renderItem={({ item: s }) => { const o = s.branch.offer; return <Pressable accessibilityRole="button" accessibilityLabel={`${s.name}, ${o?.priceMinor == null ? 'price unavailable' : formatMoney({ priceMinor: o.priceMinor, currency: o.currency })}`} onPress={() => r.push(`/set/${s.set}`)} style={{ flexDirection: 'row', gap: 14, backgroundColor: colors.well, borderRadius: 19, padding: 12, alignItems: 'center' }}>
        <Art k={s.imageKey} size={92} style={{ backgroundColor: '#fff' }} />
        <View style={{ flex: 1, gap: 2 }}><Muted>{s.theme} · #{s.set}</Muted><T bold style={{ fontSize: 16 }}>{s.name}</T><T bold>{o?.priceMinor == null ? 'Price unavailable' : formatMoney({ priceMinor: o.priceMinor, currency: o.currency })}</T>{s.branch.carried ? <StockBadge status={s.branch.stock.status} /> : <Muted>Not carried here</Muted>}</View>
        <Pressable accessibilityRole="button" accessibilityLabel={wish.has(s.set) ? 'Remove from wishlist' : 'Save to wishlist'} accessibilityState={{ selected: wish.has(s.set) }} onPress={() => wish.toggle(s.set)} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T style={{ fontSize: 24, color: colors.red }}>{wish.has(s.set) ? '♥' : '♡'}</T></Pressable>
      </Pressable>; }} />
  </Screen>;
}
