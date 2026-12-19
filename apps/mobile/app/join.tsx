import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, fonts } from '@brick/tokens';
import { authClient } from '../src/auth';
import { AuthError } from '../src/auth/types';
import { deviceId } from '../src/auth/session';
import { toE164 } from '../src/auth/phone';
import { safeReturnTo } from '../src/auth/returnTo';
import { Banner, Button, H1, Header, Muted, Screen, T } from '../src/ui/kit';

export function joinError(e: unknown): string {
  if (!(e instanceof AuthError)) return 'Something went wrong. Please try again.';
  switch (e.code) {
    case 'PHONE_INVALID': return 'Enter a Lebanese mobile number, for example 71 123 456.';
    case 'OTP_RATE_LIMITED': return `Too many codes requested. Try again in ${Math.ceil((e.retryAfterSeconds ?? 60) / 60)} min.`;
    case 'AUTH_TEMPORARILY_UNAVAILABLE': return 'Sign-in is paused for a moment. Please try again later.';
    case 'OFFLINE': return 'You’re offline. Connect and try again.';
    default: return 'Something went wrong. Please try again.';
  }
}

export default function Join() {
  const r = useRouter(); const { returnTo, intent } = useLocalSearchParams<{ returnTo?: string; intent?: string }>();
  const [phone, setPhone] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    if (busy) return; setBusy(true); setErr(null);
    try { const s = await authClient.start(toE164(phone), deviceId()); r.push({ pathname: '/verify', params: { challengeId: s.challengeId, masked: s.destinationMasked, resend: String(s.resendAfterSeconds), phone, returnTo: safeReturnTo(returnTo), ...(intent ? { intent } : {}) } }); }
    catch (e) { setErr(joinError(e)); } finally { setBusy(false); }
  };
  return <Screen>
    <Header title="Brick Club" onBack={() => r.back()} />
    <View style={{ padding: 20, gap: 14 }}>
      <H1 style={{ fontSize: 28, lineHeight: 30 }}>{'Join Brick Club'}</H1>
      <Muted style={{ fontSize: 15, lineHeight: 22 }}>We’ll text you a 6-digit code to confirm it’s you. Standard message rates may apply. We use your number only to sign you in and to tell you when a reservation is ready.</Muted>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ backgroundColor: colors.well, borderRadius: 14, minHeight: 56, paddingHorizontal: 14, justifyContent: 'center' }}><T bold style={{ fontSize: 18 }}>+961</T></View>
        <TextInput accessibilityLabel="Mobile number" value={phone} onChangeText={(v) => { setPhone(v.replace(/[^\d\s+]/g, '')); setErr(null); }} keyboardType="phone-pad" textContentType="telephoneNumber" autoComplete="tel" maxLength={20} autoFocus returnKeyType="send" onSubmitEditing={go}
          style={{ flex: 1, minWidth: 0, backgroundColor: colors.well, borderRadius: 14, minHeight: 56, paddingHorizontal: 16, fontSize: 20, fontFamily: fonts.bold, color: colors.ink, writingDirection: 'ltr' }} />
      </View>
      {err ? <Banner tone="warn" text={err} /> : null}
      <Button title={'Send code'} onPress={go} loading={busy} disabled={phone.replace(/\D/g, '').length < 7} />
      <Muted>Lebanese mobile numbers only for now. We text you one code to confirm the number, nothing else.</Muted>
      <Pressable accessibilityRole="link" onPress={() => r.push('/privacy')} style={{ minHeight: 48, justifyContent: 'center' }}><T bold style={{ color: colors.red }}>Read the privacy policy</T></Pressable>
    </View>
  </Screen>;
}
