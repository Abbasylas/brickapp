import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../../src/i18n';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@brick/tokens';
import { matchDriver, type MatchView } from '../../src/games';
import { Art, Banner, Button, H2, Header, Muted, Screen, T } from '../../src/ui/kit';

export default function Match() {
  const r = useRouter(); const g = useRef(matchDriver()); const [v, setV] = useState<MatchView | null>(null); const [err, setErr] = useState(false); const busy = useRef(false);
  const run = async (f: () => Promise<MatchView>) => { if (busy.current) return; busy.current = true; try { setV(await f()); setErr(false); } catch { setErr(true); } finally { busy.current = false; } }; // one move at a time: double taps are ignored
  useEffect(() => { run(() => g.current.driver.start()); }, []);
  if (!v) return <Screen><Header title={tr('Brick Match')} onBack={() => r.back()} /><View style={{ flex: 1, justifyContent: 'center' }}>{err ? <View style={{ padding: 20, gap: 12 }}><Banner tone="warn" text="Can’t start a game right now." /><Button title={tr('Retry')} onPress={() => run(() => g.current.driver.start())} /></View> : <ActivityIndicator color={colors.red} />}</View></Screen>;
  const up = new Map(v.faceUp.map((f) => [f.index, f]));
  return <Screen><Header title={tr('Brick Match')} onBack={() => r.back()} />
    <View style={{ padding: 20, gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T bold>Moves: {v.moves}</T><Muted>{g.current.practice ? 'Practice · no XP' : v.xpEligible ? 'Counts for XP today' : 'Practice · XP already earned today'}</Muted></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
        {Array.from({ length: 12 }, (_, i) => { const f = up.get(i);
          return <Pressable key={i} accessibilityRole="button" accessibilityLabel={f ? `Tile ${i + 1}, ${f.symbol}${f.matched ? ', matched' : ''}` : `Tile ${i + 1}, face down`} accessibilityState={{ disabled: !!f || v.awaitingContinue || v.status === 'complete' }}
            onPress={() => run(() => g.current.driver.flip(i))} style={{ width: '29%', aspectRatio: 0.85, borderRadius: 16, backgroundColor: f?.matched ? colors.matched : f ? '#fff' : colors.yellow, borderBottomWidth: 5, borderColor: f ? colors.hairline : colors.tileEdge, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {f ? <Art k={f.symbol} size={72} style={{ backgroundColor: 'transparent' }} /> : null}</Pressable>; })}
      </View>
      {v.awaitingContinue ? <><Banner text="Not a match. Take a good look, then continue." /><Button title={tr('Continue')} onPress={() => run(() => g.current.driver.next())} /></> : null}
      {err ? <Banner tone="warn" text="Couldn’t reach the store’s server. Your last move may not have counted. Try again." /> : null}
      {v.status === 'complete' ? <View style={{ gap: 10, backgroundColor: colors.well, borderRadius: 19, padding: 16 }} accessibilityLiveRegion="polite">
        <H2>Board cleared in {v.moves} moves!</H2>
        {v.awards?.xp ? <T bold>+{v.awards.xp} XP</T> : <Muted>No XP this time{g.current.practice ? ' (practice)' : ''}.</Muted>}
        {v.awards?.badges.map((b) => <T key={b}>🏅 New badge: {b}</T>)}
        <Button title="Play again (practice)" kind="secondary" onPress={() => { g.current = matchDriver(); run(() => g.current.driver.start()); }} />
      </View> : null}
    </View></Screen>;
}
