// src/tabs/utils/TabsLoadingContext.tsx
import React, { createContext, ReactNode, useContext, useState } from 'react';

type TabsLoadingContextType = {
  isTabsContentReady: boolean;
  setTabsContentReady: (ready: boolean) => void;
  isTabBarHidden: boolean;
  setTabBarHidden: (hidden: boolean) => void;
};

const TabsLoadingContext = createContext<TabsLoadingContextType | undefined>(undefined);

export function TabsLoadingProvider({ children }: { children: ReactNode }) {
  const [isTabsContentReady, setTabsContentReady] = useState(false);
  const [isTabBarHidden, setTabBarHidden] = useState(false);

  return (
    <TabsLoadingContext.Provider value={{ 
      isTabsContentReady, 
      setTabsContentReady,
      isTabBarHidden,
      setTabBarHidden
    }}>
      {children}
    </TabsLoadingContext.Provider>
  );
}

export function useTabsLoading() {
  const context = useContext(TabsLoadingContext);
  if (!context) {
    throw new Error('useTabsLoading must be used within a TabsLoadingProvider');
  }
  return context;
}