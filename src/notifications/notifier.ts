import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let permissionRequested = false;

export async function ensureNotificationPermission() {
  if (permissionRequested) return;
  permissionRequested = true;
  await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } });
}

export async function presentNow(title: string, body: string) {
  await ensureNotificationPermission();
  await Notifications.scheduleNotificationAsync({ content: { title, body, sound: true }, trigger: null });
}
