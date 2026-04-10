const palette = {
  primary: '#00F2FF',     // Cyber Neon Blue
  secondary: '#7000FF',   // Purple/Violet
  accent: '#FF0055',      // Raspberry/Neon Pink
  background: '#0A0E14',  // Dark Deep Space
  surface: '#161B22',     // Lighter Dark
  text: '#FFFFFF',
  textSecondary: '#8B949E',
  success: '#00FF94',
  error: '#FF3B3B',
  warning: '#FFD700',
  gold: '#FFD700',
  card: '#0D1117',
  border: '#1F2937',
  tint: '#00F2FF',
  icon: '#8B949E',
  tabIconDefault: '#8B949E',
  tabIconSelected: '#00F2FF',
};

export const Colors = {
  light: palette,
  dark: palette,
  ...palette,
  glow: {
    shadowColor: '#00F2FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 5,
  }
};

export const Fonts = {
  rounded: 'System', // Fallback to System if no custom font is loaded
  mono: 'SpaceMono',
};
