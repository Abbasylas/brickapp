import React, { useState } from 'react';
import { tr } from '../../src/i18n';
import { TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { normalizeGtin } from '@brick/contracts';
import { colors, fonts } from '@brick/tokens';
import { Button, H1, Header, Muted, Screen, T } from '../../src/ui/kit';

export default function Manual() {
  const r = useRouter(); const { mode: m } = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'set' | 'barcode'>(m === 'barcode' ? 'barcode' : 'set'); const [v, setV] = useState(''); const [err, setErr] = useState<string | null>(null);
  const go = () => {
    const s = v.replace(/\s/g, '');
    if (mode === 'set') { if (!/^\d{3,12}$/.test(s)) return setErr('Enter the set number, digits only (for example 42227).'); r.replace(`/scan/result?set=${s}`); }
    else { const g = normalizeGtin(s); if (!g.ok) return setErr('That barcode doesn’t look right. Check the digits and try again.'); r.replace(`/scan/result?gtin=${g.gtin14}`); } // identifiers stay strings: leading zeros survive
  };
  return <Screen>
    <Header title={tr('Manual lookup')} onBack={() => r.back()} />
    <View style={{ padding: 20, gap: 14 }}>
      <H1 style={{ fontSize: 28, lineHeight: 30 }}>{mode === 'set' ? 'Enter the set number' : 'Enter the barcode'}</H1>
      <Muted>{mode === 'set' ? 'It’s the 5-digit number printed on the box.' : 'The digits under the barcode.'}</Muted>
      <TextInput accessibilityLabel={mode === 'set' ? 'Set number' : 'Barcode digits'} value={v} onChangeText={(x) => { setV(x.replace(/[^\d\s]/g, '')); setErr(null); }} keyboardType="number-pad" maxLength={20} autoFocus returnKeyType="search" onSubmitEditing={go}
        style={{ backgroundColor: colors.well, borderRadius: 14, minHeight: 56, paddingHorizontal: 16, fontSize: 22, fontFamily: fonts.bold, color: colors.ink, writingDirection: 'ltr' }} />
      {err ? <T style={{ color: colors.red }} accessibilityLiveRegion="polite">{err}</T> : null}
      <Button title={tr('Check price')} onPress={go} disabled={!v.trim()} />
      <Button title={mode === 'set' ? 'Use barcode digits instead' : 'Use set number instead'} kind="secondary" onPress={() => { setMode(mode === 'set' ? 'barcode' : 'set'); setV(''); setErr(null); }} />
    </View>
  </Screen>;
}
