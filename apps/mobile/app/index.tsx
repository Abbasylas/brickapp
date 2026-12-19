import { Redirect } from 'expo-router';
import { useBranch } from '../src/state/branch';
export default function Index() { const s = useBranch((x) => x.store); return <Redirect href={s ? '/(tabs)' : '/stores'} />; }
