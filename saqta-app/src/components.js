// Small shared pieces: logo, button, card, tab bar
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

export function Logo({ size = 40 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M32 5 L54 13 V32 C54 46 44 56 32 60 C20 56 10 46 10 32 V13 Z" fill={colors.primary} />
      <Path d="M32 44 C24 43 20 35 22 26 C28 28 31 34 32 44 Z" fill="#fff" opacity={0.6} />
      <Path d="M32 44 C40 43 44 35 42 26 C36 28 33 34 32 44 Z" fill="#fff" opacity={0.6} />
      <Path d="M32 17 C38 25 39 34 32 44 C25 34 26 25 32 17 Z" fill="#fff" />
    </Svg>
  );
}

export function Button({ title, onPress, disabled, variant = 'primary' }) {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonOutline,
        disabled && { opacity: 0.4 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={[styles.buttonText, !primary && { color: colors.primary }]}>{title}</Text>
    </Pressable>
  );
}

export function LinkText({ title, onPress, color = colors.muted }) {
  return (
    <Pressable onPress={onPress} hitSlop={10}>
      <Text style={{ fontSize: 16, fontWeight: '700', color, textAlign: 'center' }}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const icons = {
  test: (c) => (<><Rect x="5" y="4" width="14" height="17" rx="3" stroke={c} strokeWidth="2" fill="none" /><Path d="M9 10h6M9 14h6" stroke={c} strokeWidth="2" strokeLinecap="round" /></>),
  diary: (c) => (<><Rect x="4" y="5" width="16" height="16" rx="3" stroke={c} strokeWidth="2" fill="none" /><Path d="M4 10h16M9 3v4M15 3v4" stroke={c} strokeWidth="2" strokeLinecap="round" /></>),
  chat: (c) => (<Path d="M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H11l-4 4v-4H7a3 3 0 0 1-3-3z" stroke={c} strokeWidth="2" fill="none" strokeLinejoin="round" />),
  profile: (c) => (<><Circle cx="12" cy="8" r="4" stroke={c} strokeWidth="2" fill="none" /><Path d="M4 21c0-4 4-6 8-6s8 2 8 6" stroke={c} strokeWidth="2" fill="none" strokeLinecap="round" /></>),
};

export function TabBar({ active, onChange, t, bottomInset }) {
  const tabs = ['test', 'diary', 'chat', 'profile'];
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(bottomInset, 8) }]}>
      {tabs.map((tab) => {
        const color = tab === active ? colors.primary : '#7A6A7E';
        return (
          <Pressable key={tab} style={styles.tab} onPress={() => onChange(tab)}>
            <Svg width={26} height={26} viewBox="0 0 24 24">{icons[tab](color)}</Svg>
            <Text style={{ fontSize: 12, fontWeight: '700', color }}>{t('tab_' + tab)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const styles = StyleSheet.create({
  button: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonOutline: { borderWidth: 2, borderColor: colors.primary, backgroundColor: 'transparent' },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  card: { backgroundColor: colors.card, borderRadius: 24, borderWidth: 2, borderColor: colors.border, padding: 18 },
  tabBar: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 10, backgroundColor: '#fff', borderTopWidth: 2, borderTopColor: colors.border },
  tab: { alignItems: 'center', gap: 4, minWidth: 64 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink },
  muted: { fontSize: 16, lineHeight: 22, color: colors.muted },
});
