import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabBar } from './src/components';
import { clearAll, getValue, setValue } from './src/db';
import { makeT } from './src/i18n';
import Chat from './src/screens/Chat';
import Diary from './src/screens/Diary';
import Profile from './src/screens/Profile';
import Questionnaire from './src/screens/Questionnaire';
import Result from './src/screens/Result';
import Welcome from './src/screens/Welcome';
import { colors } from './src/theme';

function Main() {
  const insets = useSafeAreaInsets();
  const [lang, setLangState] = useState(getValue('lang', 'ru'));
  const [onboarded, setOnboarded] = useState(getValue('onboarded', false));
  const [answers, setAnswers] = useState(getValue('answers', null)); // answers of the questionnaire
  const [tab, setTab] = useState('test');
  // переписка хранится здесь, чтобы не пропадать при переходе между вкладками
  const [messages, setMessages] = useState([]);
  const [chatBusy, setChatBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [keyboard, setKeyboard] = useState(0); // высота клавиатуры: пока она открыта, прячем нижнее меню

  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboard(0));
    const showAndroid = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hideAndroid = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); showAndroid.remove(); hideAndroid.remove(); };
  }, []);

  const t = makeT(lang);

  function setLang(code) {
    setValue('lang', code);
    setLangState(code);
  }

  // дневник может поправить один ответ анкеты (например, курение)
  function updateAnswers(patch) {
    const next = { ...answers, ...patch };
    setValue('answers', next);
    setAnswers(next);
    setRefreshKey(refreshKey + 1);
  }

  function finishQuestionnaire(result) {
    setValue('answers', result);
    setAnswers(result);
    setRefreshKey(refreshKey + 1);
  }

  function erase() {
    clearAll();
    setAnswers(null);
    setMessages([]);
    setOnboarded(false);
    setLangState('ru');
    setTab('test');
  }

  function changeTab(next) {
    if (next === 'test') setRefreshKey(refreshKey + 1); // recalculate with fresh diary data
    setTab(next);
  }

  let screen;
  if (!onboarded) {
    screen = <Welcome t={t} lang={lang} setLang={setLang} onDone={() => { setValue('onboarded', true); setOnboarded(true); }} />;
  } else {
    let content;
    if (tab === 'test') {
      content = answers
        ? <Result t={t} lang={lang} answers={answers} refreshKey={refreshKey} onRetake={() => setAnswers(null)} />
        : <Questionnaire t={t} lang={lang} onFinish={finishQuestionnaire} />;
    } else if (tab === 'diary') {
      content = <Diary t={t} lang={lang} answers={answers} onUpdateAnswers={updateAnswers}
        onChanged={() => setRefreshKey(refreshKey + 1)} />;
    } else if (tab === 'chat') {
      content = <Chat t={t} answers={answers} messages={messages} setMessages={setMessages}
        busy={chatBusy} setBusy={setChatBusy} />;
    } else {
      content = <Profile t={t} lang={lang} setLang={setLang} onErase={erase} />;
    }
    screen = (
      <>
        <View style={{ flex: 1, paddingBottom: keyboard }}>{content}</View>
        {keyboard === 0 && <TabBar active={tab} onChange={changeTab} t={t} bottomInset={insets.bottom} />}
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top, paddingBottom: onboarded ? 0 : insets.bottom }}>
      {screen}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Main />
    </SafeAreaProvider>
  );
}
