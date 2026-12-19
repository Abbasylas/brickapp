import React, { useRef } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { colors, fonts } from '@brick/tokens';
import { T } from './kit';

/** Six boxes drawn over ONE real input: one accessible field that supports autofill and paste. */
export function OtpField({ value, onChange, onComplete, error, autoFocus }: { value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; error?: boolean; autoFocus?: boolean }) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const set = (raw: string) => { const v = raw.replace(/\D/g, '').slice(0, 6); onChange(v); if (v.length === 6) onComplete?.(v); };
  return <Pressable onPress={() => ref.current?.focus()} accessible={false} style={{ position: 'relative' }}>
    <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', direction: 'ltr' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: 6 }, (_, i) => <View key={i} style={{ width: 48, height: 58, borderRadius: 12, backgroundColor: colors.well, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: error ? colors.red : i === value.length ? colors.selectedBorder : 'transparent' }}><T bold style={{ fontSize: 26 }}>{value[i] ?? ''}</T></View>)}
    </View>
    <TextInput ref={ref} value={value} onChangeText={set} autoFocus={autoFocus} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" maxLength={6} caretHidden
      accessibilityLabel="6-digit code" accessibilityHint="Enter the code we texted you" style={{ position: 'absolute', inset: 0, opacity: 0.02, fontFamily: fonts.body, fontSize: 24 }} />
  </Pressable>;
}
