// _layout.tsx
import SplashScreenComponent from "@/components/splash-screen";
import { AuthProvider } from "@/context/auth-context";
import { ThemeProvider } from "@/context/theme-context";
import { useFrameworkReady } from "@/hooks/useFrameworkReady";
import {
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { TabsLoadingProvider } from "../context/TabsLoadingContext";

// 🟦 ADD NOTIFICATIONS
import * as Notifications from "expo-notifications";
import { registerPushToken } from "../utils/RegisterPushToken";

SplashScreen.preventAutoHideAsync();

// 🟦 Notification Handler (global)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// 🟦 Define Native Action Categories
if (Platform.OS !== 'web') {
  Notifications.setNotificationCategoryAsync('attendance-actions', [
    {
      identifier: 'check-in',
      buttonTitle: 'Check In Now ⏰',
      options: { opensAppToForeground: true },
    },
    {
      identifier: 'dismiss',
      buttonTitle: 'Dismiss',
      options: { opensAppToForeground: false },
    },
  ]);
}

export default function RootLayout() {
  useFrameworkReady();

  const [showCustomSplash, setShowCustomSplash] = useState(true);

  const [fontsLoaded] = useFonts({
    "Inter-Regular": Inter_400Regular,
    "Inter-SemiBold": Inter_600SemiBold,
    "Inter-Bold": Inter_700Bold,
  });

  // 🟦 Notification listeners
  const notifReceived = useRef<Notifications.Subscription | null>(null);
  const notifTapped = useRef<Notifications.Subscription | null>(null);

  useEffect(() => {
    if (fontsLoaded) {
      // Hide native splash immediately
      SplashScreen.hideAsync();

      // Keep custom splash for 3 seconds
      const timer = setTimeout(() => {
        setShowCustomSplash(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [fontsLoaded]);

  // 🟦 Register notifications
  useEffect(() => {
    registerPushToken();

    notifReceived.current = Notifications.addNotificationReceivedListener((n) => {
      // console.log("📩 Notification Received:", n);
    });

    notifTapped.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        // console.log("👆 Notification Tapped:", response);
      }
    );

    return () => {
      if (notifReceived.current) notifReceived.current.remove();
      if (notifTapped.current) notifTapped.current.remove();
    };
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      {!fontsLoaded ? null : (
        showCustomSplash ? (
          <SplashScreenComponent />
        ) : (
          <ThemeProvider>
            <TabsLoadingProvider>
              <AuthProvider>
                <Stack screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: '#F8FAFC' }
                }}>
                  <Stack.Screen name="(auth)/index" />
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="+not-found" />
                </Stack>
                <StatusBar style="auto" />
              </AuthProvider>
            </TabsLoadingProvider>
          </ThemeProvider>
        )
      )}
    </View>
  );
}
