import { Icon, type IconName } from './icons'

export type Tab = 'home' | 'decks' | 'stats' | 'more'

const TABS: [Tab, IconName, string][] = [
  ['home', 'home', 'Início'],
  ['decks', 'cards', 'Decks'],
  ['stats', 'chart', 'Estatísticas'],
  ['more', 'grid', 'Mais'],
]

/**
 * Navegação principal, fixa no rodapé: duas abas de cada lado e, no meio, o botão de jogar.
 * Some durante a partida e nas telas de preparação, que têm o próprio botão principal.
 */
export function TabBar(props: { active: Tab; playLabel: string; onTab: (t: Tab) => void; onPlay: () => void }) {
  const tab = ([key, icon, label]: (typeof TABS)[number]) => (
    <button key={key} className={`tab ${props.active === key ? 'on' : ''}`} onClick={() => props.onTab(key)} aria-current={props.active === key ? 'page' : undefined}>
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  )
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      {TABS.slice(0, 2).map(tab)}
      <button className="tab-play" onClick={props.onPlay}>
        <span className="tab-play-gem">
          <Icon name="swords" />
        </span>
        <span>{props.playLabel}</span>
      </button>
      {TABS.slice(2).map(tab)}
    </nav>
  )
}
