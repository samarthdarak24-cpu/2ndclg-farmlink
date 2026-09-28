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
  mode: 'live',
  setMode: () => {},
  toggleMode: () => {},
  isLive: true,
  isDemo: false,
});

export function AppModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AppMode>(() => {
    const stored = localStorage.getItem('kisanexus_mode');
    // Default to 'live'. The backend is the source of truth: in demo mode every
    // mutation (place order, pay, ship) was written to the local Dexie store
    // only, and the next syncFromBackend() call replaced that table with the
    // server's rows — so orders looked like they succeeded and then silently
    // vanished, and never reached the farmer/FPO side at all.
    // 'demo' stays available as an explicit offline sandbox via the toggle.
    return stored === 'demo' ? 'demo' : 'live';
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
