import { fixtureClient } from './fixtureClient';
import { makeApiClient } from './apiClient';
import type { DataClient } from './types';

const url = process.env.EXPO_PUBLIC_API_URL;
// Fixtures exist only in dev builds. A release build with no API URL fails loudly instead of showing fake prices.
if (!__DEV__ && !url) throw new Error('EXPO_PUBLIC_API_URL is required in release builds');
export const client: DataClient = url ? makeApiClient(url) : fixtureClient;
export const usingFixtures = !url;
export * from './types';
