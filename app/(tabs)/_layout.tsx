// tabs/_layout.tsx
import { useAuth } from "@/context/auth-context";
import { ThemeProvider, useTheme } from "@/context/theme-context";
import { AlertProvider } from "@/hooks/use-custom-alert";
import { Redirect, Tabs } from "expo-router";
import { FileText, Chrome as Home, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Toaster } from "sonner-native";
import { ActivityIndicator, View, Text } from "react-native";
import {
  useTabsLoading,
} from "../../context/TabsLoadingContext"; // Import the new context

function TabLayoutInner() {
  const { colors } = useTheme();
  const { isAuthInitializing, isLoggingOut, user } = useAuth();
  const { isTabsContentReady, setTabsContentReady } = useTabsLoading(); // Consume the new context
  const insets = useSafeAreaInsets();

  console.log("HI tabs");

  // 1. Show global Auth loading if AuthContext is busy (e.g., during logout or initial auth check)
  // if (isAuthInitializing || isLoggingOut) {
  //   console.log("TabLayout: Global Auth is loading");
  //   return (
  //     <View
  //       style={{
  //         flex: 1,
  //         justifyContent: "center",
  //         alignItems: "center",
  //         backgroundColor: colors.background,
  //       }}
  //     >
  //       <ActivityIndicator size="large" color={colors.primary} />
  //     </View>
  //   );
  // }

  // 2. If Auth is done, but there's no user, redirect to login (safety net)
  if (!user) {
    return <Redirect href="/(auth)" />;
  }

  // 3. If Auth is done and user exists, but the *initial tab content is not ready*,
  //    show a loading indicator for the tabs themselves. This covers the "white page" flicker.
  // if (!isTabsContentReady) {
  //   console.log(
  //     "TabLayout: Waiting for tab content to be ready (isTabsContentReady = false)"
  //   );
  //   return (
  //     <View
  //       style={{
  //         flex: 1,
  //         justifyContent: "center",
  //         alignItems: "center",
  //         backgroundColor: colors.background,
  //       }}
  //     >
  //       <ActivityIndicator size="large" color={colors.primary} />
  //       <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>
  //         Loading your workspace...
  //       </Text>
  //     </View>
  //   );
  // }

  // 4. Everything is ready, render the actual Tabs navigator.
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            paddingBottom: 8,
            paddingTop: 8,
            height: insets.bottom + 60,
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: "600",
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ size, color }) => <Home size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="leave"
          options={{
            title: "Leave",
            tabBarIcon: ({ size, color }) => (
              <FileText size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: "Profile",
            tabBarIcon: ({ size, color }) => <User size={size} color={color} />,
          }}
        />
      </Tabs>
      <Toaster />
    </>
  );
}

export default function TabLayout() {
  // Wrap TabLayoutInner with the TabsLoadingProvider to make its context available
  return (
    <ThemeProvider>
      {/* <AlertProvider> */}
        <TabLayoutInner />
      {/* </AlertProvider> */}
    </ThemeProvider>
  );
}
