import React, { useEffect, useState } from 'react';
import { tr } from '../src/i18n';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { authClient } from '../src/auth';
import { AuthError } from '../src/auth/types';
import { deviceId, useSession } from '../src/auth/session';
import { safeReturnTo } from '../src/auth/returnTo';
import { toE164 } from '../src/auth/phone';
import { joinError } from './join';
import { OtpField } from '../src/ui/Otp';
import { Banner, Button, H1, Header, Muted, Screen, T } from '../src/ui/kit';

export default function Verify() {
  const r = useRouter(); const p = useLocalSearchParams<{ challengeId: string; masked?: string; resend?: string; phone?: string; returnTo?: string }>();
  const signIn = useSession((s) => s.signIn);
  const [challenge, setChallenge] = useState(p.challengeId!); const [masked, setMasked] = useState(p.masked ?? ''); const [code, setCode] = useState('');
  const [wait, setWait] = useState(Number(p.resend ?? 30)); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [locked, setLocked] = useState(false);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const submit = async (c: string) => {
    if (busy || locked) return; setBusy(true); setErr(null);
    try { const t = await authClient.verify(challenge, c, deviceId()); await signIn(t); r.dismissAll?.(); r.replace(safeReturnTo(p.returnTo) as never); } // lands back where the user was; never auto-reserves
    catch (e) {
      setCode('');
      if (e instanceof AuthError) {
        if (e.code === 'OTP_INVALID') setErr(`That code isn’t right.${e.attemptsRemaining !== undefined ? ` ${e.attemptsRemaining} ${e.attemptsRemaining === 1 ? 'try' : 'tries'} left.` : ''}`);
        else if (e.code === 'OTP_EXPIRED') setErr('That code has expired. Request a new one.');
        else if (e.code === 'CHALLENGE_LOCKED') { setLocked(true); setErr('Too many wrong codes. Request a new code to continue.'); }
        else setErr(joinError(e));
      } else setErr('Something went wrong. Please try again.');
    } finally { setBusy(false); }
  };
  const resend = async () => {
    if (wait > 0 || !p.phone) return; setErr(null);
    try { const s = await authClient.start(toE164(p.phone), deviceId()); setChallenge(s.challengeId); setMasked(s.destinationMasked); setWait(s.resendAfterSeconds); setLocked(false); setCode(''); }
    catch (e) { setErr(joinError(e)); if (e instanceof AuthError && e.retryAfterSeconds) setWait(e.retryAfterSeconds); }
  };
  return <Screen>
    <Header title={tr('Verify')} onBack={() => r.back()} />
    <View style={{ padding: 20, gap: 16 }}>
      <H1 style={{ fontSize: 28, lineHeight: 30 }}>{tr('Enter your code')}</H1>
      <Muted style={{ fontSize: 15 }}>We sent a 6-digit code to <T bold style={{ writingDirection: 'ltr' }}>{masked}</T>.</Muted>
      <OtpField value={code} onChange={setCode} onComplete={submit} error={!!err} autoFocus />
      {err ? <View accessibilityLiveRegion="polite"><Banner tone="warn" text={err} /></View> : null}
      <Button title={tr('Verify')} onPress={() => submit(code)} loading={busy} disabled={code.length !== 6 || locked} />
      <Button title={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'} kind="secondary" disabled={wait > 0} onPress={resend} />
      <Button title={tr('Edit number')} kind="secondary" onPress={() => r.back()} />
    </View>
  </Screen>;
}
