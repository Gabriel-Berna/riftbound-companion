import { useMemo, useState } from 'react'
import { findLegend, imageUrl } from '../data/cards'
import type { LibraryCard } from '../data/library'
import type { Deck, DeckEntry } from '../engine/deck'
import { cardsSeen, chanceAll, chanceAtLeastOne, drawPool, mulligan, MULLIGAN_MAX, nextTurn, poolSize, startSample, type SampleGame } from '../engine/lab'
import { Brand, Sheet } from './common'
import { Icon } from './icons'

type Tab = 'chances' | 'combo' | 'hand'

const MAX_TURN = 10
const TABLE_TURNS = [0, 1, 2, 3, 4, 5, 6, 7, 8]
const TYPE_ORDER = ['unit', 'spell', 'gear']

const pct = (p: number) => {
  const v = p * 100
  if (v > 0 && v < 1) return '<1%'
  if (v < 100 && v > 99) return '>99%'
  return `${Math.round(v)}%`
}
const turnLabel = (t: number) => (t === 0 ? 'na mão inicial' : `até o seu turno ${t}`)
const rowLabel = (t: number) => (t === 0 ? 'Mão inicial' : `Turno ${t}`)

/** Escolha do turno: − e + em volta de um rótulo. */
function TurnControl(props: { turn: number; onChange: (t: number) => void }) {
  return (
    <div className="lab-turn">
      <button className="step-btn" onClick={() => props.onChange(props.turn - 1)} disabled={props.turn <= 0} aria-label="Turno anterior">
        −
      </button>
      <span>{rowLabel(props.turn)}</span>
      <button className="step-btn" onClick={() => props.onChange(props.turn + 1)} disabled={props.turn >= MAX_TURN} aria-label="Próximo turno">
        +
      </button>
    </div>
  )
}

/** Lista de cartas do deck para escolher uma. */
function CardPickSheet(props: { title: string; pool: DeckEntry[]; byName: Map<string, LibraryCard>; exclude: string[]; onPick: (name: string) => void; onClose: () => void }) {
  const list = props.pool.filter((e) => !props.exclude.includes(e.name))
  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <div className="add-list">
        {list.map((e) => {
          const c = props.byName.get(e.name)
          return (
            <button key={e.name} className="add-row" onClick={() => props.onPick(e.name)}>
              {c && <img src={imageUrl(c.image, 120)} alt="" loading="lazy" />}
              <span className="add-main">
                <b>{e.name}</b>
                {c && <small>{c.energy !== null ? `${c.energy} Energy` : c.type}</small>}
              </span>
              <span className="add-count">×{e.count}</span>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

/** Mão de teste: embaralha, faz o mulligan e compra turno a turno. */
function SampleHand(props: { pool: DeckEntry[]; byName: Map<string, LibraryCard> }) {
  const [game, setGame] = useState<SampleGame>(() => startSample(props.pool))
  const [marked, setMarked] = useState<number[]>([])
  const choosing = !game.mulliganDone
  const toggle = (i: number) =>
    setMarked((m) => (m.includes(i) ? m.filter((x) => x !== i) : m.length < MULLIGAN_MAX ? [...m, i] : m))
  const restart = () => {
    setGame(startSample(props.pool))
    setMarked([])
  }

  return (
    <section className="card lab-hand">
      <p className="lab-hand-status">
        {choosing ? (
          <>
            <b>Mão inicial.</b> Toque em até 2 cartas para trocar.
          </>
        ) : (
          <>
            <b>{game.turn === 0 ? 'Mão depois do mulligan' : `Seu turno ${game.turn}`}</b> · {game.hand.length} na mão · {game.library.length} no deck
          </>
        )}
      </p>
      <div className="lab-hand-cards">
        {game.hand.map((name, i) => {
          const c = props.byName.get(name)
          const isNew = !choosing && game.turn > 0 && i === game.hand.length - 1
          return (
            <button
              key={`${i}-${name}`}
              className={`lab-hand-card ${marked.includes(i) && choosing ? 'marked' : ''} ${isNew ? 'new' : ''}`}
              onClick={() => choosing && toggle(i)}
              disabled={!choosing}
              aria-label={name}
              aria-pressed={choosing ? marked.includes(i) : undefined}
            >
              {c ? <img src={imageUrl(c.image, 240)} alt="" /> : <span className="lab-hand-name">{name}</span>}
              {marked.includes(i) && choosing && <span className="lab-hand-tag">Trocar</span>}
            </button>
          )
        })}
      </div>
      {choosing ? (
        <button
          className="primary"
          onClick={() => {
            setGame(mulligan(game, marked))
            setMarked([])
          }}
        >
          {marked.length ? `Trocar ${marked.length} carta${marked.length > 1 ? 's' : ''}` : 'Manter a mão'}
        </button>
      ) : (
        <button className="primary" onClick={() => setGame(nextTurn(game))} disabled={!game.library.length}>
          Comprar · turno {game.turn + 1}
        </button>
      )}
      <button className="secondary" onClick={restart}>
        <Icon name="rematch" /> Nova mão
      </button>
      <p className="hint">As cartas trocadas no mulligan vão para o fundo do deck. Runas e battlefields ficam de fora.</p>
    </section>
  )
}

export function DeckLab(props: { deck: Deck; byName: Map<string, LibraryCard>; onBack: () => void }) {
  const { deck, byName } = props
  const legend = findLegend(deck.legend)

  // Só o Main Deck é embaralhado; o Chosen Champion (uma cópia do campeão da lenda) começa fora dele.
  const { pool, champion } = useMemo(() => {
    const main = deck.cards
      .filter((e) => byName.get(e.name)?.type !== 'rune')
      .sort((a, b) => {
        const ca = byName.get(a.name)
        const cb = byName.get(b.name)
        const ta = TYPE_ORDER.indexOf(ca?.type ?? '')
        const tb = TYPE_ORDER.indexOf(cb?.type ?? '')
        return (ta < 0 ? 9 : ta) - (tb < 0 ? 9 : tb) || (ca?.energy ?? 99) - (cb?.energy ?? 99) || a.name.localeCompare(b.name)
      })
    const champ = legend && main.find((e) => {
      const c = byName.get(e.name)
      return c?.super === 'champion' && c.tags.includes(legend.champion)
    })?.name
    return { pool: drawPool(main, champ), champion: champ }
  }, [deck.cards, byName, legend])
  const size = poolSize(pool)
  const copiesOf = (names: string[]) => pool.filter((e) => names.includes(e.name)).reduce((n, e) => n + e.count, 0)

  const [tab, setTab] = useState<Tab>('chances')
  const [turn, setTurn] = useState(4)
  const [mull, setMull] = useState(false)
  const [target, setTarget] = useState<string | undefined>(() => [...pool].sort((a, b) => b.count - a.count)[0]?.name)
  const [pieces, setPieces] = useState<string[][]>([[], []])
  const [picking, setPicking] = useState<'target' | number | null>(null)

  const seen = (t: number) => cardsSeen(t, mull, size)
  const targetCard = target ? byName.get(target) : undefined
  const targetCopies = target ? copiesOf([target]) : 0
  // Até 3 cópias por nome (Unique, só 1): a tabela compara com as outras quantidades possíveis.
  const maxCopies = targetCard && /\[Unique\]/.test(targetCard.text) ? 1 : 3
  const columns = Array.from({ length: maxCopies }, (_, i) => i + 1)
  const pieceCopies = pieces.map(copiesOf)
  const filled = pieceCopies.filter((n) => n > 0)

  if (size === 0)
    return (
      <main className="screen setup lab">
        <button className="link back" onClick={props.onBack}>
          ← Voltar ao deck
        </button>
        <Brand title="Laboratório" />
        <section className="card">
          <p>Adicione cartas ao deck para calcular as chances de comprá-las.</p>
        </section>
      </main>
    )

  return (
    <main className="screen setup lab">
      <button className="link back" onClick={props.onBack}>
        ← Voltar ao deck
      </button>
      <Brand title="Laboratório" subtitle={deck.name || (legend ? `Deck de ${legend.champion}` : 'Deck sem nome')} />

      <div className="segmented lab-tabs" role="tablist">
        {(
          [
            ['chances', 'Chances'],
            ['combo', 'Combo'],
            ['hand', 'Mão de teste'],
          ] as const
        ).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab !== 'hand' && (
        <section className="card lab-controls">
          <TurnControl turn={turn} onChange={setTurn} />
          <label className="toggle">
            <span>
              <b>Mulligan procurando</b>
              <small>Troca 2 cartas da mão inicial que não são as que você procura.</small>
            </span>
            <input type="checkbox" checked={mull} onChange={(e) => setMull(e.target.checked)} />
          </label>
        </section>
      )}

      {tab === 'chances' && (
        <section className="card">
          <button className="lab-pick" onClick={() => setPicking('target')}>
            {targetCard && <img src={imageUrl(targetCard.image, 160)} alt="" />}
            <span>
              <small>Carta</small>
              <b>{target ?? 'Escolher carta'}</b>
              <small>
                {target === champion ? `1 sempre na Champion Zone · conta as outras ${targetCopies}` : `${targetCopies} no deck`}
              </small>
            </span>
            <span className="lab-pick-change">Trocar</span>
          </button>
          <div className="lab-hero" aria-live="polite">
            <b>{pct(chanceAtLeastOne(size, targetCopies, seen(turn)))}</b>
            <span>de ter pelo menos 1 {turnLabel(turn)}</span>
          </div>
          <table className="lab-table">
            <thead>
              <tr>
                <th>Comprando</th>
                {columns.map((c) => (
                  <th key={c} className={c === targetCopies ? 'on' : ''}>
                    {c} cópia{c > 1 ? 's' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TABLE_TURNS.map((t) => (
                <tr key={t} className={t === turn ? 'on' : ''} onClick={() => setTurn(t)}>
                  <th>{rowLabel(t)}</th>
                  {columns.map((c) => (
                    <td key={c} className={c === targetCopies ? 'on' : ''}>
                      {pct(chanceAtLeastOne(size, c, seen(t)))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">A coluna em destaque é a quantidade que está no deck; as outras mostram o que mudaria com mais ou menos cópias.</p>
        </section>
      )}

      {tab === 'combo' && (
        <section className="card">
          <p className="hint">Monte as peças do combo. Uma peça com várias cartas vale com qualquer uma delas.</p>
          {pieces.map((names, i) => (
            <div key={i} className="lab-piece">
              <h3>
                Peça {i + 1}
                {pieceCopies[i] > 0 && <small> · {pieceCopies[i]} no deck</small>}
                {pieces.length > 2 && (
                  <button className="link" onClick={() => setPieces(pieces.filter((_, k) => k !== i))}>
                    Remover
                  </button>
                )}
              </h3>
              <div className="chips">
                {names.map((n) => (
                  <button key={n} className="chip on" onClick={() => setPieces(pieces.map((p, k) => (k === i ? p.filter((x) => x !== n) : p)))} aria-label={`Tirar ${n} da peça ${i + 1}`}>
                    {n} ×
                  </button>
                ))}
                <button className="chip" onClick={() => setPicking(i)}>
                  + Carta
                </button>
              </div>
            </div>
          ))}
          {pieces.length < 3 && (
            <button className="link" onClick={() => setPieces([...pieces, []])}>
              + Adicionar peça
            </button>
          )}
          {filled.length > 0 && (
            <>
              <div className="lab-hero" aria-live="polite">
                <b>{pct(chanceAll(size, filled, seen(turn)))}</b>
                <span>
                  de ter {filled.length > 1 ? `as ${filled.length} peças` : 'a peça'} {turnLabel(turn)}
                </span>
              </div>
              <table className="lab-table">
                <thead>
                  <tr>
                    <th>Comprando</th>
                    {pieceCopies.map((n, i) => n > 0 && <th key={i}>Peça {i + 1}</th>)}
                    {filled.length > 1 && <th className="on">Todas</th>}
                  </tr>
                </thead>
                <tbody>
                  {TABLE_TURNS.map((t) => (
                    <tr key={t} className={t === turn ? 'on' : ''} onClick={() => setTurn(t)}>
                      <th>{rowLabel(t)}</th>
                      {pieceCopies.map((n, i) => n > 0 && <td key={i}>{pct(chanceAtLeastOne(size, n, seen(t)))}</td>)}
                      {filled.length > 1 && <td className="on">{pct(chanceAll(size, filled, seen(t)))}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      )}

      {tab === 'hand' && <SampleHand key={size} pool={pool} byName={byName} />}

      {tab !== 'hand' && (
        <p className="hint lab-notes">
          {size} cartas embaralhadas{champion && ` (o Chosen Champion começa fora do deck)`}. No 1v1, os dois jogadores compram no primeiro turno: até o turno T você viu 4 + T cartas.
          Não conta efeitos que compram ou olham cartas a mais.
        </p>
      )}

      {picking !== null && (
        <CardPickSheet
          title={picking === 'target' ? 'Escolher carta' : `Carta da peça ${picking + 1}`}
          pool={pool}
          byName={byName}
          exclude={picking === 'target' ? [] : pieces.flat()}
          onPick={(name) => {
            if (picking === 'target') setTarget(name)
            else setPieces(pieces.map((p, k) => (k === picking ? [...p, name] : p)))
            setPicking(null)
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </main>
  )
}
