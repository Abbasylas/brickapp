import React from 'react';
import { tr, useLang, isRTL } from '../i18n';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type TextProps, type ViewStyle, type StyleProp } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radii, space, type as t } from '@brick/tokens';
import { formatMoney } from '@brick/contracts';
import { ART } from './art';
import type { StockStatus } from '../data';

export const T = ({ style, bold, ...p }: TextProps & { bold?: boolean }) => {
  const ar = useLang((s) => s.lang === 'ar'); // Arabic uses IBM Plex Sans Arabic (no italic display face)
  return <Text {...p} style={[{ fontFamily: ar ? (bold ? fonts.arBold : fonts.arBody) : bold ? fonts.bold : fonts.body, color: colors.ink, fontSize: 15 }, style]} />;
};
export const H1 = (p: TextProps) => <T bold {...p} style={[t.h1, p.style]} accessibilityRole="header" />;
export const H2 = (p: TextProps) => <T bold {...p} style={[t.h2, p.style]} accessibilityRole="header" />;
export const Label = (p: TextProps) => <T bold {...p} style={[t.label, { color: colors.red, textTransform: 'uppercase' }, p.style]} />;
export const Muted = (p: TextProps) => <T {...p} style={[t.small, { color: colors.muted }, p.style]} />;

export function Screen({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <SafeAreaView style={[{ flex: 1, backgroundColor: colors.white }, style]} edges={['top', 'bottom']}>{children}</SafeAreaView>;
}

type BtnKind = 'primary' | 'secondary' | 'dark';
export function Button({ title, onPress, kind = 'primary', disabled, loading, icon, style }: { title: string; onPress: () => void; kind?: BtnKind; disabled?: boolean; loading?: boolean; icon?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const bg = disabled ? colors.disabledBg : kind === 'primary' ? colors.red : kind === 'dark' ? colors.ink : colors.well;
  const fg = disabled ? colors.disabledFg : kind === 'secondary' ? colors.ink : colors.white;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!disabled, busy: !!loading }} disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => [{ minHeight: space.minTap + 6, borderRadius: radii.button, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 20, opacity: pressed ? 0.85 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <>{icon}<Text style={{ fontFamily: fonts.bold, fontSize: t.button.fontSize, color: fg }}>{title}</Text></>}
    </Pressable>
  );
}

export function Money({ priceMinor, currency, style }: { priceMinor: number | null; currency: string; style?: TextProps['style'] }) {
  // Unknown price is never shown as 0.
  return <T bold style={[{ fontSize: 40, letterSpacing: -1.5, writingDirection: 'ltr' }, style]}>{priceMinor === null ? tr('Price unavailable') : formatMoney({ priceMinor, currency })}</T>;
}

const STOCK: Record<StockStatus, { label: string; color: string }> = {
  in_stock: { label: 'In stock', color: colors.green }, low_stock: { label: 'Low stock', color: '#8A5A00' }, sold_out: { label: 'Sold out', color: colors.red }, unknown: { label: 'Stock unknown', color: colors.muted },
};
/** Dot + text: never colour alone. */
export function StockBadge({ status }: { status: StockStatus }) {
  const s = STOCK[status];
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={tr(s.label)}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: s.color }} /><T bold style={{ color: s.color }}>{tr(s.label)}</T></View>;
}

export function Art({ k, size, style }: { k: string | null; size: number; style?: StyleProp<ViewStyle> }) {
  const src = k ? ART[k] : undefined;
  return <View style={[{ width: size, height: size, borderRadius: radii.box, backgroundColor: colors.well, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {src ? <Image source={src} style={{ width: size, height: size }} contentFit="contain" /> : null}
  </View>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: colors.well, borderRadius: radii.hero - 3, padding: 16 }, style]}>{children}</View>;
}

export function Header({ title, onBack, right }: { title?: string; onBack?: () => void; right?: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: space.gutter }}>
    <View style={{ width: 48 }}>{onBack ? <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={12} style={{ minHeight: 48, justifyContent: 'center' }}><T bold style={{ fontSize: 28 }}>{isRTL() ? '›' : '‹'}</T></Pressable> : null}</View>
    <T bold style={{ flex: 1, textAlign: 'center', fontSize: 17 }} accessibilityRole="header">{title}</T>
    <View style={{ width: 48, alignItems: 'flex-end' }}>{right}</View>
  </View>;
}

export function BranchCard({ name, onChange }: { name: string; onChange: () => void }) {
  return <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
    <View style={{ flex: 1 }}><T bold style={{ fontSize: 20 }}>{name}</T><Muted>{tr('Selected store')}</Muted></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Change store" onPress={onChange} style={{ minHeight: 48, justifyContent: 'center' }}><T bold style={{ color: colors.red, fontSize: 17 }}>{tr('Change')}</T></Pressable>
  </Card>;
}

export function Banner({ text, tone = 'info' }: { text: string; tone?: 'info' | 'warn' }) {
  return <View accessibilityRole="alert" style={{ backgroundColor: tone === 'warn' ? colors.pricePanel : colors.well, borderRadius: radii.button, padding: 12 }}><T style={t.small}>{text}</T></View>;
}

export const styles = StyleSheet.create({ pad: { paddingHorizontal: space.gutter } });

/** Hunt progress: dots plus a spoken summary. Never colour alone. */
export function ProgressDots({ total, done }: { total: number; done: number }) {
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={`${done} of ${total} clues found`} accessibilityValue={{ min: 0, max: total, now: done }} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
    {Array.from({ length: total }, (_, i) => <View key={i} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: i < done ? colors.green : colors.well, borderWidth: 2, borderColor: i < done ? colors.green : colors.hairline }} />)}
    <Text style={{ fontFamily: fonts.bold, color: colors.ink }}>{done}/{total}</Text>
  </View>;
}
