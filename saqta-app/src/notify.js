// Local notifications (work without a server, also in Expo Go)
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function allowed() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const res = await Notifications.requestPermissionsAsync();
  return res.granted || res.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

export async function scheduleAt(date, title, body) {
  if (!(await allowed())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  });
  return true;
}

// reminder one month before the screening year starts (10:00); if that is in the past: tomorrow
export function reminderDate(screeningYear) {
  const date = new Date(screeningYear - 1, 11, 1, 10, 0);
  if (date.getTime() > Date.now()) return date;
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
  tomorrow.setHours(10, 0, 0, 0);
  return tomorrow;
}

export const scheduleIn = (seconds, title, body) =>
  scheduleAt(new Date(Date.now() + seconds * 1000), title, body);
