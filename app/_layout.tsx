// _layout.tsx
import SplashScreenComponent from "@/components/splash-screen"; // Re-import your custom splash screen here
import { AuthProvider } from "@/context/auth-context";
import { ThemeProvider } from "@/context/theme-context";
import { AlertProvider } from "@/hooks/use-custom-alert";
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
import { useEffect, useState } from "react";
import {
  TabsLoadingProvider
} from "../context/TabsLoadingContext";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useFrameworkReady();

  const [showCustomSplash, setShowCustomSplash] = useState(true);

  const [fontsLoaded] = useFonts({
    "Inter-Regular": Inter_400Regular,
    "Inter-SemiBold": Inter_600SemiBold,
    "Inter-Bold": Inter_700Bold,
  });

  useEffect(() => {
    const handleInitialSplash = async () => {
      if (fontsLoaded) {
        await SplashScreen.hideAsync();
        setTimeout(() => {
          setShowCustomSplash(false);
        }, 3000); // 3 seconds
      }
    };

    handleInitialSplash();
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  if (showCustomSplash) {
    return <SplashScreenComponent />;
  }

  return (
    <ThemeProvider>
      <TabsLoadingProvider>
        <AuthProvider>
          {/* <AlertProvider> */}
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(auth)/index" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="+not-found" />
            </Stack>
            <StatusBar style="auto" />
          {/* </AlertProvider> */}
        </AuthProvider>
      </TabsLoadingProvider>
    </ThemeProvider>
  );
}
