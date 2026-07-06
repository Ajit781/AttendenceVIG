// tabs/_layout.tsx
import { useAuth } from "@/context/auth-context";
import { ThemeProvider, useTheme } from "@/context/theme-context";
import { BlurView } from "expo-blur";
import { Redirect, Tabs } from "expo-router";
import { FileText, Chrome as Home, User } from "lucide-react-native";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Toaster } from "sonner-native";
import {
  useTabsLoading,
} from "../../context/TabsLoadingContext"; // Import the new context

function TabLayoutInner() {
  const { colors } = useTheme();
  const { isAuthInitializing, isLoggingOut, user } = useAuth();
  const { isTabsContentReady, setTabsContentReady, isTabBarHidden } = useTabsLoading(); // Consume the new context
  const insets = useSafeAreaInsets();

  console.log("HI tabs");

  // 1. Only show blocking loader during Logout
  if (isLoggingOut) {
    console.log("TabLayout: Global Auth is logging out");
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // 2. If Auth is done, but there's no user, redirect to login (safety net)
  if (!user && !isAuthInitializing) {
    return <Redirect href="/(auth)" />;
  }

  // Determine if we should show the full-screen loader
  const isLoading = isAuthInitializing || !isTabsContentReady;

  // 4. Everything is ready, render the actual Tabs navigator.
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            display: isTabBarHidden ? 'none' : 'flex',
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

      {/* Full-screen blur overlay that covers EVERYTHING including bottom tabs */}
      {isLoading && (
        <View style={styles.blurContainer}>
          <BlurView
            intensity={80}
            style={StyleSheet.absoluteFill}
            tint={colors.card === "#1E293B" ? "dark" : "light"}
          />
          <View style={[styles.loaderOverlay, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loaderText, { color: colors.text }]}>Refreshing workspace...</Text>
          </View>
        </View>
      )}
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

const styles = StyleSheet.create({
  blurContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    justifyContent: "center",
    alignItems: "center",
  },
  loaderOverlay: {
    padding: 30,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    width: "80%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 12,
    borderWidth: 1,
  },
  loaderText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
});
