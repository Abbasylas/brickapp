import React, { useCallback, useState } from 'react';
import { tr } from '../../src/i18n';
import { Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { colors } from '@brick/tokens';
import { loadProgress, type Progress } from '../../src/games';
import { useSession } from '../../src/auth/session';
import { Art, Button, Card, H2, Muted, Screen, T } from '../../src/ui/kit';

export function XpBar({ p }: { p: Progress }) {
  const pct = Math.round(p.levelProgress * 100);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={`Level ${p.level}, ${p.xp} XP${p.nextLevelXp ? `, ${p.nextLevelXp - p.xp} XP to next level` : ', top level'}`} accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ gap: 6 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T bold>Level {p.level}</T><Muted>{p.xp} XP{p.nextLevelXp ? ` · next at ${p.nextLevelXp}` : ''}</Muted></View>
    <View style={{ height: 12, borderRadius: 6, backgroundColor: '#fff' }}><View style={{ width: `${pct}%`, height: 12, borderRadius: 6, backgroundColor: colors.red }} /></View>
  </View>; // fill = progress within the current level
}

export default function Play() {
  const r = useRouter(); const member = useSession((s) => s.status === 'member'); const [p, setP] = useState<Progress | null>(null);
  useFocusEffect(useCallback(() => { loadProgress().then(setP); }, [member]));
  return <Screen><ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
    <H2>{tr('Play')}</H2>
    {p ? <Card><XpBar p={p} /></Card> : <Card><Muted>{member ? 'XP appears once you’ve played a verified game.' : 'Play for fun now. Join Brick Club to earn XP and badges.'}</Muted></Card>}
    <Pressable accessibilityRole="button" onPress={() => r.push('/play/match')}><Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: colors.yellow }}><Art k="controller" size={84} style={{ backgroundColor: '#fff' }} /><View style={{ flex: 1 }}><T bold style={{ fontSize: 20 }}>{tr('Brick Match')}</T><T>Today’s memory board. First finish of the day earns 20 XP.</T></View></Card></Pressable>
    <Pressable accessibilityRole="button" onPress={() => r.push('/play/hunt')}><Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Art k="castle" size={84} style={{ backgroundColor: '#fff' }} /><View style={{ flex: 1 }}><T bold style={{ fontSize: 20 }}>{tr('Shelf Hunt')}</T><Muted style={{ fontSize: 15 }}>Follow clues round the store and scan what you find. Finish a hunt for 30 XP.</Muted></View></Card></Pressable>
    <Button title={tr('Badges')} kind="secondary" onPress={() => r.push('/play/badges')} />
    <Button title={tr('How to play')} kind="secondary" onPress={() => r.push('/play/how-to')} />
  </ScrollView></Screen>;
}
