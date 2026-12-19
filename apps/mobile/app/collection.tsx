import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts } from '@brick/tokens';
import { memberCall, memberApiAvailable } from '../src/member/api';
import { useSession } from '../src/auth/session';
import { client } from '../src/data';
import { useBranch } from '../src/state/branch';
import { useLocalBuilds } from '../src/state/localBuilds';
import { Art, Banner, Button, Card, H2, Header, Muted, Screen, T } from '../src/ui/kit';

type Build = { id: string; set: string; name: string; imageKey: string | null; status: string; currentBag: number; totalBags: number };
const Step = ({ label, onPress, off }: { label: string; onPress: () => void; off?: boolean }) => <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={onPress} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T bold style={{ fontSize: 24, opacity: off ? 0.3 : 1 }}>{label.startsWith('Next') || label.startsWith('More') ? '+' : '−'}</T></Pressable>;

export default function Collection() {
  const r = useRouter(); const member = useSession((s) => s.status === 'member'); const local = useLocalBuilds(); const store = useBranch((x) => x.store); const [rows, setRows] = useState<Build[] | null>(null); const [err, setErr] = useState<string | null>(null); const [set, setSet] = useState(''); const [bags, setBags] = useState('');
  const load = useCallback(() => memberCall<{ items: Build[] }>('GET', '/v1/me/builds').then((x) => { setRows(x.items); setErr(null); }).catch(() => setErr('Can’t load your collection right now.')), []);
  useEffect(() => { if (member && memberApiAvailable) load(); }, [member, load]);
  const patch = async (b: Build, p: object) => { if (!member) { local.patch(b.id, p as { currentBag?: number; status?: 'complete' }); return; } try { const nb = await memberCall<Build>('PATCH', `/v1/me/builds/${b.id}`, p); setRows((x) => (x ?? []).map((y) => (y.id === b.id ? nb : y))); setErr(null); } catch { setErr('Couldn’t save that change.'); } };
  const add = async () => { if (!member) { try { const d = await client.lookupBySet(store ?? 'dbayeh', set); if (local.add({ set: d.set, name: d.name, imageKey: d.imageKey, totalBags: Number(bags) || 1 }) === 'duplicate') setErr('That set is already on your shelf.'); else { setErr(null); setSet(''); setBags(''); } } catch { setErr('We don’t know that set number.'); } return; } try { await memberCall('POST', '/v1/me/builds', { set, totalBags: Number(bags) || 1, currentBag: 0 }); setSet(''); setBags(''); load(); } catch (e) { setErr((e as { code?: string }).code === 'SET_UNKNOWN' ? 'We don’t know that set number.' : 'Couldn’t add that set.'); } };
  if (member && !memberApiAvailable) return <Screen><Header title={'Collection'} onBack={() => r.back()} /><View style={{ padding: 20 }}><Banner text="Collection needs the live server. It isn’t available in the offline demo." /></View></Screen>;
  const list: Build[] = member ? rows ?? [] : local.items;
  return <Screen><Header title={'Collection'} onBack={() => r.back()} /><ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
    {err ? <Banner tone="warn" text={err} /> : null}
    <Card style={{ gap: 8 }}><T bold>Add a set you own</T><Muted>Scanning a box never marks it as bought. You add it yourself.</Muted>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput accessibilityLabel="Set number" placeholder="Set number" value={set} onChangeText={(x) => setSet(x.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={12} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 14, minHeight: 52, paddingHorizontal: 14, fontSize: 16, fontFamily: fonts.body }} />
        <TextInput accessibilityLabel="Number of bags" placeholder="Bags" value={bags} onChangeText={(x) => setBags(x.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={2} style={{ width: 80, backgroundColor: '#fff', borderRadius: 14, minHeight: 52, paddingHorizontal: 14, fontSize: 16, fontFamily: fonts.body }} />
      </View><Button title="Add to collection" disabled={set.length < 3} onPress={add} /></Card>
    {!member ? <Banner text="Saved on this phone. Join Brick Club to keep it across devices." /> : null}
    {list.length === 0 && (member ? rows : true) ? <Muted>Nothing here yet.</Muted> : null}
    {list.map((b) => <Card key={b.id} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Art k={b.imageKey} size={64} style={{ backgroundColor: '#fff' }} /><View style={{ flex: 1 }}><T bold>{b.name}</T><Muted>#{b.set} · {b.status === 'complete' ? 'Complete' : 'Building'}</Muted></View></View>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`Bag ${b.currentBag} of ${b.totalBags}`} accessibilityValue={{ min: 0, max: b.totalBags, now: b.currentBag }} style={{ height: 10, borderRadius: 5, backgroundColor: '#fff' }}><View style={{ width: `${(b.currentBag / b.totalBags) * 100}%`, height: 10, borderRadius: 5, backgroundColor: colors.green }} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><Step label="Previous bag" off={b.currentBag <= 0} onPress={() => patch(b, { currentBag: b.currentBag - 1 })} /><T bold>Bag {b.currentBag} / {b.totalBags}</T><Step label="Next bag" off={b.currentBag >= b.totalBags} onPress={() => patch(b, { currentBag: b.currentBag + 1 })} /></View>
        {b.status !== 'complete' ? <Pressable accessibilityRole="button" onPress={() => patch(b, { status: 'complete' })} style={{ minHeight: 48, justifyContent: 'center' }}><T bold style={{ color: colors.red }}>Mark complete</T></Pressable> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${b.name}`} onPress={async () => { if (!member) { local.remove(b.id); return; } await memberCall('DELETE', `/v1/me/builds/${b.id}`).catch(() => setErr('Couldn’t remove it.')); load(); }} style={{ minHeight: 48, justifyContent: 'center' }}><Muted>{'Remove'}</Muted></Pressable>
    </Card>)}
  </ScrollView></Screen>;
}
