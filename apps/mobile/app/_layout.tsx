import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, DMSans_400Regular, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { BarlowCondensed_700Bold_Italic } from '@expo-google-fonts/barlow-condensed';
import { View } from 'react-native';
import { useSession } from '../src/auth/session';
import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic';
import { applyDirection } from '../src/i18n';
import { ScenarioSwitcher } from '../src/ui/ScenarioSwitcher';

applyDirection(); // before the first render: RN reads RTL only at startup
export default function Root() {
  const [loaded] = useFonts({ DMSans_400Regular, DMSans_700Bold, BarlowCondensed_700Bold_Italic, IBMPlexSansArabic_400Regular, IBMPlexSansArabic_700Bold });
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
