import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Button, LinkText, styles } from '../components';
import { questions } from '../questions';
import { colors } from '../theme';

export default function Questionnaire({ t, lang, onFinish }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [year, setYear] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [chosen, setChosen] = useState(undefined); // chosen option for the current step

  const q = questions[step];
  const isLast = step === questions.length - 1;

  // is the current step filled in correctly?
  function currentValue() {
    if (q.type === 'year') {
      const y = parseInt(year, 10);
      const now = new Date().getFullYear();
      return y >= now - 80 && y <= now - 14 ? { ok: true, value: y } : { ok: false };
    }
    if (q.type === 'body') {
      const h = parseFloat(height.replace(',', '.'));
      const w = parseFloat(weight.replace(',', '.'));
      if (h >= 120 && h <= 220 && w >= 30 && w <= 250) {
        return { ok: true, value: Math.round((w / ((h / 100) * (h / 100))) * 10) / 10 };
      }
      return { ok: false };
    }
    return chosen === undefined ? { ok: false } : { ok: true, value: chosen };
  }

  function goNext(value) {
    const updated = { ...answers, [q.key]: value };
    setAnswers(updated);
    setChosen(undefined);
    if (isLast) onFinish(updated);
    else setStep(step + 1);
  }

  const current = currentValue();

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 32 }}>
          {step > 0 && (
            <Pressable onPress={() => { setStep(step - 1); setChosen(undefined); }} hitSlop={12}>
              <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M15 5l-7 7 7 7" stroke={colors.primary} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
            </Pressable>
          )}
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.muted }}>{t('question_of', { n: step + 1, m: questions.length })}</Text>
        </View>

        {/* progress bar */}
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 14, marginBottom: 28 }}>
          {questions.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= step ? colors.primary : colors.border }} />
          ))}
        </View>

        <Text style={{ fontSize: 30, fontWeight: '800', color: colors.ink, lineHeight: 36 }}>{q.text[lang]}</Text>
        <Text style={[styles.muted, { marginTop: 10, marginBottom: 24 }]}>{q.hint[lang]}</Text>

        {q.type === 'year' && (
          <TextInput value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4}
            placeholder={t('year_placeholder')} placeholderTextColor="#B7A5AE" style={inputStyle} />
        )}

        {q.type === 'body' && (
          <View style={{ gap: 12 }}>
            <TextInput value={height} onChangeText={setHeight} keyboardType="decimal-pad" maxLength={5}
              placeholder={t('height')} placeholderTextColor="#B7A5AE" style={inputStyle} />
            <TextInput value={weight} onChangeText={setWeight} keyboardType="decimal-pad" maxLength={5}
              placeholder={t('weight')} placeholderTextColor="#B7A5AE" style={inputStyle} />
          </View>
        )}

        {q.type === 'options' && (
          <View style={{ gap: 12 }}>
            {q.options.map((opt) => {
              const selected = chosen === opt.value;
              return (
                <Pressable key={opt.label.ru} onPress={() => setChosen(opt.value)}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, paddingHorizontal: 20, borderRadius: 20, borderWidth: 2,
                    borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primarySoft : '#fff' }}>
                  <Text style={{ fontSize: 18, fontWeight: selected ? '800' : '600', color: colors.ink, flex: 1 }}>{opt.label[lang]}</Text>
                  <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: selected ? colors.primary : '#D9C3CC', backgroundColor: selected ? colors.primary : 'transparent' }} />
                </Pressable>
              );
            })}
          </View>
        )}

        {!q.required && q.type !== 'body' && (
          <View style={{ marginTop: 20 }}><LinkText title={t('skip')} onPress={() => goNext(null)} /></View>
        )}

        <View style={{ flex: 1, minHeight: 24 }} />
        <Button title={isLast ? t('get_result') : t('next')} disabled={!current.ok} onPress={() => goNext(current.value)} />
      </ScrollView>
    </View>
  );
}

const inputStyle = {
  height: 60, borderRadius: 20, borderWidth: 2, borderColor: colors.border, backgroundColor: '#fff',
  paddingHorizontal: 20, fontSize: 20, fontWeight: '700', color: colors.ink,
};
