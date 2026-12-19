import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../src/i18n';
import { ScrollView, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts } from '@brick/tokens';
import { huntDriver, type HuntView } from '../../src/games';
import { useBranch } from '../../src/state/branch';
import { useHuntInbox } from '../../src/state/huntInbox';
import { MemberApiError } from '../../src/member/api';
import { Banner, Button, H2, Header, Muted, ProgressDots, Screen, T } from '../../src/ui/kit';
import { STORE_NAMES } from '../../src/ui/format';

export default function Hunt() {
  const r = useRouter(); const store = useBranch((s) => s.store) ?? '';
  const h = useRef(huntDriver(store)); const [v, setV] = useState<HuntView | null>(null); const [msg, setMsg] = useState<string | null>(null); const [set, setSet] = useState(''); const busy = useRef(false);
  const inbox = useHuntInbox((s) => s.gtin);
  const run = async (f: () => Promise<HuntView>) => {
    if (busy.current) return; busy.current = true; setMsg(null);
    try { const x = await f(); setV(x); if (x.correct === true) setMsg('You found it!'); if (x.correct === false) setMsg('Not this one. Check the clue and try again.'); }
    catch (e) { setMsg(e instanceof MemberApiError ? ({ NO_CAMPAIGN: 'There’s no hunt running at this store right now.', HUNT_PAUSED: 'Shelf Hunt is paused at this store.', INVALID_GTIN: 'That barcode didn’t read correctly. Try again.', OFFLINE: 'You’re offline. Try again when connected.' } as Record<string, string>)[e.code] ?? 'Something went wrong. Try again.' : 'Something went wrong. Try again.'); }
    finally { busy.current = false; }
  };
  useEffect(() => { if (h.current.driver) run(() => h.current.driver!.start()); }, []);
  useEffect(() => { if (inbox && h.current.driver) { useHuntInbox.getState().clear(); run(() => h.current.driver!.answer({ gtin: inbox })); } }, [inbox]);
  if (!h.current.driver) return <Screen><Header title={tr('Shelf Hunt')} onBack={() => r.back()} /><View style={{ padding: 20, gap: 12 }}><H2>Join to play Shelf Hunt</H2><Muted style={{ fontSize: 15 }}>Hunts run in store and need a Brick Club account so your progress and XP are kept.</Muted><Button title={tr('Join Brick Club')} onPress={() => r.push({ pathname: '/join', params: { returnTo: '/play/hunt' } })} /></View></Screen>;
  return <Screen><Header title={tr('Shelf Hunt')} onBack={() => r.back()} /><ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
    <Muted>{STORE_NAMES[store] ?? store}{h.current.practice ? ' · practice, no XP' : ''}</Muted>
    {v ? <ProgressDots total={v.total} done={v.found} /> : null}
    {v?.status === 'complete' ? <View style={{ gap: 10, backgroundColor: colors.yellow, borderRadius: 22, padding: 18 }} accessibilityLiveRegion="polite"><H2>Hunt complete!</H2>{v.awards?.xp ? <T bold>+{v.awards.xp} XP</T> : <Muted>No XP this time.</Muted>}{v.awards?.badges.map((b) => <T key={b}>🏅 New badge: {b}</T>)}<Button kind="dark" title="Done" onPress={() => r.back()} /></View> : v?.clue ? <>
      <View style={{ backgroundColor: colors.well, borderRadius: 19, padding: 18, gap: 8 }}><T bold style={{ color: colors.red }}>Clue {v.clue.number} of {v.total}</T><T bold style={{ fontSize: 20, lineHeight: 26 }}>{v.clue.text}</T>{v.clue.hint ? <Muted>Hint: {v.clue.hint}</Muted> : null}</View>
      <Button title={tr('Scan the set')} onPress={() => r.push('/scan?intent=hunt')} />
      <Muted>Can’t scan? Type the set number from the box.</Muted>
      <View style={{ flexDirection: 'row', gap: 8 }}><TextInput accessibilityLabel="Set number" value={set} onChangeText={(x) => setSet(x.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={12} style={{ flex: 1, backgroundColor: colors.well, borderRadius: 14, minHeight: 52, paddingHorizontal: 16, fontSize: 18, fontFamily: fonts.bold, color: colors.ink }} /><Button title={tr('Check')} kind="secondary" disabled={set.length < 3} onPress={() => { const s = set; setSet(''); run(() => h.current.driver!.answer({ set: s })); }} /></View>
    </> : null}
    {msg ? <View accessibilityLiveRegion="polite"><Banner tone={v?.correct === false ? 'warn' : 'info'} text={msg} /></View> : null}
  </ScrollView></Screen>;
}
