import React from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@brick/tokens';
import { Card, H2, Header, Muted, Screen, T } from './kit';
import type { Doc } from '../legal/content';

export function DocScreen({ doc }: { doc: Doc }) {
  const r = useRouter();
  return <Screen><Header title={doc.title} onBack={() => r.back()} />
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
      {doc.note ? <Card style={{ backgroundColor: colors.pricePanel }}><T bold>{doc.note}</T></Card> : null}
      {doc.intro ? <T style={{ fontSize: 16 }}>{doc.intro}</T> : null}
      {doc.sections.map((s) => <View key={s.heading} style={{ gap: 6 }}><H2>{s.heading}</H2>
        {s.body.map((b) => <View key={b} style={{ flexDirection: 'row', gap: 8 }}>{doc.bullets ? <T>•</T> : null}<T style={{ flex: 1, fontSize: 15, lineHeight: 22 }}>{b}</T></View>)}</View>)}
      {doc.closing ? <T bold style={{ fontSize: 16 }}>{doc.closing}</T> : null}
      <Muted>Last updated 2026-12-19</Muted>
    </ScrollView></Screen>;
}
