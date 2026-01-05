import { authenticateUser, getUserDetailsByUserID } from '@/api';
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
  login: (email: string, password: string) => Promise<boolean>;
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
      if (response?.data) {
        const fetchedDetails = response.data;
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
          setUser(storedUser);

          if (storedUser?.user_id) {
            await fetchAndSetFullUserDetails(storedUser.user_id);
            // Sync push token on app start if user exists
            if (storedUser.employee_id) {
              registerPushToken(storedUser.employee_id);
            }
          } else {
            console.warn("Stored user data missing user_id. Cannot fetch full details.");
            setUser(null);
          }
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error('Error during initial auth check or detail load:', error);
        setUser(null);
      } finally {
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

  const login = async (email: string, password: string): Promise<boolean> => {
    setIsAuthInitializing(true);
    setTabsContentReady(false);
    let loginSuccessful = false;
    try {
      const response = await authenticateUser(email, password);

      if (response?.data) {
        const authData = response.data;

        if (!authData.user_id) {
          console.error("Authentication response is missing user_id.");
          return false;
        }

        await AsyncStorage.setItem('user', JSON.stringify(authData));
        setUser(authData);

        await fetchAndSetFullUserDetails(authData.user_id);

        // Sync push token after successful login
        if (authData.employee_id) {
          registerPushToken(authData.employee_id);
        }

        loginSuccessful = true;
      }
      return loginSuccessful;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    } finally {
      setIsAuthInitializing(false);
    }
  };

  const logout = async () => {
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
        key.endsWith('_attendance_sessions') ||
        key.endsWith('_attendance_sessions_date') ||
        key.endsWith('_break_status') ||
        key.endsWith('_break_start_time') ||
        key.endsWith('_breaks_data')
      );
      if (sessionKeys.length > 0) {
        await AsyncStorage.multiRemove(sessionKeys);
      }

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
  };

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