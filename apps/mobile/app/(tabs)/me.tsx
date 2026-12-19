import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts } from '@brick/tokens';
import { authClient } from '../../src/auth';
import { useSession } from '../../src/auth/session';
import { useWishlist } from '../../src/state/wishlist';
import { useBranch } from '../../src/state/branch';
import { useLang, isRTL, tr } from '../../src/i18n';
import { Art, Button, Card, H2, Muted, Screen, T } from '../../src/ui/kit';
import { STORE_NAMES } from '../../src/ui/format';

const Row = ({ label, onPress, value }: { label: string; onPress: () => void; value?: string }) => <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.hairline }}><T bold style={{ fontSize: 16 }}>{label}</T><Muted>{value ?? '›'}</Muted></Pressable>;

const LangRow = () => {
  const { lang, setLang } = useLang(); const [needsRestart, setNeeds] = useState(false);
  return <View style={{ gap: 6 }}><Row label={tr('Language')} value={lang === 'ar' ? 'العربية' : 'English'} onPress={() => { const n = lang === 'ar' ? 'en' : 'ar'; setLang(n); setNeeds((n === 'ar') !== isRTL()); }} />
    {needsRestart ? <Muted accessibilityLiveRegion="polite">Restart the app to apply the new language and text direction. · أعد تشغيل التطبيق لتطبيق اللغة.</Muted> : null}</View>;
};
export default function Me() {
  const r = useRouter(); const { status, member, signOut, getAccess, setMember } = useSession(); const wishes = useWishlist((s) => s.sets.length); const store = useBranch((s) => s.store);
  const [name, setName] = useState(member?.displayName ?? ''); const [err, setErr] = useState<string | null>(null);
  useEffect(() => setName(member?.displayName ?? ''), [member?.displayName]);
  const save = async (p: { displayName?: string | null; marketingConsent?: boolean }) => { try { setMember(await authClient.updateMe(await getAccess(), p)); setErr(null); } catch { setErr('Couldn’t save. Try again.'); } };
  if (status !== 'member' || !member) return <Screen><ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
    <H2>My Brick Club</H2>
    <Card style={{ gap: 12, backgroundColor: colors.yellow }}><Art k="trophy" size={96} style={{ alignSelf: 'center', backgroundColor: '#fff' }} /><T bold style={{ fontSize: 20 }}>{tr('Join Brick Club')}</T><T>Reserve sets for pickup, sync your wishlist and earn XP in Brick Match. It’s free.</T><Button kind="dark" title="Join with your phone" onPress={() => r.push('/join')} /></Card>
    <Row label="Wishlist" value={String(wishes)} onPress={() => r.push('/wishlist')} />
    <Row label="Collection" onPress={() => r.push('/collection')} />
    <Row label="Store" value={STORE_NAMES[store ?? ''] ?? 'Choose'} onPress={() => r.push('/stores')} /><LangRow />
  </ScrollView></Screen>;
  return <Screen><ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
    <H2>{member.displayName ? `Hi, ${member.displayName}` : 'Hi, builder'}</H2>
    <Muted style={{ writingDirection: 'ltr', textAlign: 'left' }}>{member.phoneMasked}</Muted>
    <Row label="Wishlist" value={String(wishes)} onPress={() => r.push('/wishlist')} />
    <Row label="Collection" onPress={() => r.push('/collection')} />
    <Row label="Reservations" onPress={() => r.push('/reservations')} />
    <Row label="Store" value={STORE_NAMES[store ?? ''] ?? 'Choose'} onPress={() => r.push('/stores')} />
    <LangRow />
    <T bold>Display name (optional)</T>
    <TextInput accessibilityLabel="Display name" value={name} onChangeText={setName} onEndEditing={() => save({ displayName: name.trim() || null })} maxLength={40} style={{ backgroundColor: colors.well, borderRadius: 14, minHeight: 52, paddingHorizontal: 16, fontSize: 16, fontFamily: fonts.body, color: colors.ink }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><View style={{ flex: 1 }}><T bold>Offers and news</T><Muted>Off unless you turn it on. Pickup updates are always sent.</Muted></View>
      <Switch accessibilityLabel="Offers and news" value={!!member.marketingConsent} onValueChange={(v) => save({ marketingConsent: v })} trackColor={{ true: colors.toggleOn }} /></View>
    {err ? <T style={{ color: colors.red }}>{err}</T> : null}
    <Button title={tr('Log out')} kind="secondary" onPress={() => signOut()} />
    <Button title={tr('Delete my account')} kind="secondary" onPress={() => Alert.alert('Delete your account?', 'This removes your profile, wishlist, XP and badges and signs you out everywhere. It can’t be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { try { await authClient.deleteAccount(await getAccess()); await signOut(); } catch { setErr('Couldn’t delete right now. Try again.'); } } }])} />
  </ScrollView></Screen>;
}
