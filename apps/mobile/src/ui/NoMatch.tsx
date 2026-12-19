import React from 'react';
import { tr } from '../i18n';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Art, Button, H2, Muted, Screen, T } from './kit';
import type { ClientError } from '../data';

export type Reason = 'unknown' | 'not_carried' | 'offline' | 'authority_down' | 'invalid' | 'unexpected';
export const reasonFromCode = (c: ClientError['code']): Reason => c === 'BARCODE_UNKNOWN' || c === 'SET_UNKNOWN' ? 'unknown' : c === 'OFFLINE' ? 'offline' : c === 'PRICE_AUTHORITY_UNAVAILABLE' ? 'authority_down' : c === 'INVALID_GTIN' ? 'invalid' : 'unexpected';
const COPY: Record<Reason, { title: string; body: string }> = {
  unknown: { title: 'No match', body: 'We couldn’t find this one in our catalog. Try the set number printed on the box, or ask a team member.' },
  not_carried: { title: 'Not at this store', body: 'We know this set, but this branch doesn’t carry it. Check another store.' },
  offline: { title: 'Can’t check right now', body: 'You seem to be offline. Nothing is wrong with the barcode. Try again when you’re connected.' },
  authority_down: { title: 'Can’t check right now', body: 'We can’t reach live prices at the moment. Please try again, or ask a team member.' },
  invalid: { title: 'That code looks wrong', body: 'The barcode didn’t read correctly. Hold steady and scan again, or type the set number.' },
  unexpected: { title: 'Something went wrong', body: 'Please try again.' },
};
/** Offline and authority-down show Retry. They are never reported as "No match". */
export function NoMatch({ reason, onRetry, storeName }: { reason: Reason; onRetry?: () => void; storeName?: string }) {
  const r = useRouter(); const c = COPY[reason]; const retry = reason === 'offline' || reason === 'authority_down' || reason === 'unexpected';
  return <Screen><View style={{ flex: 1, padding: 20, justifyContent: 'center', gap: 16 }}>
    <View style={{ alignItems: 'center' }}><Art k="robot" size={160} /></View>
    <H2 style={{ textAlign: 'center' }}>{c.title}{storeName && (reason === 'unknown' || reason === 'not_carried') ? ` at ${storeName}` : ''}</H2>
    <Muted style={{ textAlign: 'center', fontSize: 15, lineHeight: 22 }}>{c.body}</Muted>
    <View style={{ gap: 10 }}>
      {retry && onRetry ? <Button title={tr('Retry')} onPress={onRetry} /> : null}
      <Button title={tr('Enter set number')} kind={retry ? 'secondary' : 'primary'} onPress={() => r.replace('/scan/manual?mode=set')} />
      <Button title={tr('Scan another')} kind="secondary" onPress={() => r.replace('/scan')} />
      <Button title={tr('Change store')} kind="secondary" onPress={() => r.push('/stores')} />
    </View>
    <T style={{ textAlign: 'center', color: '#5B616A', fontSize: 13 }}>Need help? Ask a team member in store.</T>
  </View></Screen>;
}
