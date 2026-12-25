import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { health } from '../api';
import { Button, Card, LinkText, styles } from '../components';
import { DEFAULT_API_URL } from '../config';
import { getValue, setValue } from '../db';
import { scheduleIn } from '../notify';
import { colors } from '../theme';

export default function Profile({ t, lang, setLang, onErase }) {
  const [url, setUrl] = useState(getValue('api_url', DEFAULT_API_URL));

  function saveUrl(value) {
    setUrl(value);
    setValue('api_url', value.trim());
  }

  async function check() {
    try {
      await health();
      Alert.alert(t('server_ok'));
    } catch (e) {
      Alert.alert(t('server_error'));
    }
  }

  async function testNotification() {
    const ok = await scheduleIn(5, 'Saqta', t('test_notification_text'));
    if (!ok) Alert.alert(t('reminder_denied'));
  }

  function erase() {
    Alert.alert(t('erase'), t('erase_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: onErase },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{t('profile_title')}</Text>

      <Card style={{ gap: 10 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.ink }}>{t('language')}</Text>
        <View style={{ flexDirection: 'row', backgroundColor: colors.primarySoft, borderRadius: 16, padding: 4 }}>
          {['ru', 'kk'].map((code) => (
            <Pressable key={code} onPress={() => setLang(code)}
              style={{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: lang === code ? '#fff' : 'transparent' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: lang === code ? colors.primary : colors.muted }}>{code === 'ru' ? 'Русский' : 'Қазақша'}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: colors.ink }}>{t('server')}</Text>
        <TextInput value={url} onChangeText={saveUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url"
          style={{ height: 48, borderRadius: 16, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 14, fontSize: 16, color: colors.ink }} />
        <Button title={t('check_server')} variant="outline" onPress={check} />
      </Card>

      <Button title={t('test_notification')} variant="outline" onPress={testNotification} />

      <Text style={[styles.muted, { textAlign: 'center' }]}>{t('anonymous')}</Text>
      <LinkText title={t('erase')} color="#DB4A52" onPress={erase} />
    </ScrollView>
  );
}
