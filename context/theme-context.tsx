import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

type Theme = {
  background: string;
  card: string;
  text: string;
  textSecondary: string;
  primary: string;
  primaryLight: string;
  secondary: string;
  success: string;
  warning: string;
  error: string;
  border: string;
  backgroundGradient: [string, string]; // Added backgroundGradient
};

const lightTheme: Theme = {
  background: '#F8FAFC',
  card: '#FFFFFF',
  text: '#1E293B',
  textSecondary: '#64748B',
  primary: '#6366F1',
  primaryLight: '#8B5CF6',
  secondary: '#EC4899',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  border: '#E2E8F0',
  backgroundGradient: ['#667eea', '#764ba2'], // Added backgroundGradient
};

const darkTheme: Theme = {
  background: '#0F172A',
  card: '#1E293B',
  text: '#F1F5F9',
  textSecondary: '#94A3B8',
  primary: '#6366F1',
  primaryLight: '#8B5CF6',
  secondary: '#EC4899',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  border: '#334155',
  backgroundGradient: ['#1e3a8a', '#1e293b'], // Added backgroundGradient
};

type ThemeContextType = {
  colors: Theme;
  isDark: boolean;
  toggleTheme: () => void;
};

const THEME_KEY = "app-theme-dark-mode";

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load theme preference on mount
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(THEME_KEY);
        if (stored !== null) {
          setIsDark(stored === "true");
        }
      } catch (e) {
        // Fallback to default (light mode)
      } finally {
        setIsLoaded(true);
      }
    })();
  }, []);

  // Save theme preference when changed
  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      AsyncStorage.setItem(THEME_KEY, (!prev).toString());
      return !prev;
    });
  }, []);

  const colors = isDark ? darkTheme : lightTheme;

  // Optionally, you may want to prevent rendering children before theme loads
  if (!isLoaded) {
    return null; // Or a splash screen
  }

  return (
    <ThemeContext.Provider value={{ colors, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}