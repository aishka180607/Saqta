import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { chat } from '../api';
import { Logo } from '../components';
import { colors } from '../theme';

export default function Chat({ t, answers, messages, setMessages, busy, setBusy }) {
  const [input, setInput] = useState('');
  const scroll = useRef(null);

  async function send(text) {
    const question = (text ?? input).trim();
    if (!question || busy) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setBusy(true);
    try {
      const res = await chat(question, answers);
      setMessages((m) => [...m, { role: 'assistant', text: res.answer }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', text: t('chat_error') }]);
    } finally {
      setBusy(false);
    }
  }

  // приветствие всегда первое и на текущем языке
  const shown = [{ role: 'assistant', text: t('chat_hello') }, ...messages];
  const suggestions = ['chat_s1', 'chat_s2', 'chat_s3', 'chat_s4'];

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12 }}>
        <Logo size={38} />
        <View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.ink }}>{t('chat_title')}</Text>
          <Text style={{ fontSize: 13, color: colors.muted }}>{t('chat_sub')}</Text>
        </View>
      </View>

      <ScrollView ref={scroll} style={{ flex: 1 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        onLayout={() => scroll.current?.scrollToEnd({ animated: false })}
        contentContainerStyle={{ padding: 20, gap: 12 }}>
        {shown.map((m, i) => (
          <View key={i} style={m.role === 'user'
            ? { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: colors.primary, borderRadius: 22, borderBottomRightRadius: 6, padding: 14 }
            : { alignSelf: 'flex-start', maxWidth: '86%', backgroundColor: '#fff', borderWidth: 2, borderColor: colors.border, borderRadius: 22, borderBottomLeftRadius: 6, padding: 14 }}>
            <Text style={{ fontSize: 16, lineHeight: 22, color: m.role === 'user' ? '#fff' : colors.ink }}>{m.text}</Text>
          </View>
        ))}
        {busy && <View style={{ alignSelf: 'flex-start', padding: 8 }}><ActivityIndicator color={colors.primary} /></View>}
      </ScrollView>

      {/* flexShrink: 0 - подсказки не сжимаются, когда открыта клавиатура */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingTop: 8, paddingBottom: 10 }}>
        {suggestions.map((key) => (
          <Pressable key={key} onPress={() => send(t(key))} style={{ backgroundColor: colors.primarySoft, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 16 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#A12B59' }}>{t(key)}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 20, paddingBottom: 12 }}>
        <TextInput value={input} onChangeText={setInput} onSubmitEditing={() => send()} returnKeyType="send"
          placeholder={t('chat_placeholder')} placeholderTextColor="#7A6A7E"
          style={{ flex: 1, height: 48, borderRadius: 24, backgroundColor: '#fff', borderWidth: 2, borderColor: colors.border, paddingHorizontal: 18, fontSize: 16, color: colors.ink }} />
        <Pressable onPress={() => send()} disabled={busy} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.5 : 1 }}>
          <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M12 19V5M6 11l6-6 6 6" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
        </Pressable>
      </View>
    </View>
  );
}
