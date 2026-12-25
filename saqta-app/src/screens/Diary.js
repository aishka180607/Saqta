// Дневник: главный экран как в Flo (неделя, цикл, круглые кнопки),
// а все отметки открываются отдельным экраном по кнопке.
// Всё хранится только на телефоне (таблица days в SQLite)
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Button, Card, styles } from '../components';
import { addDays, cycleInfo } from '../cycle';
import { dayKey, getAllDays, getDay, recentAlarms, saveDay } from '../db';
import Icon from '../icons';
import { colors } from '../theme';

// группы отметок. single - можно выбрать только одно; alarm - смотрят правила
const GROUPS = [
  { key: 'discharge', title: 'group_discharge', single: true, items: ['d_none', 'd_creamy', 'd_watery', 'd_mucous', 'd_sticky', 'd_eggwhite', 'd_curdy', 'd_gray'] },
  { key: 'comfort', title: 'group_comfort', items: ['itching', 'burning', 'smell', 'dryness'] },
  { key: 'feel', title: 'group_feel', items: ['cramps', 'headache', 'backpain', 'nausea', 'breasts', 'bloating', 'fatigue', 'insomnia', 'dizziness', 'chills', 'sweating', 'acne', 'appetite', 'cravings', 'diarrhea', 'constipation'] },
  { key: 'mood', title: 'group_mood', items: ['calm', 'happy', 'energetic', 'irritable', 'sad', 'anxious', 'stressed', 'swings', 'apathy', 'distracted', 'lowenergy'] },
  { key: 'sex', title: 'group_sex', single: true, items: ['sex_none', 'sex_protected', 'sex_unprotected', 'sex_oral'] },
  { key: 'libido', title: 'group_libido', single: true, items: ['libido_high', 'libido_normal', 'libido_low'] },
  { key: 'habits', title: 'group_habits', hint: 'group_habits_hint', items: ['smoking', 'vape', 'alcohol', 'coffee', 'sport', 'vitamins', 'pills_taken', 'pills_missed', 'new_partner', 'travel', 'illness'] },
  { key: 'prevention', title: 'group_prevention', items: ['hpv_vaccine', 'doctor_visit', 'smear_done'] },
  { key: 'attention', title: 'group_attention', hint: 'group_attention_hint', alarm: true, items: ['bleeding', 'contact_bleeding', 'pain', 'pain_sex', 'discharge'] },
];
// какие разделы показывает каждая кнопка (чтобы они не повторялись)
const SECTIONS = {
  symptoms: ['discharge', 'comfort', 'feel', 'mood', 'attention'],
  sex: ['sex', 'libido'],
  habits: ['habits', 'prevention'],
};
const FLOWS = ['light', 'medium', 'heavy'];
const ALARM = '#DB4A52';

const MONTHS = {
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  kk: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'],
};
const WEEKDAYS = { ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], kk: ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб', 'Жс'] };

export default function Diary({ t, lang, answers, onUpdateAnswers, onChanged }) {
  const today = dayKey();
  const [selected, setSelected] = useState(today);
  const [day, setDay] = useState(getDay(today));
  const [allDays, setAllDays] = useState(getAllDays());
  const [month, setMonth] = useState(new Date());
  const [screen, setScreen] = useState('main'); // main | period | edit
  const [section, setSection] = useState(null); // какие разделы открыты на экране отметок

  const periodDays = allDays.filter((d) => d.period).map((d) => d.date);
  const info = cycleInfo(periodDays, today);
  const stats = last30days(allDays, today);

  function pick(date) {
    if (date > today) return; // будущее отмечать нельзя
    setSelected(date);
    setDay(getDay(date));
  }

  // любое изменение сразу сохраняем
  function update(changes) {
    const next = { ...day, ...changes };
    saveDay(next);
    setDay(next);
    setAllDays(getAllDays());
    onChanged(); // результат пересчитается с новыми симптомами
  }

  // сохранить сразу несколько дней месячных с экрана выбора
  function savePeriodDays(dates) {
    const was = new Set(periodDays);
    const now = new Set(dates);
    for (const date of new Set([...was, ...now])) {
      if (was.has(date) === now.has(date)) continue; // этот день не менялся
      const d = getDay(date);
      saveDay({ ...d, period: now.has(date), flow: now.has(date) ? d.flow || 'medium' : null });
    }
    setAllDays(getAllDays());
    setDay(getDay(selected));
    setScreen('main');
    onChanged();
  }

  function openEditor(name) {
    setSection(name);
    setScreen('edit');
  }

  if (screen === 'period') {
    return <PeriodPicker t={t} lang={lang} today={today} marked={periodDays}
      predicted={info ? info.predicted : []} onCancel={() => setScreen('main')} onSave={savePeriodDays} />;
  }
  if (screen === 'edit') {
    return <DayEditor t={t} today={today} date={selected} day={day} section={section}
      onUpdate={update} onClose={() => setScreen('main')} />;
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Text style={styles.title}>{t('diary_title')}</Text>

      <WeekStrip lang={lang} today={today} selected={selected} onPick={pick} allDays={allDays} />

      {info && <CycleCard t={t} info={info} />}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Action icon="flow_medium" label={t('act_period')} main onPress={() => setScreen('period')} />
        <Action icon="plus" label={t('act_symptoms')} onPress={() => openEditor('symptoms')} />
        <Action icon="sex_unprotected" label={t('act_sex')} onPress={() => openEditor('sex')} />
        <Action icon="smoking" label={t('act_habits')} onPress={() => openEditor('habits')} />
      </View>

      {stats.alarms >= 1 && (
        <View style={{ backgroundColor: '#FDE3E4', borderRadius: 20, padding: 16 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: '#8F2B31', lineHeight: 21 }}>{t(stats.alarms >= 2 ? 'diary_alarm' : 'diary_alarm_once')}</Text>
        </View>
      )}

      <SmokingInsight t={t} stats={stats} answers={answers} onUpdateAnswers={onUpdateAnswers} />

      {(stats.habits.new_partner > 0 || stats.habits.sex_unprotected > 0) && (
        <Card style={{ backgroundColor: colors.lilacSoft, borderColor: '#E3DCFB' }}>
          <Text style={{ fontSize: 14, lineHeight: 20, color: '#3F3570' }}>{t('tip_sex')}</Text>
        </Card>
      )}

      <Summary t={t} info={info} stats={stats} />

      <Calendar lang={lang} month={month} setMonth={setMonth} today={today} selected={selected} onPick={pick}
        allDays={allDays} predicted={info ? info.predicted : []} />

      <DaySummary t={t} today={today} date={selected} day={day} onOpen={() => openEditor(null)} />
    </ScrollView>
  );
}

// ---------- главный экран ----------

// круглая кнопка действия, как в Flo
function Action({ icon, label, onPress, main }) {
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center', width: 78, gap: 6 }}>
      <View style={{
        width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center',
        backgroundColor: main ? colors.primary : '#fff', borderWidth: 2, borderColor: main ? colors.primary : colors.border,
      }}>
        <Icon name={icon} color={main ? '#fff' : colors.primary} size={28} />
      </View>
      <Text numberOfLines={2} style={{ fontSize: 12, lineHeight: 15, textAlign: 'center', fontWeight: '700', color: colors.ink }}>{label}</Text>
    </Pressable>
  );
}

// полоска недели сверху
function WeekStrip({ lang, today, selected, onPick, allDays }) {
  const marked = new Set(allDays.filter((d) => d.period).map((d) => d.date));
  const base = new Date(today.slice(0, 4), Number(today.slice(5, 7)) - 1, Number(today.slice(8)));
  const days = [];
  for (let i = -3; i <= 3; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    days.push(dayKey(d));
  }
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {days.map((key) => {
        const isToday = key === today;
        const on = key === selected;
        const period = marked.has(key);
        const weekday = WEEKDAYS[lang][(new Date(key.slice(0, 4), Number(key.slice(5, 7)) - 1, Number(key.slice(8))).getDay() + 6) % 7];
        return (
          <Pressable key={key} onPress={() => onPick(key)} style={{ alignItems: 'center', gap: 4, width: 44 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: isToday ? colors.primary : colors.muted }}>
              {isToday ? '•' : weekday}
            </Text>
            <View style={{
              width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
              backgroundColor: period ? colors.primary : on ? colors.primarySoft : 'transparent',
              borderWidth: on && !period ? 2 : 0, borderColor: colors.primary,
            }}>
              <Text style={{ fontSize: 16, fontWeight: isToday ? '800' : '600', color: period ? '#fff' : key > today ? '#C9B8C0' : colors.ink }}>
                {Number(key.slice(8))}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// большая карточка цикла
function CycleCard({ t, info }) {
  let big;
  if (info.inPeriod) big = t('cycle_in_period', { n: info.cycleDay });
  else if (info.daysUntil > 0) big = t('cycle_until', { n: info.daysUntil });
  else if (info.daysUntil === 0) big = t('cycle_today');
  else big = t('cycle_late', { n: -info.daysUntil });
  const small = t('cycle_day', { n: info.cycleDay, len: info.cycleLength });
  return (
    <View style={{ backgroundColor: colors.primarySoft, borderRadius: 28, paddingVertical: 28, paddingHorizontal: 22, alignItems: 'center', gap: 8 }}>
      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.primary, textAlign: 'center', lineHeight: 32 }}>{big}</Text>
      {!!small && <Text style={{ fontSize: 15, color: '#4A3B4D' }}>{small}</Text>}
    </View>
  );
}

// карточки со сводкой за 30 дней (как ряд "Советы" у Flo)
function Summary({ t, info, stats }) {
  const cards = [];
  if (info) cards.push({ title: t('summary_cycle'), value: t('days_n', { n: info.cycleLength }), hint: t('summary_cycle_hint') });
  if (stats.habits.smoking > 0) cards.push({ title: t('sym_smoking'), value: t('times_n', { n: stats.habits.smoking }), hint: t('summary_30days') });
  if (stats.alarms > 0) cards.push({ title: t('group_attention'), value: t('days_n', { n: stats.alarms }), hint: t('summary_30days'), alarm: true });
  if (stats.logged > 0) cards.push({ title: t('summary_logged'), value: t('days_n', { n: stats.logged }), hint: t('summary_30days') });
  if (cards.length === 0) return null;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 10 }}>
      {cards.map((c) => (
        <View key={c.title} style={{
          width: 140, borderRadius: 20, padding: 14, gap: 2,
          backgroundColor: c.alarm ? '#FDE3E4' : '#fff', borderWidth: 2, borderColor: c.alarm ? '#F6C9CC' : colors.border,
        }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.muted }}>{c.title}</Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: c.alarm ? '#8F2B31' : colors.ink }}>{c.value}</Text>
          <Text style={{ fontSize: 12, color: colors.muted }}>{c.hint}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

// курение: если дневник расходится с анкетой, предлагаем обновить ответ
function SmokingInsight({ t, stats, answers, onUpdateAnswers }) {
  if (!answers || !onUpdateAnswers) return null;
  const smoked = stats.habits.smoking || 0;

  if (smoked >= 5 && answers.smoking !== 2) {
    return (
      <Card style={{ gap: 10 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.ink }}>{t('smoking_title')}</Text>
        <Text style={{ fontSize: 14, lineHeight: 20, color: colors.muted }}>{t('smoking_text', { n: smoked })}</Text>
        <Button title={t('smoking_update')} onPress={() => onUpdateAnswers({ smoking: 2 })} />
      </Card>
    );
  }
  if (smoked === 0 && stats.logged >= 10 && answers.smoking === 2) {
    return (
      <Card style={{ gap: 10 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.ink }}>{t('smoking_title')}</Text>
        <Text style={{ fontSize: 14, lineHeight: 20, color: colors.muted }}>{t('smoking_quit_text')}</Text>
        <Button title={t('smoking_quit')} variant="outline" onPress={() => onUpdateAnswers({ smoking: 1 })} />
      </Card>
    );
  }
  return null;
}

// что отмечено в выбранном дне + кнопка открыть отметки
function DaySummary({ t, today, date, day, onOpen }) {
  const marks = [...(day.period ? [t('period')] : []), ...day.symptoms.map((s) => t('sym_' + s))];
  return (
    <Pressable onPress={onOpen}>
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: colors.ink }}>
            {date === today ? t('today') : formatDate(date)}
          </Text>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.primary }}>{t('act_edit')}</Text>
        </View>
        <Text style={{ fontSize: 15, lineHeight: 21, color: marks.length ? colors.ink : colors.muted }}>
          {marks.length ? marks.join(', ') : t('day_empty')}
        </Text>
        {!!day.note && <Text style={{ fontSize: 14, color: colors.muted }}>{day.note}</Text>}
      </Card>
    </Pressable>
  );
}

// ---------- экран отметок одного дня ----------

function DayEditor({ t, today, date, day, section, onUpdate, onClose }) {
  // показываем только разделы этой кнопки; без неё (нажали на день) - все
  const keys = SECTIONS[section];
  const groups = keys ? GROUPS.filter((g) => keys.includes(g.key)) : GROUPS;

  function toggle(group, code) {
    const has = day.symptoms.includes(code);
    let next;
    if (group.single) {
      next = day.symptoms.filter((s) => !group.items.includes(s)); // в группе только один ответ
      if (!has) next.push(code);
    } else {
      next = has ? day.symptoms.filter((s) => s !== code) : [...day.symptoms, code];
    }
    onUpdate({ symptoms: next });
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6 }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.ink }}>
          {date === today ? t('today') : formatDate(date)}
        </Text>
        <Pressable onPress={onClose} hitSlop={12}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: colors.primary }}>{t('done')}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 14 }} keyboardShouldPersistTaps="handled">
        {day.period && groups.some((g) => g.key === 'feel') && (
          <Card style={{ gap: 10 }}>
            <Text style={sectionTitle}>{t('flow')}</Text>
            <View style={{ flexDirection: 'row' }}>
              {FLOWS.map((f) => (
                <Tile key={f} icon={'flow_' + f} label={t('flow_' + f)} on={day.flow === f} onPress={() => onUpdate({ flow: f })} />
              ))}
            </View>
          </Card>
        )}

        {groups.map((g) => (
          <Card key={g.key} style={{ gap: 10 }}>
            <Text style={sectionTitle}>{t(g.title)}</Text>
            {!!g.hint && <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 18 }}>{t(g.hint)}</Text>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {g.items.map((code) => (
                <Tile key={code} icon={code} label={t('sym_' + code)} alarm={g.alarm}
                  on={day.symptoms.includes(code)} onPress={() => toggle(g, code)} />
              ))}
            </View>
          </Card>
        ))}

        <Card style={{ gap: 8 }}>
          <Text style={sectionTitle}>{t('note')}</Text>
          <TextInput
            key={date}
            defaultValue={day.note}
            onEndEditing={(e) => onUpdate({ note: e.nativeEvent.text.trim() })}
            placeholder={t('note_placeholder')} placeholderTextColor="#B7A5AE" multiline
            style={{ minHeight: 48, borderRadius: 16, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 14, paddingTop: 12, fontSize: 16, color: colors.ink }}
          />
          <Text style={{ fontSize: 13, color: colors.muted }}>{t('diary_sub')}</Text>
        </Card>
      </ScrollView>
    </View>
  );
}

// одна отметка: кружок с иконкой и подпись под ним
function Tile({ icon, label, on, onPress, alarm }) {
  const main = alarm ? ALARM : colors.primary;
  const soft = alarm ? '#FDE3E4' : colors.primarySoft;
  return (
    <Pressable onPress={onPress} style={{ width: '33.33%', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 2 }}>
      <View style={{
        width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center',
        backgroundColor: on ? soft : '#fff', borderWidth: 2, borderColor: on ? main : colors.border,
      }}>
        <Icon name={icon} color={on ? main : '#8C7A91'} size={28} />
      </View>
      <Text numberOfLines={3} style={{
        marginTop: 6, fontSize: 12, lineHeight: 15, textAlign: 'center',
        fontWeight: on ? '800' : '600', color: on ? colors.ink : colors.muted,
      }}>{label}</Text>
    </Pressable>
  );
}

// ---------- календарь ----------

function Calendar({ lang, month, setMonth, today, selected, onPick, allDays, predicted }) {
  const year = month.getFullYear();
  const m = month.getMonth();
  const shift = (new Date(year, m, 1).getDay() + 6) % 7; // понедельник = 0
  const count = new Date(year, m + 1, 0).getDate();

  const byDate = {};
  for (const d of allDays) byDate[d.date] = d;

  const cells = [];
  for (let i = 0; i < shift; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(dayKey(new Date(year, m, d)));

  const arrow = (dir) => (
    <Pressable hitSlop={12} onPress={() => setMonth(new Date(year, m + dir, 1))}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} stroke={colors.primary} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );

  return (
    <Card style={{ padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        {arrow(-1)}
        <Text style={{ fontSize: 17, fontWeight: '800', color: colors.ink }}>{MONTHS[lang][m]} {year}</Text>
        {arrow(1)}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS[lang].map((w) => (
          <Text key={w} style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.muted }}>{w}</Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
        {cells.map((key, i) => {
          if (!key) return <View key={'e' + i} style={{ width: '14.28%', height: 44 }} />;
          const d = byDate[key];
          const period = d && d.period;
          const guess = !period && predicted.includes(key);
          const marked = d && d.symptoms.length > 0;
          const future = key > today;
          return (
            <Pressable key={key} onPress={() => onPick(key)} style={{ width: '14.28%', height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{
                width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                backgroundColor: period ? colors.primary : 'transparent',
                borderWidth: key === selected ? 2.5 : guess ? 1.5 : 0,
                borderStyle: guess && key !== selected ? 'dashed' : 'solid',
                borderColor: key === selected ? colors.ink : colors.primary,
              }}>
                <Text style={{
                  fontSize: 15, fontWeight: key === today ? '800' : '600',
                  color: period ? '#fff' : future ? '#C9B8C0' : colors.ink,
                }}>{Number(key.slice(8))}</Text>
              </View>
              {marked && <View style={{ position: 'absolute', bottom: 1, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.lilac }} />}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

// ---------- экран "Отметить месячные" ----------

function PeriodPicker({ t, lang, today, marked, predicted, onCancel, onSave }) {
  const [chosen, setChosen] = useState(new Set(marked));
  const [pending, setPending] = useState(null); // первый день выбран, ждём последний
  const predictedSet = new Set(predicted);
  const scroll = useRef(null); // сразу показываем текущий месяц, он внизу

  function toggle(key) {
    if (key > today) return; // будущее отмечать нельзя
    const next = new Set(chosen);

    // нажали на уже отмеченный день - убираем все месячные подряд вокруг него
    if (next.has(key)) {
      let d = key;
      while (next.has(d)) { next.delete(d); d = addDays(d, 1); }
      d = addDays(key, -1);
      while (next.has(d)) { next.delete(d); d = addDays(d, -1); }
      setChosen(next);
      setPending(null);
      return;
    }

    // первый нажатый день просто запоминаем
    if (!pending) {
      setPending(key);
      return;
    }

    // второй нажатый день - закрашиваем всё между ними
    const from = pending < key ? pending : key;
    const to = pending < key ? key : pending;
    for (let d = from; d <= to; d = addDays(d, 1)) next.add(d);
    setChosen(next);
    setPending(null);
  }

  // три месяца: позапрошлый, прошлый и текущий
  const base = new Date(today.slice(0, 4), Number(today.slice(5, 7)) - 1, 1);
  const months = [-2, -1, 0].map((shift) => new Date(base.getFullYear(), base.getMonth() + shift, 1));

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, gap: 4 }}>
        <Text style={styles.title}>{t('period_edit')}</Text>
        <Text style={{ fontSize: 14, lineHeight: 19, color: colors.muted }}>
          {pending ? t('picker_pending', { d: formatDate(pending) }) : t('picker_hint')}
        </Text>
      </View>
      <ScrollView ref={scroll} onLayout={() => scroll.current?.scrollToEnd({ animated: false })}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {months.map((m) => (
          <PickerMonth key={m.getMonth()} lang={lang} month={m} today={today}
            chosen={chosen} pending={pending} predicted={predictedSet} onToggle={toggle} />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 12, padding: 20, paddingTop: 10, borderTopWidth: 2, borderTopColor: colors.border, backgroundColor: '#fff' }}>
        <View style={{ flex: 1 }}><Button title={t('cancel')} variant="outline" onPress={onCancel} /></View>
        <View style={{ flex: 1 }}><Button title={t('save')} onPress={() => onSave([...chosen])} /></View>
      </View>
    </View>
  );
}

// один месяц на экране выбора: число, под ним кружок с галочкой
function PickerMonth({ lang, month, today, chosen, pending, predicted, onToggle }) {
  const year = month.getFullYear();
  const m = month.getMonth();
  const shift = (new Date(year, m, 1).getDay() + 6) % 7;
  const count = new Date(year, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < shift; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(dayKey(new Date(year, m, d)));

  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontSize: 17, fontWeight: '800', color: colors.ink, textAlign: 'center', marginBottom: 8 }}>
        {MONTHS[lang][m]} {year}
      </Text>
      <View style={{ flexDirection: 'row', marginBottom: 4 }}>
        {WEEKDAYS[lang].map((w) => (
          <Text key={w} style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: colors.muted }}>{w}</Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((key, i) => {
          if (!key) return <View key={'e' + i} style={{ width: '14.28%', height: 58 }} />;
          const on = chosen.has(key);
          const wait = key === pending; // первый выбранный день, ждём второй
          const guess = !on && !wait && predicted.has(key);
          const future = key > today;
          return (
            <Pressable key={key} onPress={() => onToggle(key)} style={{ width: '14.28%', height: 58, alignItems: 'center', gap: 3 }}>
              <Text style={{ fontSize: 15, fontWeight: key === today ? '800' : '600', color: on || wait || guess ? colors.primary : future ? '#C9B8C0' : colors.ink }}>
                {Number(key.slice(8))}
              </Text>
              <View style={{
                width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
                backgroundColor: on ? colors.primary : wait ? colors.primarySoft : 'transparent',
                borderWidth: on ? 0 : wait ? 2.5 : 1.5, borderStyle: guess ? 'dashed' : 'solid',
                borderColor: wait || guess ? colors.primary : future ? '#E6D7DD' : colors.border,
              }}>
                {(on || guess) && (
                  <Svg width={16} height={16} viewBox="0 0 24 24">
                    <Path d="M5 12.5l4.5 4.5L19 7" stroke={on ? '#fff' : colors.primary} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ---------- вспомогательное ----------

// что было за последние 30 дней: сколько дней с записями, привычки, тревожные симптомы
function last30days(allDays, today) {
  const from = addDays(today, -30);
  const recent = allDays.filter((d) => d.date >= from && d.date <= today);
  const habits = {};
  for (const code of ['smoking', 'alcohol', 'new_partner', 'sex_unprotected', 'pills_missed']) {
    habits[code] = recent.filter((d) => d.symptoms.includes(code)).length;
  }
  return { logged: recent.length, habits, alarms: recentAlarms().length };
}

// '2026-12-23' -> '23.12.2026'
function formatDate(key) {
  return `${key.slice(8)}.${key.slice(5, 7)}.${key.slice(0, 4)}`;
}

const sectionTitle = { fontSize: 16, fontWeight: '800', color: colors.ink };
