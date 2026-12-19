import React, { useEffect, useState } from 'react';
import { tr } from '../../src/i18n';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { BADGES, loadProgress, type Progress } from '../../src/games';
import { Art, Card, Header, Muted, Screen, T } from '../../src/ui/kit';
import { XpBar } from '../(tabs)/play';

export default function Badges() {
  const r = useRouter(); const [p, setP] = useState<Progress | null>(null); useEffect(() => { loadProgress().then(setP); }, []);
  const has = new Set(p?.badges ?? []);
  return <Screen><Header title={tr('Badges')} onBack={() => r.back()} /><ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
    {p ? <Card><XpBar p={p} /></Card> : <Muted>Sign in to Brick Club to collect badges.</Muted>}
    {BADGES.map((b) => <View key={b.key} accessible accessibilityLabel={`${b.title}, ${has.has(b.key) ? 'earned' : 'not earned yet'}. ${b.how}`} style={{ opacity: has.has(b.key) ? 1 : 0.55 }}><Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
      <Art k={b.art} size={64} style={{ backgroundColor: '#fff' }} /><View style={{ flex: 1 }}><T bold style={{ fontSize: 17 }}>{b.title}</T><Muted>{b.how}</Muted></View><T bold>{has.has(b.key) ? 'Earned' : 'Locked'}</T></Card></View>)}
  </ScrollView></Screen>;
}
