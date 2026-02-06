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
  primary: '#1E88E5',
  primaryLight: '#42A5F5',
  secondary: '#FF9800',
  success: '#66BB6A',
  warning: '#FFC107',
  error: '#EF4444',
  border: '#E2E8F0',
  backgroundGradient: ['#1E88E5', '#42A5F5'], // Company blue gradient
};

const darkTheme: Theme = {
  background: '#0A0E1A',
  card: '#151B2E',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  primary: '#42A5F5',
  primaryLight: '#64B5F6',
  secondary: '#FFB74D',
  success: '#81C784',
  warning: '#FFD54F',
  error: '#EF5350',
  border: '#1E293B',
  backgroundGradient: ['#0D47A1', '#1976D2'], // Deep company blue gradient for dark mode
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