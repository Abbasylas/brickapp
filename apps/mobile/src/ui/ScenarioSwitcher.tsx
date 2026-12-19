import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SCENARIOS, useScenario } from '../data/scenario';
import { usingFixtures } from '../data';

/** DEV ONLY. Mounted only when __DEV__ and the app is on fixtures. */
export function ScenarioSwitcher() {
  const [open, setOpen] = useState(false); const { scenario, set } = useScenario();
  if (!usingFixtures) return null;
  return <View style={{ position: 'absolute', right: 8, bottom: 96, alignItems: 'flex-end' }} pointerEvents="box-none">
    {open ? <ScrollView style={{ maxHeight: 280, backgroundColor: '#191B20', borderRadius: 12, padding: 6 }}>
      {SCENARIOS.map((s) => <Pressable key={s} onPress={() => { set(s); setOpen(false); }} style={{ padding: 10 }}><Text style={{ color: s === scenario ? '#FFF200' : '#fff' }}>{s}</Text></Pressable>)}
    </ScrollView> : null}
    <Pressable onPress={() => setOpen(!open)} accessibilityLabel="Developer scenario switcher" style={{ backgroundColor: '#191B20', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, marginTop: 6 }}><Text style={{ color: '#FFF200', fontSize: 12 }}>DEV · {scenario}</Text></Pressable>
  </View>;
}
