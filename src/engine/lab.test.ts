import { describe, expect, it } from 'vitest'
import { seededRandom } from './tops'
import { cardsSeen, chanceAll, chanceAtLeastOne, drawPool, mulligan, nextTurn, poolSize, startSample } from './lab'

const binom = (n: number, k: number): number => {
  let r = 1
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
  return r
}

describe('chances de compra (CR 116, 117, 315.4.b, 487.7)', () => {
  it('mão de 4 e 1 compra por turno; o mulligan de 2 mostra 2 cartas a mais', () => {
    expect(cardsSeen(0, false, 39)).toBe(4)
    expect(cardsSeen(6, false, 39)).toBe(10)
    expect(cardsSeen(6, true, 39)).toBe(12)
    expect(cardsSeen(60, true, 39)).toBe(39)
  })

  it('bate com a fórmula da hipergeométrica', () => {
    // 2 cópias em 40 cartas, 10 vistas: 1 - C(38,10)/C(40,10) ≈ 44,2%.
    expect(chanceAtLeastOne(40, 2, 10)).toBeCloseTo(1 - binom(38, 10) / binom(40, 10), 10)
    expect(chanceAtLeastOne(40, 2, 10)).toBeCloseTo(0.442, 3)
    expect(chanceAtLeastOne(40, 0, 10)).toBe(0)
    expect(chanceAtLeastOne(40, 3, 38)).toBe(1)
  })

  it('combo: uma peça só é a mesma conta; duas peças, por inclusão-exclusão', () => {
    expect(chanceAll(39, [3], 10)).toBeCloseTo(chanceAtLeastOne(39, 3, 10), 12)
    expect(chanceAll(39, [], 10)).toBe(1)
    // Conferido por contagem direta: P(≥1 de A e ≥1 de B) = 1 - P(sem A) - P(sem B) + P(sem A e sem B).
    const direct = 1 - binom(36, 10) / binom(39, 10) - binom(37, 10) / binom(39, 10) + binom(34, 10) / binom(39, 10)
    expect(chanceAll(39, [3, 2], 10)).toBeCloseTo(direct, 12)
  })

  it('combo confere com uma simulação de mãos embaralhadas, com mulligan', () => {
    const pool = [
      { name: 'A', count: 3 },
      { name: 'B', count: 2 },
      { name: 'x', count: 34 },
    ]
    const random = seededRandom(3)
    const runs = 20000
    let hits = 0
    for (let r = 0; r < runs; r++) {
      let g = startSample(pool, random)
      // Troca até 2 cartas que não são peças (a estratégia que a conta supõe).
      g = mulligan(g, g.hand.flatMap((c, i) => (c === 'x' ? [i] : [])))
      for (let t = 0; t < 6; t++) g = nextTurn(g)
      if (g.hand.includes('A') && g.hand.includes('B')) hits++
    }
    expect(Math.abs(hits / runs - chanceAll(39, [3, 2], cardsSeen(6, true, 39)))).toBeLessThan(0.015)
  })

  it('o Chosen Champion começa fora do deck', () => {
    const pool = drawPool([{ name: 'Kennen, Storm of Shuriken', count: 3 }, { name: 'Baron Nashor', count: 2 }, { name: 'x', count: 35 }], 'Kennen, Storm of Shuriken')
    expect(poolSize(pool)).toBe(39)
    expect(pool[0].count).toBe(2)
  })
})

describe('mão de teste', () => {
  const pool = [{ name: 'a', count: 10 }, { name: 'b', count: 29 }]

  it('compra 4, troca até 2 e as trocadas vão para o fundo', () => {
    const g = startSample(pool, seededRandom(1))
    expect(g.hand).toHaveLength(4)
    expect(g.library).toHaveLength(35)
    const m = mulligan(g, [0, 1, 2])
    expect(m.hand).toHaveLength(4)
    expect(m.library.slice(-2)).toEqual([g.hand[0], g.hand[1]])
    expect(m.hand).toEqual([g.hand[2], g.hand[3], g.library[0], g.library[1]])
    // Só um mulligan, e só antes do primeiro turno.
    expect(mulligan(m, [0])).toBe(m)
  })

  it('cada turno compra 1, até o deck acabar', () => {
    let g = startSample(pool, seededRandom(2))
    for (let t = 0; t < 40; t++) g = nextTurn(g)
    expect(g.hand).toHaveLength(39)
    expect(g.library).toHaveLength(0)
    expect(g.turn).toBe(40)
  })
})
