import React from 'react';
import { tr } from '../../src/i18n';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { H2, Header, Screen, T } from '../../src/ui/kit';
export default function HowTo() {
  const r = useRouter();
  return <Screen><Header title={tr('How to play')} onBack={() => r.back()} /><ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
    <H2>{tr('Brick Match')}</H2><T>Flip two tiles. Matching pairs stay up. If they don’t match, tap Continue. Everyone gets the same board each day (Beirut time).</T>
    <T>The first time you finish the day’s board while signed in, you earn 20 XP. Later boards that day are practice.</T>
    <H2>{tr('Shelf Hunt')}</H2><T>Read the clue, find the set in the store, and scan its barcode. Finish every clue to earn 30 XP, once per hunt.</T>
    <H2>XP</H2><T>XP and badges are just for fun. They don’t change prices or what you can buy.</T>
  </ScrollView></Screen>;
}
