import { useEffect } from 'react'
import type { Domain } from '../engine/types'

/**
 * Tema da lenda: o destaque do app (botões, marcas, brilhos) assume a cor do primeiro domínio da lenda,
 * e o brilho do topo do fundo, a do segundo. As cores são versões claras o bastante para texto escuro
 * nos botões e para aparecer sobre o fundo escuro.
 */
interface DomainColors {
  accent: string
  light: string
  dark: string
  /** Tom escuro e saturado para o brilho do fundo (r, g, b). */
  tint: string
}

export const DOMAIN_COLORS: Record<Domain, DomainColors> = {
  fury: { accent: '#ef4b46', light: '#f57670', dark: '#b8302c', tint: '96, 18, 22' },
  calm: { accent: '#3fb56a', light: '#6bcd8c', dark: '#2a8a4d', tint: '14, 70, 48' },
  mind: { accent: '#3d9be9', light: '#6cb5f0', dark: '#2a73b5', tint: '16, 52, 96' },
  body: { accent: '#ef7d00', light: '#f29733', dark: '#c96400', tint: '96, 48, 8' },
  chaos: { accent: '#a074f0', light: '#b996f5', dark: '#7a4fc4', tint: '56, 26, 96' },
  order: { accent: '#e3b93a', light: '#ecd06e', dark: '#b38d1f', tint: '90, 74, 14' },
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')

/** Variáveis CSS do tema (as mesmas de :root em styles.css); `undefined` sem domínios = tema clássico. */
export function legendTheme(domains: readonly Domain[] | undefined): Record<string, string> | undefined {
  if (!domains?.length) return undefined
  const main = DOMAIN_COLORS[domains[0]]
  const second = DOMAIN_COLORS[domains[1] ?? domains[0]]
  const accentRgb = rgb(main.accent)
  return {
    '--accent': main.accent,
    '--accent-2': main.light,
    '--accent-3': main.dark,
    '--accent-rgb': accentRgb,
    '--accent-glow': `rgba(${accentRgb}, 0.35)`,
    '--tint-rgb': second.tint,
  }
}

const THEME_KEYS = ['--accent', '--accent-2', '--accent-3', '--accent-rgb', '--accent-glow', '--tint-rgb']

/** Aplica o tema no documento inteiro (fundo incluso); sem tema, volta ao laranja clássico. */
export function useDocumentTheme(domains: readonly Domain[] | undefined) {
  const key = domains?.join(',') ?? ''
  useEffect(() => {
    const root = document.documentElement.style
    const theme = legendTheme(key ? (key.split(',') as Domain[]) : undefined)
    for (const k of THEME_KEYS) {
      if (theme) root.setProperty(k, theme[k])
      else root.removeProperty(k)
    }
  }, [key])
}
