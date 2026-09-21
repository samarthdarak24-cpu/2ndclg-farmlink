import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

type AppMode = 'demo' | 'live';

interface AppModeContextType {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  toggleMode: () => void;
  isLive: boolean;
  isDemo: boolean;
}

const AppModeContext = createContext<AppModeContextType>({
  mode: 'demo',
  setMode: () => {},
  toggleMode: () => {},
  isLive: false,
  isDemo: true,
});

export function AppModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AppMode>(() => {
    const stored = localStorage.getItem('kisanexus_mode');
    return (stored as AppMode) || 'demo';
  });

  useEffect(() => {
    localStorage.setItem('kisanexus_mode', mode);
    window.dispatchEvent(new CustomEvent('kisanexus:mode-change', { detail: { mode } }));
  }, [mode]);

  const toggleMode = useCallback(() => {
    setMode(prev => prev === 'demo' ? 'live' : 'demo');
  }, []);

  return (
    <AppModeContext.Provider value={{ mode, setMode, toggleMode, isLive: mode === 'live', isDemo: mode === 'demo' }}>
      {children}
    </AppModeContext.Provider>
  );
}

export function useAppMode() {
  return useContext(AppModeContext);
}

export default AppModeContext;
