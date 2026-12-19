import { makeApiClient } from './apiClient';
import type { DataClient } from './types';

const url = process.env.EXPO_PUBLIC_API_URL;
// Fixtures exist only in dev builds. A release build with no API URL fails loudly instead of showing fake prices.
if (!__DEV__ && !url) throw new Error('EXPO_PUBLIC_API_URL is required in release builds');
// require() inside the __DEV__ branch lets Metro drop the fixture module from release bundles.
export const client: DataClient = url ? makeApiClient(url) : (require('./fixtureClient').fixtureClient as DataClient);
export const usingFixtures = !url;
export * from './types';
