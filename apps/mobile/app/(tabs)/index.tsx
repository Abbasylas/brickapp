import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { colors, fonts } from '@brick/tokens';
import { useBranch } from '../../src/state/branch';
import { useBag } from '../../src/state/bag';
import { Art, Button, H2, Label, Muted, Screen, T } from '../../src/ui/kit';
import { Text } from 'react-native';
import { client, type SetSummary } from '../../src/data';

const NAMES: Record<string, string> = { dbayeh: 'ABC Dbayeh', achrafieh: 'ABC Achrafieh', verdun: 'ABC Verdun' };
export default function Home() {
  const r = useRouter(); const store = useBranch((s) => s.store); const bag = useBag((s) => s.lines.reduce((a, l) => a + l.quantity, 0));
  const [items, setItems] = React.useState<SetSummary[]>([]);
  React.useEffect(() => {
    if (!store) return; const ac = new AbortController();
    client.search({ store, sort: 'newest' }, ac.signal).then((x) => !ac.signal.aborted && setItems(x.items)).catch(() => { /* home stays usable without the feature panel */ });
    return () => ac.abort();
  }, [store]);
  const hero = items[0], shelf = items.slice(1, 3);
  return <Screen><ScrollView contentContainerStyle={{ padding: 20, gap: 18 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Image source={require('../../assets/brand/logo.png')} style={{ width: 118, height: 46 }} contentFit="contain" accessibilityLabel="Brick Store" accessibilityRole="header" />
      <Pressable accessibilityRole="button" accessibilityLabel="Wishlist" onPress={() => r.push('/wishlist')} style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center' }}><T bold style={{ fontSize: 22, color: colors.red }}>♡</T></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Bag, ${bag} items`} onPress={() => r.push('/bag')} style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' }}><T bold>Bag{bag ? ` (${bag})` : ''}</T></Pressable>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Change store" onPress={() => r.push('/stores')} style={{ minHeight: 48, justifyContent: 'center' }}><T bold style={{ fontSize: 17 }}>{NAMES[store ?? ''] ?? 'Choose store'} ⌄</T></Pressable>
    <Pressable accessibilityRole="button" onPress={() => r.push('/scan/manual?mode=set')} style={{ backgroundColor: colors.well, borderRadius: 14, minHeight: 52, justifyContent: 'center', paddingHorizontal: 16 }}><Muted style={{ fontSize: 15 }}>{'Search name, theme or set number'}</Muted></Pressable>
    {hero ? <View style={{ backgroundColor: colors.yellow, borderRadius: 22, padding: 20, gap: 12 }}>
      <Label style={{ color: colors.ink }}>{hero.theme}  /  {hero.set}</Label>
      <Text style={{ fontFamily: fonts.display, fontSize: 42, lineHeight: 39, color: colors.ink }}>{hero.name.toUpperCase()}</Text>
      <Art k={hero.imageKey} size={150} style={{ alignSelf: 'center', borderRadius: 75, backgroundColor: colors.white }} />
      <Button kind="dark" title={'View set →'} onPress={() => r.push(`/set/${hero.set}`)} />
    </View> : null}
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><H2>{'On the shelf'}</H2></View>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {shelf.map((s) => <Pressable key={s.set} accessibilityRole="button" accessibilityLabel={`${s.name}, set ${s.set}`} style={{ flex: 1, gap: 4 }} onPress={() => r.push(`/set/${s.set}`)}>
        <Art k={s.imageKey} size={150} style={{ width: '100%' }} /><Muted>{s.theme} · #{s.set}</Muted><T bold style={{ fontSize: 17 }}>{s.name}</T>
      </Pressable>)}
    </View>
  </ScrollView></Screen>;
}
