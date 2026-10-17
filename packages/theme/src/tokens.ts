export interface ThemeTokens {
  colorPrimary: string
  colorSuccess: string
  colorWarning: string
  colorDanger: string
  colorInfo: string
  colorText: string
  colorTextSecondary: string
  colorBorder: string
  colorBgPage: string
  colorBgContainer: string
  /** px */
  borderRadius: number
  /** px */
  fontSize: number
}

export const lightTokens: ThemeTokens = {
  colorPrimary: '#2563eb',
  colorSuccess: '#16a34a',
  colorWarning: '#d97706',
  colorDanger: '#dc2626',
  colorInfo: '#64748b',
  colorText: '#1f2937',
  colorTextSecondary: '#6b7280',
  colorBorder: '#d1d5db',
  colorBgPage: '#f5f7fa',
  colorBgContainer: '#ffffff',
  borderRadius: 6,
  fontSize: 14
}

export const darkTokens: ThemeTokens = {
  ...lightTokens,
  colorPrimary: '#3b82f6',
  colorText: '#e5e7eb',
  colorTextSecondary: '#9ca3af',
  colorBorder: '#374151',
  colorBgPage: '#0b0f17',
  colorBgContainer: '#111827'
}

export function defineTheme(
  overrides: Partial<ThemeTokens> = {},
  base: ThemeTokens = lightTokens
): ThemeTokens {
  return { ...base, ...overrides }
}
