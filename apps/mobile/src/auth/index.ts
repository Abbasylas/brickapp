import { makeLiveAuth } from './liveAuth';
import { makeDevAuth } from './devAuth';
import type { AuthClient } from './types';

const url = process.env.EXPO_PUBLIC_API_URL;
/** The fake SMS client can exist only in a dev build with no API URL. Anything else must use the real API. */
export const authClient: AuthClient = url ? makeLiveAuth(url) : __DEV__ ? makeDevAuth() : (() => { throw new Error('EXPO_PUBLIC_API_URL is required in release builds'); })();
export const usingDevAuth = !url;
