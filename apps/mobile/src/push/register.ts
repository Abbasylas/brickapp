import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { memberApiAvailable, memberCall } from '../member/api';
import { kv } from '../state/kv';

export type PushResult = 'enabled' | 'denied' | 'unavailable';

/**
 * Asks the OS for notification permission (only when the member taps the toggle) and registers the Expo push token with the API.
 * Needs an EAS project id in the build config; without one (Expo Go, local dev) it reports "unavailable" instead of failing.
 */
export async function enablePush(): Promise<PushResult> {
  if (!memberApiAvailable || Platform.OS === 'web') return 'unavailable';
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  if (!projectId) return 'unavailable';
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Pickup and restock', importance: Notifications.AndroidImportance.DEFAULT });
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  await memberCall('PUT', '/v1/me/push-token', { token: data, platform: Platform.OS === 'ios' ? 'ios' : 'android' });
  kv.set('pushEnabled', true);
  return 'enabled';
}
export const pushWasEnabled = () => kv.get<boolean>('pushEnabled', false);
export async function disablePush(): Promise<void> {
  kv.set('pushEnabled', false);
  await memberCall('DELETE', '/v1/me/push-token').catch(() => undefined);
}
