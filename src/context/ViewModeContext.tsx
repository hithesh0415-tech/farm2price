import React, { createContext, useContext, useState } from 'react';

type ViewMode = 'website' | 'mobile';

interface ViewModeContextValue {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  isEmbedded: boolean;
}

const ViewModeContext = createContext<ViewModeContextValue | undefined>(undefined);

export function ViewModeProvider({ children }: { children: React.ReactNode }) {
  const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;
  const [viewMode, setViewMode] = useState<ViewMode>('website');

  return (
    <ViewModeContext.Provider
      value={{
        viewMode: isEmbedded ? 'website' : viewMode,
        setViewMode,
        isEmbedded,
      }}
    >
      {children}
    </ViewModeContext.Provider>
  );
}

export function useViewMode() {
  const ctx = useContext(ViewModeContext);
  if (!ctx) throw new Error('useViewMode must be used within ViewModeProvider');
  return ctx;
}
