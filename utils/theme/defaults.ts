// ============================================================================
// Theme configuration — faithful port of the reference $lib/theme/defaults.
// Defines ThemeConfig, the built-in presets, and helpers (themeToCssVars,
// getImageSize, getGoogleFontsUrl). Currency types are inlined to avoid the
// $lib/currency dependency; values match the reference exactly.
// ============================================================================

export type CurrencyCode = 'CZK' | 'EUR' | 'USD' | 'CNY'
export type CurrencyDisplayMode = 'single' | 'multi' | 'toggle'
export type ExchangeRates = Partial<Record<CurrencyCode, number>>

export interface CurrencyConfig {
  baseCurrency: CurrencyCode
  displayCurrencies: CurrencyCode[]
  displayMode: CurrencyDisplayMode
  rates: ExchangeRates
  showSymbols: boolean
  compactMode: boolean
}

export interface ThemeConfig {
  fonts: { headline: string; body: string; price: string }
  typography: {
    headlineSize: string
    subheadlineSize: string
    bodySize: string
    priceSize: string
    allergenSize: string
    lineSpacing: number
  }
  colors: {
    text: string
    textMuted: string
    price: string
    background: string
    surface: string
    accent: string
    available: string
    unavailable: string
    border: string
  }
  spacing: {
    scale: number
    itemGap: string
    categoryGap: string
    cardPadding?: string
    sectionMargin?: string
    minTouchTarget?: string
  }
  animations?: {
    easeEnter: string
    easeExit: string
    easeSpring: string
    durationQuick: string
    durationNormal: string
    durationSlow: string
    durationPage: string
  }
  display: {
    showCurrencySymbol: boolean
    priceAlignment: 'left' | 'right' | 'dots'
    showImages: boolean
    imageSize: 'small' | 'medium' | 'large'
  }
  tv: { scaleFactor: number; columnCount: number }
  currency: CurrencyConfig
  animationsEnabled?: boolean
  season?: 'valentine' | 'christmas' | 'lunar-new-year' | null
}

export const defaultTheme: ThemeConfig = {
  fonts: {
    headline: 'Georgia, serif',
    body: 'Helvetica Neue, Arial, sans-serif',
    price: 'Helvetica Neue, Arial, sans-serif',
  },
  typography: {
    headlineSize: '1.875rem',
    subheadlineSize: '1.25rem',
    bodySize: '1rem',
    priceSize: '1rem',
    allergenSize: '0.75rem',
    lineSpacing: 1.5,
  },
  colors: {
    text: '#1a1a1a',
    textMuted: '#525252',
    price: '#2d5016',
    background: '#FFFFFF',
    surface: '#FFFFFF',
    accent: '#c45a3b',
    available: '#16a34a',
    unavailable: '#dc2626',
    border: '#e5e5e5',
  },
  spacing: { scale: 1, itemGap: '1rem', categoryGap: '2rem' },
  display: {
    showCurrencySymbol: false,
    priceAlignment: 'right',
    showImages: false,
    imageSize: 'medium',
  },
  tv: { scaleFactor: 1.5, columnCount: 3 },
  currency: {
    baseCurrency: 'CZK',
    displayCurrencies: ['CZK', 'EUR'],
    displayMode: 'single',
    rates: { CZK: 1, EUR: 0.039, USD: 0.042, CNY: 0.31 },
    showSymbols: true,
    compactMode: true,
  },
}

export const themePresets: Record<string, ThemeConfig> = {
  classic: defaultTheme,
  modern: {
    ...defaultTheme,
    fonts: { headline: 'Inter, sans-serif', body: 'Inter, sans-serif', price: 'Inter, sans-serif' },
    colors: { ...defaultTheme.colors, price: '#1e40af', accent: '#3b82f6', surface: '#f8fafc' },
  },
  elegant: {
    ...defaultTheme,
    fonts: {
      headline: 'Playfair Display, serif',
      body: 'Lato, sans-serif',
      price: 'Lato, sans-serif',
    },
    colors: {
      ...defaultTheme.colors,
      text: '#1e293b',
      price: '#7c2d12',
      accent: '#854d0e',
      background: '#fffef7',
      surface: '#fefce8',
    },
  },
  dark: {
    ...defaultTheme,
    colors: {
      text: '#f8fafc',
      textMuted: '#94a3b8',
      price: '#a3e635',
      background: '#0f172a',
      surface: '#1e293b',
      accent: '#f97316',
      available: '#22c55e',
      unavailable: '#ef4444',
      border: '#334155',
    },
  },
  luxury: {
    ...defaultTheme,
    fonts: {
      headline: 'Cormorant Garamond, serif',
      body: 'Inter, sans-serif',
      price: 'DM Mono, monospace',
    },
    typography: {
      headlineSize: '2rem',
      subheadlineSize: '1.5rem',
      bodySize: '1.0625rem',
      priceSize: '1.125rem',
      allergenSize: '0.875rem',
      lineSpacing: 1.65,
    },
    colors: {
      text: '#5D3F37',
      textMuted: '#8D6F67',
      price: '#00B085',
      background: '#FFFFFF',
      surface: '#EFE7CA',
      accent: '#D63330',
      available: '#00B085',
      unavailable: '#E9A754',
      border: '#E5DCC0',
    },
    spacing: {
      scale: 1.5,
      itemGap: '1.5rem',
      categoryGap: '3rem',
      cardPadding: '2rem',
      sectionMargin: '4rem',
      minTouchTarget: '3rem',
    },
    animations: {
      easeEnter: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      easeExit: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      easeSpring: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
      durationQuick: '200ms',
      durationNormal: '400ms',
      durationSlow: '600ms',
      durationPage: '800ms',
    },
    display: { ...defaultTheme.display, showImages: true, imageSize: 'large' },
  },
  fulala: {
    ...defaultTheme,
    fonts: {
      headline: 'Cormorant Garamond, serif',
      body: 'Inter, sans-serif',
      price: 'DM Mono, monospace',
    },
    typography: {
      headlineSize: '1.75rem',
      subheadlineSize: '1.25rem',
      bodySize: '1rem',
      priceSize: '1.125rem',
      allergenSize: '0.8125rem',
      lineSpacing: 1.6,
    },
    colors: {
      text: '#2C2C2C',
      textMuted: '#6B6B6B',
      price: '#16a34a',
      background: '#FFFFFF',
      surface: '#FFFFFF',
      accent: '#E83636',
      available: '#2d5016',
      unavailable: '#dc2626',
      border: '#E8E8E4',
    },
    spacing: {
      scale: 1.25,
      itemGap: '1.25rem',
      categoryGap: '2.5rem',
      cardPadding: '1.25rem',
      sectionMargin: '3rem',
    },
    animations: {
      easeEnter: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      easeExit: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      easeSpring: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
      durationQuick: '200ms',
      durationNormal: '400ms',
      durationSlow: '600ms',
      durationPage: '800ms',
    },
    display: {
      showCurrencySymbol: true,
      priceAlignment: 'right',
      showImages: true,
      imageSize: 'large',
    },
    currency: {
      baseCurrency: 'CZK',
      displayCurrencies: ['CZK', 'EUR'],
      displayMode: 'single',
      rates: { CZK: 1, EUR: 0.039, USD: 0.042, CNY: 0.31 },
      showSymbols: true,
      compactMode: true,
    },
    animationsEnabled: true,
  },
  'fulala-valentine': {
    ...defaultTheme,
    fonts: {
      headline: 'Cormorant Garamond, serif',
      body: 'Inter, sans-serif',
      price: 'DM Mono, monospace',
    },
    typography: {
      headlineSize: '1.75rem',
      subheadlineSize: '1.25rem',
      bodySize: '1rem',
      priceSize: '1.125rem',
      allergenSize: '0.8125rem',
      lineSpacing: 1.6,
    },
    colors: {
      text: '#2C2C2C',
      textMuted: '#6B6B6B',
      price: '#B8860B',
      background: '#FFF8F0',
      surface: '#FFFAF5',
      accent: '#E83636',
      available: '#2d5016',
      unavailable: '#dc2626',
      border: '#E8D8D0',
    },
    spacing: {
      scale: 1.25,
      itemGap: '1.25rem',
      categoryGap: '2.5rem',
      cardPadding: '1.25rem',
      sectionMargin: '3rem',
    },
    animations: {
      easeEnter: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      easeExit: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      easeSpring: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
      durationQuick: '200ms',
      durationNormal: '400ms',
      durationSlow: '600ms',
      durationPage: '800ms',
    },
    display: {
      showCurrencySymbol: true,
      priceAlignment: 'right',
      showImages: true,
      imageSize: 'large',
    },
    currency: {
      baseCurrency: 'CZK',
      displayCurrencies: ['CZK', 'EUR'],
      displayMode: 'single',
      rates: { CZK: 1, EUR: 0.039, USD: 0.042, CNY: 0.31 },
      showSymbols: true,
      compactMode: true,
    },
    animationsEnabled: true,
    season: 'valentine',
  },
}

export function themeToCssVars(theme: ThemeConfig): Record<string, string> {
  const vars: Record<string, string> = {
    '--font-headline': theme.fonts.headline,
    '--font-body': theme.fonts.body,
    '--font-price': theme.fonts.price,
    '--text-headline': theme.typography.headlineSize,
    '--text-subheadline': theme.typography.subheadlineSize,
    '--text-body': theme.typography.bodySize,
    '--text-price': theme.typography.priceSize,
    '--text-allergen': theme.typography.allergenSize,
    '--line-spacing': String(theme.typography.lineSpacing),
    '--color-text': theme.colors.text,
    '--color-text-muted': theme.colors.textMuted,
    '--color-price': theme.colors.price,
    '--color-bg': theme.colors.background,
    '--color-surface': theme.colors.surface,
    '--color-accent': theme.colors.accent,
    '--color-available': theme.colors.available,
    '--color-unavailable': theme.colors.unavailable,
    '--color-border': theme.colors.border,
    '--spacing-scale': String(theme.spacing.scale),
    '--spacing-item-gap': theme.spacing.itemGap,
    '--spacing-category-gap': theme.spacing.categoryGap,
    '--tv-scale-factor': String(theme.tv.scaleFactor),
    '--tv-column-count': String(theme.tv.columnCount),
  }
  if (theme.spacing.cardPadding) vars['--spacing-card-padding'] = theme.spacing.cardPadding
  if (theme.spacing.sectionMargin) vars['--spacing-section-margin'] = theme.spacing.sectionMargin
  if (theme.spacing.minTouchTarget)
    vars['--spacing-min-touch-target'] = theme.spacing.minTouchTarget
  if (theme.season) vars['--season'] = theme.season
  if (theme.animations) {
    vars['--anim-ease-enter'] = theme.animations.easeEnter
    vars['--anim-ease-exit'] = theme.animations.easeExit
    vars['--anim-ease-spring'] = theme.animations.easeSpring
    vars['--anim-duration-quick'] = theme.animations.durationQuick
    vars['--anim-duration-normal'] = theme.animations.durationNormal
    vars['--anim-duration-slow'] = theme.animations.durationSlow
    vars['--anim-duration-page'] = theme.animations.durationPage
  }
  return vars
}

export function getImageSize(size: 'small' | 'medium' | 'large'): {
  width: number
  height: number
} {
  return {
    small: { width: 60, height: 60 },
    medium: { width: 100, height: 100 },
    large: { width: 150, height: 150 },
  }[size]
}

export function getGoogleFontsUrl(theme: ThemeConfig): string | null {
  const fonts = new Set<string>()
  const googleFonts = [
    'Inter',
    'Playfair Display',
    'Lato',
    'Open Sans',
    'Roboto',
    'Merriweather',
    'Source Sans Pro',
    'Montserrat',
    'Raleway',
    'Poppins',
    'Cormorant Garamond',
    'DM Mono',
  ]
  const check = (stack: string) => {
    for (const gf of googleFonts) if (stack.includes(gf)) fonts.add(gf.replace(/ /g, '+'))
  }
  check(theme.fonts.headline)
  check(theme.fonts.body)
  check(theme.fonts.price)
  if (fonts.size === 0) return null
  const families = [...fonts].map(f => `family=${f}:wght@400;500;600;700`)
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`
}
