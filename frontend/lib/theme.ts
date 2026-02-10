/**
 * Zentrale Theme-Konfiguration.
 * Branchen-Primärfarbe kommt aus Industry-Context (useIndustryConfig().primaryColor).
 */

export const industryThemes: Record<string, { primary: string; name: string }> = {
  energy: { primary: '#10B981', name: 'Energy' },
  telco: { primary: '#E20074', name: 'Telco' },
  neutral: { primary: '#3B82F6', name: 'Copilot' },
};

export const theme = {
  // Primärfarbe (Fallback; in Simulation/Start wird Industry-Primärfarbe genutzt)
  primary: {
    DEFAULT: industryThemes.neutral.primary,
    light: '#FF4DA6',
    dark: '#B8005C',
    hover: '#B8005C',    // Hover-Farbe (normalerweise dark)
  },

  // Sekundärfarben
  secondary: {
    DEFAULT: '#6B7280',
    light: '#9CA3AF',
    dark: '#4B5563',
  },

  // Status-Farben
  status: {
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#3B82F6',
  },

  // Grautöne
  gray: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
  },

  // Hintergrundfarben
  background: {
    DEFAULT: '#FFFFFF',
    secondary: '#F9FAFB',
    tertiary: '#F3F4F6',
  },

  // Textfarben
  text: {
    primary: '#000000',
    secondary: '#374151',
    tertiary: '#6B7280',
    inverse: '#FFFFFF',
  },

  // Border-Farben
  border: {
    DEFAULT: '#E5E7EB',
    light: '#F3F4F6',
    dark: '#D1D5DB',
  },

  // Schatten
  shadow: {
    sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
    DEFAULT: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  },

  // Abstände (Spacing)
  spacing: {
    xs: '0.25rem',   // 4px
    sm: '0.5rem',    // 8px
    md: '1rem',      // 16px
    lg: '1.5rem',    // 24px
    xl: '2rem',      // 32px
    '2xl': '3rem',   // 48px
  },

  // Border-Radius
  radius: {
    sm: '0.25rem',   // 4px
    DEFAULT: '0.5rem', // 8px
    md: '0.75rem',   // 12px
    lg: '1rem',      // 16px
    full: '9999px',
  },
} as const;

// Type für Theme
export type Theme = typeof theme;

// Helper-Funktion um Theme-Werte zu erhalten
export function getThemeValue(path: string): string {
  const keys = path.split('.');
  let value: any = theme;
  for (const key of keys) {
    value = value[key];
    if (value === undefined) {
      console.warn(`Theme value not found: ${path}`);
      return '';
    }
  }
  return value;
}

