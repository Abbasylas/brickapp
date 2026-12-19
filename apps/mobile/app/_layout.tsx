import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, DMSans_400Regular, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { BarlowCondensed_700Bold_Italic } from '@expo-google-fonts/barlow-condensed';
import { View } from 'react-native';
import { useSession } from '../src/auth/session';
import { ScenarioSwitcher } from '../src/ui/ScenarioSwitcher';

export default function Root() {
  const [loaded] = useFonts({ DMSans_400Regular, DMSans_700Bold, BarlowCondensed_700Bold_Italic });
  React.useEffect(() => { useSession.getState().boot(); }, []);
  if (!loaded) return null;
  return <View style={{ flex: 1 }}>
    <StatusBar style="dark" />
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="join" options={{ presentation: 'modal' }} />
      <Stack.Screen name="verify" options={{ presentation: 'modal' }} />
      <Stack.Screen name="scan/index" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
    </Stack>
    {__DEV__ ? <ScenarioSwitcher /> : null}
  </View>;
}
