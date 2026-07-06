import { authenticateUser, clearAuthToken, getUserDetailsByUserID } from '@/api';
import { useTabsLoading } from '@/context/TabsLoadingContext';
import { registerPushToken } from '@/utils/RegisterPushToken';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { createContext, useContext, useEffect, useState } from 'react';

type User = {
  employee_id: string;
  user_full_name: string;
  designation: string;
  employee_code: string;
  date_of_joining: string;
  office_email: string;
  emp_contact_number: string;
  emp_department: string;
  current_address: string;
  user_id: string; // Crucial for fetching full details
  [key: string]: any;
};

type AuthContextType = {
  user: User | null;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  isAuthInitializing: boolean;
  setReloadUser: (reload: boolean) => void;
  isLoggingOut: boolean;
  fetchAndSetFullUserDetails: (userId: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthInitializing, setIsAuthInitializing] = useState(true);
  const [reloadUser, setReloadUser] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { setTabsContentReady } = useTabsLoading();

  const fetchAndSetFullUserDetails = async (userId: string) => {
    try {
      const response = await getUserDetailsByUserID(userId);
      // Automatically log out if the token is expired (Unauthorized)
      if (response?.status === 4 || response?.message === "Unauthorized") {
        console.warn("Session expired. Manual logout required to refresh session.");
        // We're NO LONGER automatically logging out.
        // await handleLogoutInternal();
        return;
      }

      if (response?.data) {
        const fetchedDetails = response.data;
        if (user?.employee_id && fetchedDetails.employee_id && user.employee_id !== fetchedDetails.employee_id) {
          console.warn(`[Auth] Employee ID CHANGED from ${user.employee_id} to ${fetchedDetails.employee_id}`);
        }
        const updatedUser = {
          ...(user || {}),
          ...fetchedDetails,
          user_id: userId,
        };
        setUser(updatedUser);
        await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      } else {
        console.warn('Failed to fetch full user details for user_id:', userId);
      }
    } catch (error) {
      console.error('Error fetching full user details:', error);
    }
  };

  useEffect(() => {
    const checkAuthAndLoadDetails = async () => {
      setIsAuthInitializing(true);
      setTabsContentReady(false);
      try {
        const userDataString = await AsyncStorage.getItem('user');
        if (userDataString) {
          const storedUser: User = JSON.parse(userDataString);

          // Verify that auth_token also exists — if only user data was restored
          // (e.g. via Android auto-backup) but token is missing, force login
          const authToken = await AsyncStorage.getItem('auth_token');
          if (!authToken) {
            console.warn('[Auth] User data found but no auth_token. Clearing stale session.');
            await AsyncStorage.removeItem('user');
            setUser(null);
            setIsAuthInitializing(false);
            return;
          }

          // Token exists — verify it's still valid with a server call
          if (storedUser?.user_id) {
            try {
              const verifyResponse = await getUserDetailsByUserID(storedUser.user_id);
              if (verifyResponse?.status === 4 || verifyResponse?.message === "Unauthorized") {
                console.warn('[Auth] Token expired/invalid on fresh load. Clearing session.');
                await AsyncStorage.multiRemove(['user', 'auth_token']);
                setUser(null);
                setIsAuthInitializing(false);
                return;
              }
            } catch (verifyError) {
              console.warn('[Auth] Could not verify token (network issue). Using cached data.');
              // Network error — allow cached login so offline usage works
            }
          }

          setUser(storedUser);

          // Non-blocking transition to allow Home screen structure to render
          setIsAuthInitializing(false);

          if (storedUser?.user_id) {
            // Fetch full details in the background
            fetchAndSetFullUserDetails(storedUser.user_id);
            if (storedUser.employee_id) {
              registerPushToken(storedUser.employee_id);
            }
          } else {
            setUser(null);
            setIsAuthInitializing(false);
          }
        } else {
          setUser(null);
          setIsAuthInitializing(false);
        }
      } catch (error) {
        console.error('Error during initial auth check:', error);
        setUser(null);
        setIsAuthInitializing(false);
      }
    };
    checkAuthAndLoadDetails();
  }, []);

  useEffect(() => {
    if (reloadUser && user?.user_id && !isAuthInitializing && !isLoggingOut) {
      setIsAuthInitializing(true);
      fetchAndSetFullUserDetails(user.user_id)
        .finally(() => {
          setIsAuthInitializing(false);
          setReloadUser(false);
        });
    }
  }, [reloadUser, user?.user_id, isAuthInitializing, isLoggingOut]);

  const login = async (email: string, password: string): Promise<{ success: boolean, message?: string }> => {
    setTabsContentReady(false);
    try {
      const response = await authenticateUser(email, password);

      if (response?.data) {
        const authData = response.data;

        if (!authData.user_id) {
          console.error("Authentication response is missing user_id.");
          return { success: false, message: "Authentication response is missing user identity." };
        }

        await AsyncStorage.setItem('user', JSON.stringify(authData));
        setUser(authData);

        // Save credentials for background auto-relogin
        await AsyncStorage.setItem('saved_email', email.trim());
        await AsyncStorage.setItem('saved_password', password);

        // ✅ LOGGING FOR TESTING: Ye check karega ki save hua ya nahi
        console.log("---- SECURE LOGIN CHECK ----");
        console.log("Q: User Details Save Ho Rahi Hain Ya Nahi? A: YES!");
        console.log("Saved Email in Memory: ", await AsyncStorage.getItem('saved_email'));
        console.log("Saved Password in Memory: ", await AsyncStorage.getItem('saved_password') ? "***** (Saved)" : "Not Saved");
        console.log("----------------------------");

        await fetchAndSetFullUserDetails(authData.user_id);

        // Sync push token after successful login
        if (authData.employee_id) {
          registerPushToken(authData.employee_id);
        }

        return { success: true };
      }
      return { success: false, message: response?.message || "Invalid response from server." };
    } catch (error: any) {
      console.log('Login error details:', error);
      let errorMessage = "The employee ID or password you entered is incorrect. Please try again.";

      const errorStr = (error?.message || String(error)).toLowerCase();

      if (errorStr.includes('401') || errorStr.includes('invalid')) {
        errorMessage = "The employee ID or password you entered is incorrect. Please try again.";
      } else if (errorStr.includes('403')) {
        errorMessage = "Access denied. Please contact your administrator.";
      } else if (errorStr.includes('network request failed') || errorStr.includes('failed to fetch')) {
        errorMessage = "Connection error. Please check your internet and try again.";
      }

      return { success: false, message: errorMessage };
    } finally {
      // isAuthInitializing is intentionally not set here to avoid global loading overlay during login
    }
  };

  async function handleLogoutInternal() {
    setIsLoggingOut(true);
    setIsAuthInitializing(true);
    setTabsContentReady(false);

    try {
      await AsyncStorage.multiRemove([
        'user',
        'profileImageUri',
        'userPreferences',
      ]);

      const allKeys = await AsyncStorage.getAllKeys();
      const sessionKeys = allKeys.filter(key =>
        key.startsWith('attendance_sessions_') ||
        key.startsWith('attendance_sessions_date_') ||
        key.startsWith('break_status_') ||
        key.startsWith('break_start_time_') ||
        key.startsWith('attendance_breaks_')
      );
      if (sessionKeys.length > 0) {
        await AsyncStorage.multiRemove(sessionKeys);
      }

      await clearAuthToken();

      // Clear credentials securely on logout
      await AsyncStorage.removeItem('saved_email');
      await AsyncStorage.removeItem('saved_password');

      setUser(null);
      router.replace('/(auth)');

      setTimeout(() => {
        setIsLoggingOut(false);
        setIsAuthInitializing(false);
        setTabsContentReady(false);
      }, 300);

    } catch (error) {
      console.error('Logout error:', error);
      setIsLoggingOut(false);
      setIsAuthInitializing(false);
      setTabsContentReady(false);
    }
  }

  const logout = handleLogoutInternal;

  // Ref to track previous user state to prevent unnecessary redirects on updates
  const prevUserRef = React.useRef<string | undefined>(undefined);

  useEffect(() => {
    // Whenever auth finishes initializing and not logging out, setTabsContentReady according to user
    if (!isAuthInitializing && !isLoggingOut) {
      const currentUserId = user?.user_id;
      const prevUserId = prevUserRef.current;

      if (user) {
        // Only redirect to tabs if we are logging in (coming from no user state)
        // or if it's the very first load and we have a user.
        if (!prevUserId) {
          router.replace('/(tabs)');
        }
        setTabsContentReady(true);
      } else {
        router.replace('/(auth)');
        setTabsContentReady(false);
      }

      prevUserRef.current = currentUserId;
    }
  }, [user, isAuthInitializing, isLoggingOut, setTabsContentReady]);

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthInitializing, setReloadUser, isLoggingOut, fetchAndSetFullUserDetails }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}