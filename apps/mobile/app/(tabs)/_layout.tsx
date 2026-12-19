import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Text } from 'react-native';
import { colors, fonts } from '@brick/tokens';
import { tr, useLang } from '../../src/i18n';

const icon = (g: string) => ({ color }: { color: unknown }) => <Text style={{ color: color as string, fontSize: 20 }}>{g}</Text>;
export default function TabsLayout() {
  useLang((x) => x.lang);
  const r = useRouter();
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.navActive, tabBarInactiveTintColor: colors.navInactive, tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 }, tabBarStyle: { minHeight: 64 } }}>
    <Tabs.Screen name="index" options={{ title: tr('Home'), tabBarIcon: icon('⌂') }} />
    <Tabs.Screen name="shop" options={{ title: tr('Shop'), tabBarIcon: icon('▦') }} />
    <Tabs.Screen name="scan-tab" options={{ title: tr('Scan'), tabBarIcon: icon('▥'), tabBarAccessibilityLabel: 'Scan a barcode' }} listeners={{ tabPress: (e) => { e.preventDefault(); r.push('/scan'); } }} />
    <Tabs.Screen name="play" options={{ title: tr('Play'), tabBarIcon: icon('◉') }} />
    <Tabs.Screen name="me" options={{ title: tr('Me'), tabBarIcon: icon('☺') }} />
  </Tabs>;
}
