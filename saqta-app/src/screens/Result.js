import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { predict } from '../api';
import { Button, Card, Logo, LinkText, styles } from '../components';
import { DAMUMED_URL } from '../config';
import { getValue, setValue } from '../db';
import { reminderDate, scheduleAt } from '../notify';
import { colors, segments } from '../theme';

export default function Result({ t, lang, answers, refreshKey, onRetake }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    setError(false);
    predict(answers)
      .then((r) => {
        // если ответил не наш сервер (или старая версия), показываем ошибку, а не падаем
        if (!r || !r.top_factors) throw new Error('server returned unexpected answer: ' + JSON.stringify(r).slice(0, 200));
        setResult(r);
      })
      .catch((e) => { console.log('predict error:', String(e)); setError(true); }) // причина ошибки видна в окне expo start
      .finally(() => setLoading(false));
  }
  useEffect(load, [refreshKey]);

  async function remind() {
    const ok = await scheduleAt(reminderDate(result.next_screening_year), 'Saqta', t('next_screening') + ': ' + result.next_screening_year);
    Alert.alert(ok ? t('reminder_set') : t('reminder_denied'));
  }

  if (loading) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}><ActivityIndicator color={colors.primary} size="large" /><Text style={styles.muted}>{t('loading')}</Text></View>;
  }
  if (error || !result) {
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 16 }}>
        <Text style={[styles.muted, { textAlign: 'center' }]}>{t('server_error')}</Text>
        <Button title={t('retry')} onPress={load} />
      </View>
    );
  }

  const seg = segments[result.segment] || segments['желтый'];
  const arrow = (up) => (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d={up ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'} stroke={up ? colors.primary : '#2F7F61'} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Logo size={34} />
        <Text style={styles.title}>{t('your_result')}</Text>
      </View>

      <View style={{ backgroundColor: seg.soft, borderRadius: 24, padding: 18, flexDirection: 'row', gap: 14 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: seg.main }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colors.ink }}>{t('segment_' + seg.key)}</Text>
          <Text style={{ fontSize: 15, lineHeight: 21, color: '#4A3B4D', marginTop: 4 }}>
            {redText(result, seg, t)}
          </Text>
        </View>
      </View>

      {result.top_factors.length > 0 && (
        <Card>
          <Text style={{ fontSize: 16, fontWeight: '800', marginBottom: 6, color: colors.ink }}>{t('factors')}</Text>
          {result.top_factors.map((f) => {
            const up = f.effect.startsWith('повыш');
            return (
              <View key={f.feature} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 42 }}>
                {arrow(up)}
                <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink }}>{factorName(f.feature, lang)}</Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: up ? colors.primary : '#2F7F61' }}>{up ? t('raises') : t('lowers')}</Text>
              </View>
            );
          })}
        </Card>
      )}

      <View style={{ backgroundColor: colors.lilacSoft, borderRadius: 24, padding: 18 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.lilac }}>{t('next_screening')}</Text>
        {result.next_screening_year ? (
          <>
            <Text style={{ fontSize: 28, fontWeight: '800', color: colors.ink }}>{result.next_screening_year} {t('year_word')}</Text>
            <Text style={{ fontSize: 15, color: '#4A3B4D', marginBottom: 14 }}>{t('free_screening')}</Text>
          </>
        ) : (
          <Text style={{ fontSize: 16, color: '#4A3B4D', marginVertical: 8 }}>{t('no_screening_age')}</Text>
        )}
        <Button title={t('book')} onPress={() => Linking.openURL(DAMUMED_URL)} />
        {result.next_screening_year && <View style={{ marginTop: 12 }}><LinkText title={t('remind')} color={colors.lilac} onPress={remind} /></View>}
      </View>

      <ScreeningCard t={t} onSaved={load} />

      <Text style={{ fontSize: 13, color: colors.muted, textAlign: 'center' }}>{t('not_diagnosis')}</Text>
      <LinkText title={t('retake')} onPress={onRetake} />
    </ScrollView>
  );
}

// текст под сегментом: для красного объясняем причину
function redText(result, seg, t) {
  if (seg.key !== 'red') return t('desc_' + seg.key);
  if (result.diary_alarm) return t('diary_override');
  if (result.smear_abnormal) return t('desc_red_smear');
  return t('desc_red');
}

// карточка "Прошли скрининг?": год + результат -> сегмент и срок пересчитываются
function ScreeningCard({ t, onSaved }) {
  const saved = getValue('screening', null);
  const [year, setYear] = useState(String(saved ? saved.year : new Date().getFullYear()));
  const [open, setOpen] = useState(!saved); // если скрининг ещё не отмечен, карточка раскрыта

  function save(result) {
    const y = parseInt(year, 10);
    const now = new Date().getFullYear();
    if (!(y >= now - 30 && y <= now)) return;
    setValue('screening', { year: y, result });
    setOpen(false);
    onSaved();
  }

  return (
    <Card style={{ gap: 10 }}>
      <Pressable onPress={() => setOpen(!open)}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: colors.ink }}>{t('screening_title')}</Text>
        <Text style={{ fontSize: 14, color: colors.muted, marginTop: 2 }}>
          {saved ? t('screening_saved', { year: saved.year }) : t('screening_sub')}
        </Text>
      </Pressable>
      {open && (
        <>
          <TextInput value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} placeholder={t('screening_year')}
            style={{ height: 48, borderRadius: 16, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 14, fontSize: 16, color: colors.ink }} />
          <Button title={t('screening_normal')} onPress={() => save('normal')} />
          <Button title={t('screening_abnormal')} variant="outline" onPress={() => save('abnormal')} />
          <LinkText title={t('screening_waiting')} onPress={() => save(null)} />
        </>
      )}
    </Card>
  );
}

// short names of the model features for the "what influences" list
function factorName(feature, lang) {
  const names = {
    ru: { age: 'Возраст', bmi: 'Индекс массы тела', smoking: 'Курение', pregnancies: 'Число беременностей', hpv_vaccine: 'Прививка от ВПЧ', partners: 'Число партнеров', first_sex_age: 'Возраст начала половой жизни' },
    kk: { age: 'Жас', bmi: 'Дене салмағының индексі', smoking: 'Темекі тарту', pregnancies: 'Жүктілік саны', hpv_vaccine: 'АПВ екпесі', partners: 'Серіктестер саны', first_sex_age: 'Жыныстық өмірдің басталған жасы' },
  };
  return names[lang][feature] || feature;
}
