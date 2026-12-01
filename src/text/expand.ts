/**
 * Writes out what translate() can't read: numbers, money, times, dates, units,
 * symbols, acronyms, and the abbreviations whose full stops would otherwise end
 * a sentence. translator.library reads digits one at a time and drops every
 * symbol, so "£20" would be said as "two zero".
 *
 * It runs on the raw text, before clean() folds it to ASCII, so currency signs
 * and fractions are still there. Each rule is a regex replacement; the order
 * matters, most specific first.
 *
 * The same rules are in narrator.device's Kotlin port, and both are checked
 * against fixtures/corpus/expand.tsv.
 */
import { cardinal, decimal, digits, ordinal, year } from './numbers.js'

const LETTER_NAMES: Record<string, string> = {
  A: 'ay', B: 'bee', C: 'see', D: 'dee', E: 'ee', F: 'eff', G: 'jee', H: 'aitch', I: 'eye', J: 'jay',
  K: 'kay', L: 'el', M: 'em', N: 'en', O: 'oh', P: 'pee', Q: 'cue', R: 'ar', S: 'ess', T: 'tee',
  U: 'you', V: 'vee', W: 'double you', X: 'ex', Y: 'why', Z: 'zee',
}

/** Letters by name: "BBC" as "bee bee see". */
export function spell(letters: string): string {
  return [...letters].filter((c) => /[A-Za-z]/.test(c)).map((c) => LETTER_NAMES[c.toUpperCase()]).join(' ')
}

/** Groups are undefined when they didn't take part in the match. */
type Groups = Array<string | undefined>
type Rule = [RegExp, (match: string, g: Groups) => string]

/** " one " with spaces, so neighbouring words stay apart. */
const words = (s: string): string => ` ${s} `
const plain = (n: string): string => n.replace(/,/g, '')

interface Currency {
  major: [string, string]
  minor?: [string, string]
}

const CURRENCIES: Record<string, Currency> = {
  $: { major: ['dollar', 'dollars'], minor: ['cent', 'cents'] },
  '£': { major: ['pound', 'pounds'], minor: ['penny', 'pence'] },
  '€': { major: ['euro', 'euros'], minor: ['cent', 'cents'] },
  '¥': { major: ['yen', 'yen'] },
}

const SCALE_WORDS: Record<string, string> = {
  k: 'thousand', K: 'thousand', m: 'million', M: 'million', bn: 'billion',
  thousand: 'thousand', million: 'million', billion: 'billion', trillion: 'trillion',
}

function money(currency: Currency, whole: string, fraction?: string, scale?: string): string {
  const [one, many] = currency.major
  if (scale !== undefined) {
    const amount = fraction !== undefined ? decimal(whole, fraction) : cardinal(BigInt(whole))
    return words(`${amount} ${SCALE_WORDS[scale]} ${many}`)
  }
  if (fraction !== undefined && currency.minor === undefined) return words(`${decimal(whole, fraction)} ${many}`)
  const major = BigInt(whole)
  const minor = fraction === undefined ? undefined : Number(`${fraction}0`.slice(0, 2))
  const parts: string[] = []
  if (major !== 0n || minor === undefined || minor === 0) parts.push(`${cardinal(major)} ${major === 1n ? one : many}`)
  if (minor !== undefined && minor !== 0) {
    const [cent, cents] = currency.minor!
    parts.push(`${cardinal(minor)} ${minor === 1 ? cent : cents}`)
  }
  return words(parts.join(' and '))
}

const UNITS: Record<string, [string, string]> = {
  km: ['kilometer', 'kilometers'], cm: ['centimeter', 'centimeters'], mm: ['millimeter', 'millimeters'],
  kg: ['kilogram', 'kilograms'], mg: ['milligram', 'milligrams'], lb: ['pound', 'pounds'], lbs: ['pound', 'pounds'],
  oz: ['ounce', 'ounces'], ml: ['milliliter', 'milliliters'], mph: ['miles per hour', 'miles per hour'],
  kph: ['kilometers per hour', 'kilometers per hour'], 'km/h': ['kilometers per hour', 'kilometers per hour'],
  ft: ['foot', 'feet'], kB: ['kilobyte', 'kilobytes'], KB: ['kilobyte', 'kilobytes'], MB: ['megabyte', 'megabytes'],
  GB: ['gigabyte', 'gigabytes'], TB: ['terabyte', 'terabytes'], Hz: ['hertz', 'hertz'],
  kHz: ['kilohertz', 'kilohertz'], MHz: ['megahertz', 'megahertz'], GHz: ['gigahertz', 'gigahertz'],
  ms: ['millisecond', 'milliseconds'], hr: ['hour', 'hours'], hrs: ['hour', 'hours'],
  '°C': ['degree Celsius', 'degrees Celsius'], '°F': ['degree Fahrenheit', 'degrees Fahrenheit'],
  '℃': ['degree Celsius', 'degrees Celsius'], '℉': ['degree Fahrenheit', 'degrees Fahrenheit'],
  '°': ['degree', 'degrees'], x: ['times', 'times'],
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December',
]

/** Each fraction alone, and after a whole number: "½" and "1½". */
const FRACTIONS: Record<string, [string, string]> = {
  '½': ['a half', 'one half'], '⅓': ['a third', 'one third'], '⅔': ['two thirds', 'two thirds'],
  '¼': ['a quarter', 'one quarter'], '¾': ['three quarters', 'three quarters'], '⅕': ['a fifth', 'one fifth'],
  '⅛': ['an eighth', 'one eighth'], '⅜': ['three eighths', 'three eighths'], '⅝': ['five eighths', 'five eighths'],
  '⅞': ['seven eighths', 'seven eighths'],
}

const ABBREVIATIONS: Record<string, string> = {
  Mr: 'Mister', Mrs: 'Missus', Ms: 'Miz', Dr: 'Doctor', Prof: 'Professor', Jr: 'Junior', Sr: 'Senior',
  Mt: 'Mount', approx: 'approximately', vs: 'versus',
}

const SYMBOLS: Record<string, string> = {
  '&': 'and', '@': 'at', '+': 'plus', '=': 'equals', '%': 'percent', '°': 'degrees', '©': 'copyright',
  '®': 'registered', '™': 'trademark', '×': 'times', '÷': 'divided by', '±': 'plus or minus', '§': 'section',
  '€': 'euros', '£': 'pounds', $: 'dollars', '¥': 'yen', '/': 'slash',
}

/** Kept short: the ones people say as words, so they aren't spelled out. */
const SAY_AS_WORDS = new Set(['OK', 'RAM', 'ROM', 'LAN', 'WAN', 'PIN', 'SIM', 'GIF', 'DOS'])

/** Short words in capitals for emphasis, which mustn't be spelled out like an acronym. */
const COMMON_WORDS = new Set([
  'A', 'I', 'AM', 'AN', 'AS', 'AT', 'BE', 'BY', 'DO', 'GO', 'HE', 'IF', 'IN', 'IS', 'IT', 'ME', 'MY', 'NO',
  'OF', 'ON', 'OR', 'SO', 'TO', 'UP', 'WE', 'ALL', 'AND', 'ANY', 'ARE', 'BIG', 'BUT', 'CAN', 'DID', 'FOR',
  'GET', 'GOT', 'HAD', 'HAS', 'HER', 'HIM', 'HIS', 'HOW', 'ITS', 'LET', 'MAY', 'NEW', 'NOT', 'NOW', 'OFF',
  'OLD', 'ONE', 'OUR', 'OUT', 'OWN', 'PUT', 'SAY', 'SEE', 'SHE', 'THE', 'TOO', 'TWO', 'USE', 'WAS', 'WAY',
  'WHO', 'WHY', 'YES', 'YET', 'YOU',
])

const NUMBER = String.raw`\d{1,3}(?:,\d{3})+|\d+`
const TLD = 'com|org|net|io|dev|app|info|edu|gov|uk|co|de|fr|eu|us|ca|au|me|tv'
const re = (pattern: string): RegExp => new RegExp(pattern, 'g')

function time(match: string, g: Groups): string {
  const hour = Number(g[1])
  const minute = Number(g[2])
  if (hour > 24 || minute > 59) return match
  const ampm = g[4] !== undefined ? ` ${spell(`${g[4]}M`)}` : ''
  let said: string
  if (minute === 0 && ampm === '' && hour <= 12) said = `${cardinal(hour)} o'clock`
  else if (minute === 0 && ampm === '') said = `${cardinal(hour)} hundred`
  else if (minute === 0) said = cardinal(hour)
  else if (minute < 10) said = `${cardinal(hour)} oh ${cardinal(minute)}`
  else said = `${cardinal(hour)} ${cardinal(minute)}`
  const seconds = g[3] !== undefined ? ` and ${cardinal(Number(g[3]))} seconds` : ''
  return words(said + ampm + seconds)
}

function numbers(match: string, g: Groups): string {
  const groups = match.match(/\d+/g)!
  // Spaces only make a phone number after a +, an area code in brackets or a
  // leading zero: "1990 2000 2010" isn't one, "0800 123 4567" is.
  const phone = g[1] !== undefined || match.startsWith('(') ||
    (groups[0]!.length >= 3 && groups[0]!.startsWith('0')) ||
    (match.includes('-') && (groups.length >= 3 || groups.join('').length >= 7))
  if (phone) return words((g[1] !== undefined ? 'plus, ' : '') + groups.map(digits).join(', '))
  if (match.includes('-') && groups.length === 2) return words(`${match.split('-')[0]!.trim()} to ${groups[1]}`)
  return match
}

function number(_: string, g: Groups): string {
  const whole = plain(g[1]!)
  if (g[2] !== undefined) return words(decimal(whole, g[2]))
  if (!g[1]!.includes(',') && whole.length > 1 && whole.startsWith('0')) return words(digits(whole))
  if (whole.length > 18) return words(digits(whole))
  if (!g[1]!.includes(',') && whole.length === 4 && +whole >= 1100 && +whole <= 2099) return words(year(+whole))
  return words(cardinal(BigInt(whole)))
}

const RULES: Rule[] = [
  // Typography that changes what the rules below see.
  [/[−‐‑]/g, () => '-'],
  [/[  -  ]/g, () => ' '],
  [/#(?=\s*\d)/g, () => ' number '],

  [/(\d+)?\s?([½⅓⅔¼¾⅕⅛⅜⅝⅞])/g, (_, g) => {
    const [alone, after] = FRACTIONS[g[2]!]!
    return g[1] !== undefined ? words(`${cardinal(BigInt(g[1]))} and ${alone}`) : words(after)
  }],

  // Abbreviations, before their full stops can end a sentence.
  [/\b(Mr|Mrs|Ms|Dr|Prof|Jr|Sr|Mt|approx|vs)\.(?=\s|$)/g, (_, g) => ABBREVIATIONS[g[1]!]!],
  [/\bvs\b/g, () => 'versus'],
  [/\b[Ee]\.g\./g, () => 'for example'],
  [/\b[Ii]\.e\./g, () => 'that is'],
  [/\betc\.(?=\s+[a-z,]|,)/g, () => 'et cetera'],
  [/\betc\./g, () => 'et cetera.'],
  [/\bNo\.\s?(?=\d)/g, () => 'number '],
  [/\b(?:[A-Za-z]\.){2,}(?=\s|$|[,;:!?])/g, (m) => words(spell(m))],

  // Addresses, before their dots and digits are read as sentence ends and numbers.
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (m) => {
    const at = m.indexOf('@')
    return words(`${m.slice(0, at).replace(/\./g, ' dot ')} at ${m.slice(at + 1).replace(/\./g, ' dot ')}`)
  }],
  [re(String.raw`\b(?:https?://)?(?:www\.)?((?:[A-Za-z0-9-]+\.)+(?:${TLD}))\b(/\S*)?`), (_, g) => {
    const full = g[2] ?? ''
    const path = full.replace(/[.,;:!?)]+$/, '')
    const tail = full.slice(path.length)
    const spoken = g[1]!.replace(/\./g, ' dot ') +
      path.replace(/\//g, ' slash ').replace(/\./g, ' dot ').replace(/-/g, ' dash ').replace(/_/g, ' underscore ')
    return words(spoken) + tail
  }],

  // Dates and times.
  [/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, g) => {
    const month = Number(g[2])
    const day = Number(g[3])
    if (month < 1 || month > 12 || day < 1 || day > 31) return m
    return words(`${MONTHS[month - 1]} ${ordinal(day)}, ${year(Number(g[1]))}`)
  }],
  [/\b(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s?([AaPp])\.?[Mm]\.?(?![A-Za-z]))?(?!\d)/g, time],
  [/\b(\d{1,2})\s?([AaPp])\.?[Mm]\.?(?![A-Za-z])/g, (_, g) => words(`${cardinal(Number(g[1]))} ${spell(`${g[2]}M`)}`)],

  // Money.
  [re(String.raw`([$£€¥])\s?(${NUMBER})(?:\.(\d+))?(?:\s?(k|K|m|M|bn|thousand|million|billion|trillion)\b)?`),
    (_, g) => money(CURRENCIES[g[1]!]!, plain(g[2]!), g[3], g[4])],
  [/\b(\d+)p\b/g, (_, g) => words(`${cardinal(BigInt(g[1]!))} ${g[1] === '1' ? 'penny' : 'pence'}`)],

  // Numbers with something attached.
  [/(?<=\d)\s?%/g, () => ' percent '],
  [re(String.raw`\b(${NUMBER})(st|nd|rd|th)\b`), (_, g) => words(ordinal(BigInt(plain(g[1]!))))],
  [re(String.raw`\b(${NUMBER})(\.\d+)?\s?(km/h|kHz|MHz|GHz|Hz|kph|mph|lbs|km|cm|mm|kg|mg|lb|oz|ml|ft|kB|KB|MB|GB|TB|ms|hrs|hr|°C|°F|℃|℉|°|x)(?![A-Za-z])`),
    (_, g) => {
      const [one, many] = UNITS[g[3]!]!
      return `${g[1]}${g[2] ?? ''} ${g[1] === '1' && g[2] === undefined ? one : many} `
    }],
  [/\b(\d+)k\b/g, (_, g) => words(`${cardinal(BigInt(g[1]!))} thousand`)],

  // Runs of numbers: versions, year ranges, phone numbers, then ranges.
  [/\b\d+(?:\.\d+){2,}\b/g, (m) => words(m.split('.').map((n) => cardinal(BigInt(n))).join(' point '))],
  [/\b(1[1-9]\d\d|20\d\d)\s?[-–—]\s?(1[1-9]\d\d|20\d\d|\d\d)\b/g, (_, g) => {
    const from = Number(g[1])
    const to = g[2]!.length === 2 ? Math.floor(from / 100) * 100 + Number(g[2]) : Number(g[2])
    return words(`${year(from)} to ${year(to)}`)
  }],
  [/(?<![\w.])(\+\s?)?(?:\(\d+\)\s?)?\d+(?:[- ]\d+)+(?![\w.])/g, numbers],
  [/(?<=\d)\s?[–—]\s?(?=\d)/g, () => ' to '],
  [/(?<![\w.])-(?=\d)/g, () => 'minus '],

  // A letter stuck to a number: "A4", "4K", "3D", "MP3".
  [/\b([A-Z])(?=\d)/g, (m) => words(spell(m))],
  [/(?<=\d)([A-Za-z])\b/g, (m) => words(spell(m))],
  [/(?<=[A-Za-z])(?=\d)|(?<=\d)(?=[A-Za-z])/g, () => ' '],

  // Plain numbers.
  [re(String.raw`(?<![\d.])(${NUMBER})(?:\.(\d+))?(?!\d)`), number],
  [/(?<![\w.])\.(\d+)/g, (_, g) => words(decimal('', g[1]!))],

  // Symbols the translator would drop.
  [/[&@+=%°©®™×÷±§€£$¥/]/g, (m) => words(SYMBOLS[m]!)],
]

/** Acronyms are spelled out, unless the text is in capitals throughout, where they're just words. */
function acronyms(text: string): string {
  const letters = text.replace(/[^\p{L}]/gu, '')
  const shouting = letters.length >= 8 && [...letters].filter((c) => c !== c.toLowerCase()).length > letters.length * 0.8
  return text.replace(/\b([A-Z]{1,5})(s?)\b/g, (m, caps: string, plural: string) => {
    if (SAY_AS_WORDS.has(caps)) return caps === 'OK' ? 'okay' : caps
    if (COMMON_WORDS.has(caps) && plural === '') return m
    // "Is", "As": a capital and a lower-case s is a word, not a plural acronym.
    if (caps.length === 1 && plural !== '') return m
    const vowel = /[AEIOU]/.test(caps)
    if (shouting && vowel) return m
    if (caps.length > 3 && vowel) return m
    return words(spell(caps) + (plural === '' ? '' : 'z'))
  })
}

export function expand(text: string): string {
  // Accents off first, or a word boundary falls inside "Zürich" and the Z is
  // spelled out. Canonical decomposition leaves ½ and ℃ for the rules below.
  let s = text.normalize('NFD').replace(/\p{Mn}+/gu, '')
  for (const [pattern, replace] of RULES) {
    s = s.replace(pattern, (match: string, ...rest: unknown[]) => {
      // replace() passes the groups, then the offset, the string and (with
      // named groups) an object: keep the groups, numbered from 1.
      const end = rest.findIndex((x) => typeof x === 'number')
      return replace(match, [match, ...(rest.slice(0, end) as Groups)])
    })
  }
  return acronyms(s)
}
