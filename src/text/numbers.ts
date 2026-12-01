/** Numbers as English words, US style: "one hundred twenty three", no "and". */

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
]
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion']
const ORDINALS: Record<string, string> = {
  zero: 'zeroth', one: 'first', two: 'second', three: 'third', five: 'fifth',
  eight: 'eighth', nine: 'ninth', twelve: 'twelfth',
}

/** Up to 999 quadrillion; anything bigger is read digit by digit. */
export const MAX = 999_999_999_999_999_999n

function below1000(n: number): string {
  const words: string[] = []
  if (n >= 100) words.push(`${ONES[Math.floor(n / 100)]} hundred`)
  const r = n % 100
  if (r === 0) {
    // nothing
  } else if (r < 20) {
    words.push(ONES[r]!)
  } else if (r % 10 === 0) {
    words.push(TENS[r / 10]!)
  } else {
    words.push(`${TENS[Math.floor(r / 10)]} ${ONES[r % 10]}`)
  }
  return words.join(' ')
}

export function cardinal(value: bigint | number): string {
  let n = BigInt(value)
  if (n < 0n) return `minus ${cardinal(-n)}`
  if (n === 0n) return 'zero'
  if (n > MAX) return digits(n.toString())
  const parts: string[] = []
  let scale = 0
  while (n > 0n) {
    const group = Number(n % 1000n)
    if (group !== 0) parts.unshift(below1000(group) + (SCALES[scale] ? ` ${SCALES[scale]}` : ''))
    n /= 1000n
    scale++
  }
  return parts.join(' ')
}

export function ordinal(value: bigint | number): string {
  const words = cardinal(value)
  const last = words.slice(words.lastIndexOf(' ') + 1)
  const head = words.slice(0, words.length - last.length)
  return head + (ORDINALS[last] ?? (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`))
}

/** "nineteen eighty five", "two thousand five", "twenty twenty four", "nineteen hundred". */
export function year(n: number): string {
  if ((n >= 2000 && n <= 2009) || n % 1000 === 0) return cardinal(n)
  const hi = Math.floor(n / 100)
  const lo = n % 100
  if (lo === 0) return `${cardinal(hi)} hundred`
  if (lo < 10) return `${cardinal(hi)} oh ${cardinal(lo)}`
  return `${cardinal(hi)} ${cardinal(lo)}`
}

/** Each digit on its own, zero as "oh", as people read phone numbers. */
export function digits(s: string): string {
  return [...s].filter((c) => c >= '0' && c <= '9').map((c) => (c === '0' ? 'oh' : ONES[+c])).join(' ')
}

/** "3.14" as "three point one four"; `whole` may be empty for ".5". */
export function decimal(whole: string, fraction: string): string {
  const head = whole === '' ? '' : `${cardinal(BigInt(whole))} `
  return `${head}point ${[...fraction].map((c) => ONES[+c]).join(' ')}`
}
