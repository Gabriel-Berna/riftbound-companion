import type { DeckEntry } from './deck'

/**
 * Laboratório do deck: chances de comprar cartas até cada turno, no 1v1.
 *
 * - Mão inicial de 4 cartas (CR 116) e mulligan de até 2 (CR 117): as cartas trocadas vão para o fundo
 *   do deck (Recycle), então quem troca 2 cartas vê 2 cartas diferentes a mais.
 * - Cada jogador compra 1 no Draw Phase de cada turno seu (CR 315.4.b). No 1v1, quem começa não
 *   pula a compra do primeiro turno; quem joga depois só canaliza uma runa a mais (CR 487.7, 488.7).
 * - O Chosen Champion começa na Champion Zone (CR 112), fora do deck embaralhado.
 *
 * Por isso, até o turno T você viu 4 + T cartas (6 + T com mulligan de 2).
 */

export const OPENING_HAND = 4
export const MULLIGAN_MAX = 2

/** Cartas vistas até o seu turno `turn` (0 = só a mão inicial). */
export function cardsSeen(turn: number, mulligan: boolean, deckSize: number): number {
  return Math.min(deckSize, OPENING_HAND + (mulligan ? MULLIGAN_MAX : 0) + Math.max(0, turn))
}

/** Chance de nenhuma das `hits` cartas estar entre `seen` cartas tiradas de um deck de `size`. */
function missAll(size: number, hits: number, seen: number): number {
  if (hits <= 0) return 1
  if (seen > size - hits) return 0
  let p = 1
  for (let i = 0; i < seen; i++) p *= (size - hits - i) / (size - i)
  return p
}

/** Chance de ver pelo menos 1 de `copies` cópias entre `seen` cartas (hipergeométrica). */
export function chanceAtLeastOne(size: number, copies: number, seen: number): number {
  return 1 - missAll(size, copies, seen)
}

/**
 * Chance de ver pelo menos 1 carta de cada peça (cada peça = cópias de uma ou mais cartas, sem
 * repetir carta entre peças), por inclusão-exclusão sobre as peças que faltam.
 */
export function chanceAll(size: number, pieces: number[], seen: number): number {
  let total = 0
  const n = pieces.length
  for (let mask = 0; mask < 1 << n; mask++) {
    let hits = 0
    let bits = 0
    for (let i = 0; i < n; i++)
      if (mask & (1 << i)) {
        hits += pieces[i]
        bits++
      }
    total += (bits % 2 ? -1 : 1) * missAll(size, hits, seen)
  }
  return Math.min(1, Math.max(0, total))
}

/** Cartas que são embaralhadas no deck: tira 1 cópia do Chosen Champion, que começa fora dele. */
export function drawPool(entries: DeckEntry[], chosenChampion?: string): DeckEntry[] {
  return entries
    .map((e) => (e.name === chosenChampion ? { ...e, count: e.count - 1 } : e))
    .filter((e) => e.count > 0)
}

export const poolSize = (pool: DeckEntry[]): number => pool.reduce((n, e) => n + e.count, 0)

/** Embaralha (Fisher-Yates) as cartas do deck, uma entrada por cópia. */
export function shuffleDeck(pool: DeckEntry[], random: () => number = Math.random): string[] {
  const cards = pool.flatMap((e) => Array<string>(e.count).fill(e.name))
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

/** Mão de teste: o que está na mão, o que ainda está no deck e em que turno você está. */
export interface SampleGame {
  hand: string[]
  library: string[]
  turn: number
  mulliganDone: boolean
}

export function startSample(pool: DeckEntry[], random: () => number = Math.random): SampleGame {
  const library = shuffleDeck(pool, random)
  return { hand: library.slice(0, OPENING_HAND), library: library.slice(OPENING_HAND), turn: 0, mulliganDone: false }
}

/** Mulligan (CR 117): separa até 2 cartas, compra o mesmo tanto e as separadas vão para o fundo do deck. */
export function mulligan(game: SampleGame, positions: number[]): SampleGame {
  if (game.mulliganDone || game.turn > 0) return game
  const chosen = [...new Set(positions)].filter((i) => i >= 0 && i < game.hand.length).slice(0, MULLIGAN_MAX)
  const setAside = chosen.map((i) => game.hand[i])
  const kept = game.hand.filter((_, i) => !chosen.includes(i))
  const drawn = game.library.slice(0, setAside.length)
  // Recycle das separadas: vão para o fundo; a ordem entre elas não muda a chance de nada.
  return { hand: [...kept, ...drawn], library: [...game.library.slice(setAside.length), ...setAside], turn: 0, mulliganDone: true }
}

/** Passa para o próximo turno seu e compra 1. */
export function nextTurn(game: SampleGame): SampleGame {
  if (!game.library.length) return { ...game, turn: game.turn + 1, mulliganDone: true }
  return { hand: [...game.hand, game.library[0]], library: game.library.slice(1), turn: game.turn + 1, mulliganDone: true }
}
