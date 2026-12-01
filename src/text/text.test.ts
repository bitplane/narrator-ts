import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { cardinal, normalise, ordinal, year } from './index.js'

/** fixtures/corpus/expand.tsv, which narrator.device's Kotlin port is checked against too. */
const cases = readFileSync('fixtures/corpus/expand.tsv', 'utf8')
  .split('\n')
  .filter((line) => line !== '' && !line.startsWith('#'))
  .map((line) => line.split('\t') as [string, string])

describe('normalise', () => {
  it.each(cases)('%s', (input, want) => {
    expect(normalise(input)).toBe(want)
  })

  it('turns a blank line into a sentence end', () => {
    expect(normalise('Heading\n\n  Body\ntext')).toBe('Heading. Body text')
  })

  it('leaves only printable ASCII', () => {
    const all = Array.from({ length: 0x3000 }, (_, i) => String.fromCharCode(i)).join('')
    expect(normalise(all)).toMatch(/^[ -~]*$/)
  })
})

describe('numbers', () => {
  it('reads cardinals', () => {
    expect(cardinal(0)).toBe('zero')
    expect(cardinal(101)).toBe('one hundred one')
    expect(cardinal(1_234_567)).toBe('one million two hundred thirty four thousand five hundred sixty seven')
    expect(cardinal(-5)).toBe('minus five')
    expect(cardinal(10n ** 19n)).toBe('one ' + 'oh '.repeat(18) + 'oh')
  })

  it('reads ordinals', () => {
    expect([1, 2, 3, 5, 8, 9, 12, 20, 21, 100].map((n) => ordinal(n))).toEqual([
      'first', 'second', 'third', 'fifth', 'eighth', 'ninth', 'twelfth', 'twentieth', 'twenty first',
      'one hundredth',
    ])
  })

  it('reads years', () => {
    expect([1985, 1900, 1905, 2000, 2005, 2024].map(year)).toEqual([
      'nineteen eighty five', 'nineteen hundred', 'nineteen oh five', 'two thousand', 'two thousand five',
      'twenty twenty four',
    ])
  })
})
