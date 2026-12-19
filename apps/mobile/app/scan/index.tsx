import React, { useCallback, useRef, useState } from 'react';
import { tr } from '../../src/i18n';
import { Linking, Pressable, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { normalizeGtin } from '@brick/contracts';
import { colors } from '@brick/tokens';
import { Button, H2, Muted, Screen, T } from '../../src/ui/kit';
import { useHuntInbox } from '../../src/state/huntInbox';
import { useScenario } from '../../src/data/scenario';

export default function Scan() {
  const r = useRouter(); const { intent } = useLocalSearchParams<{ intent?: string }>(); const [perm, ask] = useCameraPermissions(); const denied = useScenario((s) => s.scenario) === 'camera_denied';
  const [active, setActive] = useState(true); const [hint, setHint] = useState<string | null>(null); const [torch, setTorch] = useState(false);
  const locked = useRef(false); // one result per scan: repeated frames are ignored
  useFocusEffect(useCallback(() => { locked.current = false; setActive(true); setHint(null); return () => setActive(false); }, [])); // camera mounted only while focused

  const onScan = ({ data }: { data: string; type: string }) => {
    if (locked.current) return;
    locked.current = true;
    const g = normalizeGtin(data); // iOS reports UPC-A as EAN-13 with a leading 0: both normalise to the same GTIN-14
    if (!g.ok) { setHint('Hold steady and try again.'); setTimeout(() => { locked.current = false; }, 900); return; } // rejected before any lookup
    setActive(false);
    if (intent === 'hunt') { useHuntInbox.getState().push(g.gtin14); r.back(); return; } // Shelf Hunt: hand the code back, don't show prices
    r.replace(`/scan/result?gtin=${g.gtin14}`);
  };

  if (denied || (perm && !perm.granted && !perm.canAskAgain)) return <Screen><View style={{ flex: 1, padding: 20, justifyContent: 'center', gap: 14 }}>
    <H2>{tr('Camera is off')}</H2><Muted style={{ fontSize: 15 }}>You can still check a price by typing the set number from the box.</Muted>
    <Button title={tr('Enter set number')} onPress={() => r.replace('/scan/manual?mode=set')} />
    <Button title={tr('Open Settings')} kind="secondary" onPress={() => Linking.openSettings()} />
    <Button title={tr('Close')} kind="secondary" onPress={() => r.back()} />
  </View></Screen>;
  if (!perm) return <Screen />;
  if (!perm.granted) return <Screen><View style={{ flex: 1, padding: 20, justifyContent: 'center', gap: 14 }}>
    <H2>Scan to see this store’s price</H2><Muted style={{ fontSize: 15 }}>The camera only reads the barcode on the box. Pictures never leave your phone.</Muted>
    <Button title={tr('Allow camera')} onPress={ask} /><Button title="Enter set number instead" kind="secondary" onPress={() => r.replace('/scan/manual?mode=set')} />
  </View></Screen>;

  return <View style={{ flex: 1, backgroundColor: colors.cameraBg }}>
    {active ? <CameraView style={{ flex: 1 }} facing="back" enableTorch={torch} onBarcodeScanned={onScan} barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} /> : null}
    <Screen style={{ position: 'absolute', inset: 0, backgroundColor: 'transparent' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 16 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close scanner" onPress={() => r.back()} style={{ minHeight: 48, minWidth: 48, justifyContent: 'center' }}><T bold style={{ color: '#fff', fontSize: 17 }}>{tr('Close')}</T></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={torch ? 'Turn flash off' : 'Turn flash on'} onPress={() => setTorch(!torch)} style={{ minHeight: 48, justifyContent: 'center' }}><T bold style={{ color: '#fff', fontSize: 17 }}>{torch ? 'Flash on' : 'Flash'}</T></Pressable>
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 280, height: 170, borderWidth: 3, borderColor: colors.yellow, borderRadius: 16 }} />
        <T bold style={{ color: '#fff', marginTop: 18, fontSize: 17 }} accessibilityLiveRegion="polite">{hint ?? 'Point at the barcode on the box'}</T>
      </View>
      <View style={{ padding: 20 }}><Button title={tr('Type the set number')} kind="secondary" onPress={() => r.replace('/scan/manual?mode=set')} /></View>
    </Screen>
  </View>;
}
