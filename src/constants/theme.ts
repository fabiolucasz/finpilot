/**
 * FinPilot Design System Theme Tokens
 */

export const colors = {
  // Backgrounds
  background: "#0B0F19",
  surface: "#111827",
  surfaceElevated: "#1F2937",
  surfaceHover: "#2D3748",

  // Borders & Dividers
  border: "#374151",
  borderSubtle: "#1F2937",
  borderFocus: "#3B82F6",

  // Brand / Accents
  primary: "#3B82F6",
  primaryHover: "#2563EB",
  primarySubtle: "rgba(59, 130, 246, 0.15)",

  // Financial Semantics
  income: "#10B981",
  incomeSubtle: "rgba(16, 185, 129, 0.15)",
  expense: "#EF4444",
  expenseSubtle: "rgba(239, 68, 68, 0.15)",
  warning: "#F59E0B",
  warningSubtle: "rgba(245, 158, 11, 0.15)",
  info: "#06B6D4",

  // Text
  textPrimary: "#FFFFFF",
  textSecondary: "#E5E7EB",
  textMuted: "#9CA3AF",
  textDisabled: "#6B7280",

  // Overlays
  overlay: "rgba(0, 0, 0, 0.7)",

  // Common & UI Elements
  white: "#FFFFFF",
  danger: "#EF4444",
  secondary: "#6366F1",
  gray300: "#D1D5DB",
  gray500: "#6B7280",
  gray600: "#4B5563",
  gray700: "#374151",
  gray800: "#1F2937",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radii = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const typography = {
  h1: { fontSize: 28, fontWeight: "700" as const, lineHeight: 34 },
  h2: { fontSize: 22, fontWeight: "600" as const, lineHeight: 28 },
  h3: { fontSize: 18, fontWeight: "600" as const, lineHeight: 24 },
  body: { fontSize: 15, fontWeight: "400" as const, lineHeight: 22 },
  bodyBold: { fontSize: 15, fontWeight: "600" as const, lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: "400" as const, lineHeight: 18 },
  amount: { fontSize: 24, fontWeight: "700" as const, letterSpacing: -0.5 },
};
