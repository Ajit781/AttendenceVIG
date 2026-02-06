import { savePushToken } from '@/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const PUSH_TOKEN_KEY = 'last_synced_push_token_';

export async function registerPushToken(emp_id?: string) {
  try {
    if (!Device.isDevice) {
      // console.log("Push notifications require a physical device");
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("Permission for notifications not granted");
      return null;
    }

    const token = (await Notifications.getExpoPushTokenAsync()).data;
    console.log("Expo Push Token:", token);

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#6366f1",
      });
    }

    // --- Sync Logic ---
    if (emp_id) {
      const storageKey = `${PUSH_TOKEN_KEY}${emp_id}`;
      const lastSyncedToken = await AsyncStorage.getItem(storageKey);

      if (lastSyncedToken !== token) {
        console.log(`[PushSync] Token changed or not synced. Sending to server...`);
        const result = await savePushToken(emp_id, token);

        if (result && (result.status === 200 || result.status === 0)) {
          await AsyncStorage.setItem(storageKey, token);
          console.log(`[PushSync] Token synced and stored for ${emp_id}`);
        }
      } else {
        console.log(`[PushSync] Token already up to date for ${emp_id}`);
      }
    }

    return token;
  } catch (err) {
    console.log("Error registering push token:", err);
    return null;
  }
}
