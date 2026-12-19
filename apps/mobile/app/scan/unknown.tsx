import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { NoMatch, type Reason } from '../../src/ui/NoMatch';
export default function Unknown() { const { reason } = useLocalSearchParams<{ reason?: Reason }>(); return <NoMatch reason={reason ?? 'unknown'} />; }
