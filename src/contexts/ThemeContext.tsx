// src/contexts/ThemeContext.tsx
import React, { createContext, useContext, ReactNode } from 'react';
import { colors, radius, spacing, typography } from '../constants/design';

type Theme = {
  colors: typeof colors;
  radius: typeof radius;
  spacing: typeof spacing;
  typography: typeof typography;
};

const ThemeContext = createContext<Theme | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const theme: Theme = { colors, radius, spacing, typography };
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
