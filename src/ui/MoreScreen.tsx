import type { TcgEvent } from '../engine/events'
import { Brand } from './common'
import { Icon, type IconName } from './icons'

/** Aba "Mais": o que não cabe na barra de navegação. */
export function MoreScreen(props: {
  activeEvent: TcgEvent | null
  onLibrary: () => void
  onEvents: () => void
  onRules: () => void
  onSettings: () => void
}) {
  const rows: [IconName, string, string, () => void][] = [
    ['library', 'Cartas', 'Biblioteca completa, com artes alternativas', props.onLibrary],
    ['trophy', 'Eventos', props.activeEvent ? `${props.activeEvent.name} em andamento` : 'Nexus Night, ligas e torneios', props.onEvents],
    ['book', 'Regras', 'Consulta rápida das regras oficiais', props.onRules],
    ['gear', 'Ajustes', 'Perfil, sons, cores da lenda e backup', props.onSettings],
  ]
  return (
    <main className="screen setup more">
      <Brand title="Mais" />
      <nav className="menu-list">
        {rows.map(([icon, title, sub, onClick]) => (
          <button key={title} className="menu-row" onClick={onClick}>
            <span className="menu-icon">
              <Icon name={icon} />
            </span>
            <span className="menu-main">
              <b>{title}</b>
              <small>{sub}</small>
            </span>
            <Icon name="chevron" className="menu-chevron" />
          </button>
        ))}
      </nav>
    </main>
  )
}
