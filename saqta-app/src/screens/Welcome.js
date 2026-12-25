import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Button, Logo, styles } from '../components';
import { colors } from '../theme';

export default function Welcome({ t, lang, setLang, onDone }) {
  const [agreed, setAgreed] = useState(false);
  const points = ['consent1', 'consent2', 'consent3'];

  return (
    <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1 }}>
      <View style={{ alignItems: 'center', marginTop: 20 }}>
        <Logo size={96} />
        <Text style={{ fontSize: 44, fontWeight: '800', color: colors.primary, marginTop: 8 }}>Saqta</Text>
        <Text style={[styles.muted, { textAlign: 'center', marginTop: 4 }]}>{t('welcome_sub')}</Text>
      </View>

      {/* language switch */}
      <View style={{ flexDirection: 'row', backgroundColor: colors.primarySoft, borderRadius: 16, padding: 4, marginTop: 28 }}>
        {['ru', 'kk'].map((code) => (
          <Pressable
            key={code}
            onPress={() => setLang(code)}
            style={{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: lang === code ? '#fff' : 'transparent' }}
          >
            <Text style={{ fontSize: 16, fontWeight: '800', color: lang === code ? colors.primary : colors.muted }}>
              {code === 'ru' ? 'Русский' : 'Қазақша'}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ marginTop: 24, gap: 12 }}>
        {points.map((key) => (
          <View key={key} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M5 12.5l4.5 4.5L19 7" stroke={colors.primary} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: colors.ink }}>{t(key)}</Text>
          </View>
        ))}
      </View>

      <Pressable onPress={() => setAgreed(!agreed)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 28 }}>
        <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.primary, backgroundColor: agreed ? colors.primary : '#fff', alignItems: 'center', justifyContent: 'center' }}>
          {agreed && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
        </View>
        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink, flex: 1 }}>{t('consent_check')}</Text>
      </Pressable>

      <View style={{ flex: 1, minHeight: 24 }} />
      <Button title={t('continue')} disabled={!agreed} onPress={onDone} />
    </ScrollView>
  );
}
