import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cardImage, findLegend } from '../data/cards'
import { gameWins, type MatchState } from '../engine/match'
import { computeStats, isMatchRecord, matchOutcome, matchupMatrix, scoringStats, splitTotal, winRate, winRateTimeline, type MatchRecord, type PointsSplit, type StatRow, type Tally } from '../engine/stats'
import { eventSummary, isTcgEvent, type TcgEvent } from '../engine/events'
import type { AppAction } from '../store'
import { battlefieldArt, DomainIcons } from './cards'
import { MatchupHeatmap, PointsSplitBars, TurnOrderBars, WinRateChart } from './charts'
import { Brand } from './common'
import { shareResult } from './share'
import { Icon } from './icons'

const percent = (t: Tally) => {
  const rate = winRate(t)
  return rate === null ? '—' : `${Math.round(rate * 100)}%`
}

const record = (t: Tally) => `${t.wins}V ${t.losses}D${t.draws ? ` ${t.draws}E` : ''}`

const OUTCOME_LABEL = { win: 'Vitória', loss: 'Derrota', draw: 'Empate' } as const

/** Anel com a % de vitórias em partidas, no topo da tela. */
function WinRing({ tally }: { tally: Tally }) {
  const rate = winRate(tally) ?? 0
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <div className="win-ring" role="img" aria-label={`${percent(tally)} de vitórias em partidas`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className="win-ring-track" />
        <circle cx="60" cy="60" r={r} className="win-ring-fill" strokeDasharray={`${rate * c} ${c}`} />
      </svg>
      <span className="win-ring-label">
        <b>{percent(tally)}</b>
        <small>vitórias</small>
      </span>
    </div>
  )
}

function HeroLine(props: { title: string; tally: Tally; unit: string }) {
  const rate = winRate(props.tally)
  return (
    <li className="stats-hero-line">
      <span>
        {props.title}
        <small>
          {props.tally.played} {props.unit} · {record(props.tally)}
        </small>
      </span>
      <b>{percent(props.tally)}</b>
      <i aria-hidden="true">
        <i style={{ width: `${(rate ?? 0) * 100}%` }} />
      </i>
    </li>
  )
}

type StatsTab = 'summary' | 'matchups' | 'history'

const TABS: [StatsTab, string][] = [
  ['summary', 'Resumo'],
  ['matchups', 'Confrontos'],
  ['history', 'Histórico'],
]

/** Linha de tabela com barra de % de vitória. */
function Row(props: { row: StatRow; label: ReactNode; art?: CSSProperties; unit?: 'jogo' | 'partida' }) {
  const unit = props.unit ?? 'jogo'
  const rate = winRate(props.row) ?? 0
  return (
    <li className={`stat-row ${props.art ? 'has-art' : ''}`} style={props.art}>
      <span className="stat-row-label">{props.label}</span>
      <span className="stat-row-record">
        {props.row.played} {unit}
        {props.row.played > 1 ? 's' : ''} · {record(props.row)}
      </span>
      <span className="stat-row-bar">
        <i style={{ width: `${rate * 100}%` }} />
      </span>
      <b className="stat-row-rate">{percent(props.row)}</b>
    </li>
  )
}

function legendLabel(name: string) {
  const legend = findLegend(name)
  if (!legend) return name
  return (
    <>
      <DomainIcons domains={legend.domains} /> {legend.champion} <small>{legend.name}</small>
    </>
  )
}

const legendArt = (name: string) => {
  const legend = findLegend(name)
  return legend ? { backgroundImage: `url("${cardImage(legend, 480)}")` } : undefined
}

function Section(props: { title: string; rows: StatRow[]; render: (row: StatRow) => ReactNode }) {
  if (props.rows.length === 0) return null
  return (
    <section className="card">
      <h2>{props.title}</h2>
      <ol className="stat-rows">{props.rows.map(props.render)}</ol>
    </section>
  )
}

const minutes = (ms: number) => `${Math.round(ms / 60_000)} min`

const share = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '—')

/** Tabela com os números das barras de origem dos pontos. */
function SplitTable({ rows }: { rows: [string, PointsSplit][] }) {
  return (
    <details className="split-table">
      <summary>Ver em tabela</summary>
      <table>
        <thead>
          <tr>
            <th />
            <th>Hold</th>
            <th>Conquer</th>
            <th>Outros</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, s]) => (
            <tr key={label}>
              <th>{label}</th>
              <td>{s.hold}</td>
              <td>{s.conquer}</td>
              <td>{s.other}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

export function StatsScreen(props: { records: MatchRecord[]; events: TcgEvent[]; dispatch: (a: AppAction) => void; onBack: () => void; onAddManual: () => void }) {
  const { records, events, dispatch } = props
  const [myLegend, setMyLegend] = useState<string | undefined>()
  const [tab, setTab] = useState<StatsTab>('summary')
  const stats = useMemo(() => computeStats(records, { myLegend }), [records, myLegend])
  const myLegends = useMemo(() => computeStats(records).byMyLegend.map((r) => r.key), [records])
  const fileInput = useRef<HTMLInputElement>(null)

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ app: 'riftbound-companion', version: 2, records, events }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `riftbound-partidas-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importBackup = async (file: File) => {
    try {
      const data = JSON.parse(await file.text())
      const list: unknown[] = Array.isArray(data) ? data : data.records
      const valid = (list ?? []).filter(isMatchRecord)
      if (valid.length === 0) throw new Error('vazio')
      // Backups a partir da versão 2 trazem também os eventos.
      const importedEvents: TcgEvent[] = Array.isArray(data.events) ? data.events.filter(isTcgEvent) : []
      dispatch({ type: 'importRecords', records: valid, events: importedEvents })
      alert(`${valid.length} partida${valid.length > 1 ? 's' : ''} no arquivo. Partidas repetidas foram ignoradas.`)
    } catch {
      alert('Não foi possível ler esse arquivo. Use um backup exportado pelo Riftbound Companion.')
    }
  }

  const visible = useMemo(() => (myLegend ? records.filter((r) => r.players[0].legend === myLegend) : records), [records, myLegend])
  const timeline = useMemo(() => winRateTimeline(records, { myLegend }), [records, myLegend])
  const matchup = useMemo(() => matchupMatrix(visible), [visible])
  const scoring = useMemo(() => scoringStats(records, { myLegend }), [records, myLegend])
  // Campanha de cada evento em partidas, como linha da tabela (só eventos com partidas da lenda filtrada).
  const byEvent = useMemo<(StatRow & { name: string })[]>(
    () =>
      events
        .map((e) => ({ name: e.name, key: e.id, ...eventSummary(e, visible).record }))
        .filter((r) => r.played > 0),
    [events, visible],
  )

  return (
    <main className="screen setup stats">
      <Brand title="Estatísticas" subtitle={records.length === 0 ? 'Nenhuma partida registrada ainda' : `${records.length} partida${records.length > 1 ? 's' : ''} registrada${records.length > 1 ? 's' : ''}`} />

      {records.length === 0 ? (
        <section className="card">
          <p>
            As partidas que você terminar no app são salvas aqui automaticamente. Você é sempre o <b className="c0">Jogador 1</b>, o painel de baixo.
          </p>
          <p className="hint">Jogou sem usar o placar? Registre a partida manualmente.</p>
        </section>
      ) : (
        <>
          {myLegends.length > 1 && (
            <div className="chips" role="radiogroup" aria-label="Filtrar pela sua lenda">
              <button className={`chip ${!myLegend ? 'on' : ''}`} onClick={() => setMyLegend(undefined)}>
                Todas as lendas
              </button>
              {myLegends.map((l) => (
                <button key={l} className={`chip ${myLegend === l ? 'on' : ''}`} onClick={() => setMyLegend(l)}>
                  {findLegend(l)?.champion ?? l}
                </button>
              ))}
            </div>
          )}

          <section className="stats-hero">
            <WinRing tally={stats.matches} />
            <div className="stats-hero-side">
              <span className="stats-hero-record">
                <b>{stats.matches.played}</b> partida{stats.matches.played === 1 ? '' : 's'} · {record(stats.matches)}
              </span>
              <ul className="stats-hero-lines">
                <HeroLine title="Jogos" tally={stats.games} unit="jogos" />
                <HeroLine title="Começando" tally={stats.goingFirst} unit="jogos" />
                <HeroLine title="Em segundo" tally={stats.goingSecond} unit="jogos" />
              </ul>
            </div>
          </section>

          <div className="segmented stats-tabs" role="tablist" aria-label="Seções das estatísticas">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'summary' && (
          <>
          {timeline.length >= 2 && (
            <section className="card">
              <h2>Evolução</h2>
              <WinRateChart points={timeline} />
            </section>
          )}

          <section className="card">
            <h2>Começando × em segundo</h2>
            <TurnOrderBars first={stats.goingFirst} second={stats.goingSecond} />
          </section>

          {scoring.games > 0 && (
            <section className="card">
              <h2>De onde vêm os pontos</h2>
              <PointsSplitBars
                rows={[
                  { label: 'Você', whose: 'dos seus pontos', split: scoring.mine },
                  { label: 'Oponentes', whose: 'dos pontos dos oponentes', split: scoring.theirs },
                ]}
              />
              <SplitTable
                rows={[
                  ['Você', scoring.mine],
                  ['Oponentes', scoring.theirs],
                ]}
              />
              <p className="hint">
                {scoring.games} jogo{scoring.games > 1 ? 's' : ''} com o placar de Hold e Conquer. Outros: pontos por efeitos de cartas e por Burn Out do oponente.
              </p>
            </section>
          )}

          {scoring.timedGames > 0 && (
            <section className="card">
              <h2>Duração dos jogos</h2>
              <div className="stat-card wide">
                <span className="stat-title">Média por jogo</span>
                <b className="stat-value">{minutes(scoring.avgDurationMs!)}</b>
                <span className="stat-sub">
                  {scoring.timedGames} jogo{scoring.timedGames > 1 ? 's' : ''} medido{scoring.timedGames > 1 ? 's' : ''}
                </span>
              </div>
              {scoring.byOpponentLegend.some((r) => r.avgDurationMs !== null) && (
                <>
                  <h3>Contra cada lenda</h3>
                  <ol className="duration-rows">
                    {scoring.byOpponentLegend
                      .filter((r) => r.avgDurationMs !== null)
                      .map((r) => (
                        <li key={r.key}>
                          <span>{legendLabel(r.key)}</span>
                          <b>{minutes(r.avgDurationMs!)}</b>
                          <small>
                            {r.games > 0 ? `${share(r.theirs.conquer, splitTotal(r.theirs))} Conquer` : `${r.timedGames} jogo${r.timedGames > 1 ? 's' : ''}`}
                          </small>
                        </li>
                      ))}
                  </ol>
                  <p className="hint">Ao lado: quanto dos pontos do oponente com essa lenda veio de Conquer.</p>
                </>
              )}
            </section>
          )}

          </>
          )}

          {tab === 'matchups' && (
          <>
          {matchup.myLegends.length > 0 && (
            <section className="card">
              <h2>Confrontos</h2>
              <MatchupHeatmap matchup={matchup} />
            </section>
          )}

          <Section
            title="Suas lendas"
            rows={stats.byMyLegend}
            render={(row) => <Row key={row.key} row={row} label={legendLabel(row.key)} art={legendArt(row.key)} />}
          />
          <Section title="Seus decks" rows={stats.byMyDeck} render={(row) => <Row key={row.key} row={row} label={row.key} />} />
          <Section
            title="Contra lendas"
            rows={stats.byOpponentLegend}
            render={(row) => <Row key={row.key} row={row} label={legendLabel(row.key)} art={legendArt(row.key)} />}
          />
          <Section title="Eventos (partidas)" rows={byEvent} render={(row) => <Row key={row.key} row={row} label={(row as (typeof byEvent)[number]).name} unit="partida" />} />
          <Section title="Oponentes (partidas)" rows={stats.byOpponent} render={(row) => <Row key={row.key} row={row} label={row.key} unit="partida" />} />
          <Section
            title="Seus battlefields"
            rows={stats.byMyBattlefield}
            render={(row) => <Row key={row.key} row={row} label={row.key} art={battlefieldArt(row.key)} />}
          />

          </>
          )}

          {tab === 'history' && (
          <section className="home-section">
            <ol className="match-list history-list">
              {visible.map((r) => {
                const outcome = matchOutcome(r)
                const [mine, theirs] = gameWins({ format: r.format, games: r.games } as MatchState)
                const me = findLegend(r.players[0].legend)
                const them = findLegend(r.players[1].legend)
                return (
                  <li key={r.id} className={`match-row ${outcome}`}>
                    <span className="match-legends">
                      <span className="match-avatar" style={me ? { backgroundImage: `url("${cardImage(me, 160)}")` } : undefined} />
                      <span className="match-avatar opp" style={them ? { backgroundImage: `url("${cardImage(them, 160)}")` } : undefined} />
                    </span>
                    <span className="match-main">
                      <b>vs {r.players[1].name}</b>
                      <small>
                        {formatDate(r.date)} · {me?.champion ?? 'Lenda ?'} × {them?.champion ?? 'Lenda ?'}
                      </small>
                      {((r.eventId && events.some((e) => e.id === r.eventId)) || r.source === 'manual') && (
                        <small>
                          {r.eventId && events.some((e) => e.id === r.eventId) && `${events.find((e) => e.id === r.eventId)!.name} R${r.round ?? '?'}`}
                          {r.eventId && events.some((e) => e.id === r.eventId) && r.source === 'manual' && ' · '}
                          {r.source === 'manual' && 'registrada à mão'}
                        </small>
                      )}
                      <span className="match-actions">
                        <button className="text-btn" onClick={() => void shareResult(r).catch(() => alert('Não foi possível gerar a imagem.'))}>
                          <Icon name="share" /> Compartilhar
                        </button>
                        <button className="text-btn muted" onClick={() => confirm('Apagar esta partida das estatísticas?') && dispatch({ type: 'deleteRecord', id: r.id })}>
                          Apagar
                        </button>
                      </span>
                    </span>
                    <span className="match-result">
                      <b>
                        {mine}–{theirs}
                      </b>
                      <small>{OUTCOME_LABEL[outcome]}</small>
                    </span>
                  </li>
                )
              })}
            </ol>
          </section>
          )}
        </>
      )}

      {(records.length === 0 || tab === 'history') && (
      <>
      <button className="primary" onClick={props.onAddManual}>
        + Registrar partida
      </button>
      <div className="row-buttons">
        <button className="secondary" onClick={exportBackup} disabled={records.length === 0}>
          Exportar backup
        </button>
        <button className="secondary" onClick={() => fileInput.current?.click()}>
          Importar backup
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void importBackup(file)
          e.target.value = ''
        }}
      />
      <p className="hint text-center">Os dados ficam só neste aparelho. Exporte um backup de vez em quando.</p>
      {records.length > 0 && (
        <button
          className="link danger-link"
          onClick={() => {
            const n = records.length
            const ok =
              confirm(`Apagar todas as estatísticas? Isso remove ${n} partida${n > 1 ? 's' : ''} e não pode ser desfeito.\n\nSe quiser guardar os dados, cancele e use "Exportar backup" antes.`) &&
              confirm('Tem certeza? Todas as partidas serão apagadas deste aparelho.')
            if (ok) {
              setMyLegend(undefined)
              dispatch({ type: 'clearRecords' })
            }
          }}
        >
          Apagar todas as estatísticas
        </button>
      )}
      </>
      )}
    </main>
  )
}
