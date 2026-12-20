import { useMemo } from 'react'
import { cardImage, findLegend, legendImage, LEGENDS } from '../data/cards'
import { gameWins, type MatchPlayer, type MatchState } from '../engine/match'
import { campaign, eventSummary, nextRound, type TcgEvent } from '../engine/events'
import { computeStats, currentStreak, matchOutcome, winRate, type MatchRecord } from '../engine/stats'
import { DomainIcons } from './cards'
import { Icon } from './icons'

const OUTCOME = { win: 'Vitória', loss: 'Derrota', draw: 'Empate' } as const

/** Lenda em destaque quando você ainda não escolheu a sua: muda a cada dia. */
function legendOfTheDay() {
  const day = Math.floor(Date.now() / 86_400_000)
  return LEGENDS[day % LEGENDS.length]
}

/** "hoje", "ontem", "há 3 dias" ou a data. */
function when(iso: string): string {
  const day = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000)
  const diff = day(new Date()) - day(new Date(iso))
  if (diff <= 0) return 'hoje'
  if (diff === 1) return 'ontem'
  if (diff < 7) return `há ${diff} dias`
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export function HomeScreen(props: {
  profile: MatchPlayer | null
  records: MatchRecord[]
  onNewMatch: () => void
  onRematch: (() => void) | null
  onStats: () => void
  onEvents: () => void
  activeEvent: TcgEvent | null
}) {
  const { profile, records } = props
  const myLegend = findLegend(profile?.legend)
  const hero = myLegend ?? legendOfTheDay()
  const stats = useMemo(() => computeStats(records), [records])
  const streak = useMemo(() => currentStreak(records), [records])
  const rate = winRate(stats.matches)
  const last = records[0]
  const lastOpp = last && findLegend(last.players[1].legend)
  const event = props.activeEvent
  const summary = event && eventSummary(event, records)

  return (
    <main className="screen home">
      <section className="hero" style={{ backgroundImage: `url("${legendImage(hero, myLegend ? profile?.legendArt : undefined, 900)}")` }}>
        <div className="hero-top">
          <span className="hero-logo">
            Riftbound <small>Companion</small>
          </span>
        </div>
        <div className="hero-info">
          {profile?.name ? (
            <>
              <span className="hero-eyebrow">Bem-vindo de volta</span>
              <h1>{profile.name}</h1>
            </>
          ) : (
            <>
              <span className="hero-eyebrow">Lenda do dia</span>
              <h1>Bem-vindo ao Rift</h1>
            </>
          )}
          <span className="hero-legend">
            <DomainIcons domains={hero.domains} /> {hero.champion} · {hero.name}
          </span>
        </div>
      </section>

      {stats.matches.played > 0 && (
        <button className="home-stats" onClick={props.onStats} aria-label="Ver estatísticas">
          <span>
            <b>{stats.matches.played}</b>
            <small>partida{stats.matches.played > 1 ? 's' : ''}</small>
          </span>
          <span>
            <b className="accent">{rate !== null ? `${Math.round(rate * 100)}%` : '–'}</b>
            <small>vitórias</small>
          </span>
          <span>
            <b className={streak?.outcome === 'win' ? 'win' : streak?.outcome === 'loss' ? 'loss' : ''}>
              {streak ? `${streak.count}${streak.outcome === 'win' ? 'V' : 'D'}` : '–'}
            </b>
            <small>sequência</small>
          </span>
        </button>
      )}

      {event && summary && (
        <button className="home-card event-card-home" onClick={props.onEvents}>
          <span className="home-card-icon">
            <Icon name="trophy" />
          </span>
          <span className="home-card-main">
            <small>Evento em andamento</small>
            <b>{event.name}</b>
            <span>
              Campanha {campaign(summary.record)} · próxima: rodada {nextRound(event, records)}
            </span>
          </span>
          <Icon name="chevron" className="menu-chevron" />
        </button>
      )}

      {props.onRematch && last && !event && (
        <button className="home-card rematch-card" onClick={props.onRematch}>
          <span className="rematch-art" style={lastOpp ? { backgroundImage: `url("${cardImage(lastOpp, 240)}")` } : undefined} />
          <span className="home-card-main">
            <small>Revanche</small>
            <b>vs {last.players[1].name}</b>
            <span>
              {lastOpp ? lastOpp.champion : 'Mesma partida'} · {last.format === 'match' ? 'melhor de 3' : 'jogo único'}
            </span>
          </span>
          <span className="rematch-go">
            <Icon name="rematch" />
          </span>
        </button>
      )}

      {records.length === 0 && (
        <section className="home-welcome">
          <h2>Sua primeira partida</h2>
          <p>Escolha as lendas, sorteie quem começa e marque os pontos com um toque. O app guarda o histórico e monta suas estatísticas.</p>
          <button className="primary" onClick={props.onNewMatch}>
            <Icon name="swords" /> Começar
          </button>
        </section>
      )}

      {records.length > 0 && (
        <section className="home-section">
          <header>
            <h2>Últimas partidas</h2>
            <button className="text-btn" onClick={props.onStats}>
              Ver todas
            </button>
          </header>
          <ol className="match-list">
            {records.slice(0, 4).map((r) => {
              const outcome = matchOutcome(r)
              const [mine, theirs] = gameWins({ format: r.format, games: r.games } as MatchState)
              const me = findLegend(r.players[0].legend)
              const opp = findLegend(r.players[1].legend)
              return (
                <li key={r.id} className={`match-row ${outcome}`}>
                  <span className="match-legends">
                    <span className="match-avatar" style={me ? { backgroundImage: `url("${cardImage(me, 160)}")` } : undefined} />
                    <span className="match-avatar opp" style={opp ? { backgroundImage: `url("${cardImage(opp, 160)}")` } : undefined} />
                  </span>
                  <span className="match-main">
                    <b>vs {r.players[1].name}</b>
                    <small>
                      {opp ? opp.champion : 'Lenda não informada'} · {when(r.date)}
                    </small>
                  </span>
                  <span className="match-result">
                    <b>
                      {mine}–{theirs}
                    </b>
                    <small>{OUTCOME[outcome]}</small>
                  </span>
                </li>
              )
            })}
          </ol>
        </section>
      )}
    </main>
  )
}
