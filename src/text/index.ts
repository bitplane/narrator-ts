/**
 * Text normalisation for translate(): an addition, not part of the Amiga.
 * translator.library reads digits one at a time and drops symbols; normalise()
 * writes them out as words first, then folds the result to the ASCII the
 * translator reads.
 */
import { clean } from './clean.js'
import { expand } from './expand.js'

export { clean } from './clean.js'
export { expand, spell } from './expand.js'
export { cardinal, decimal, digits, ordinal, year } from './numbers.js'

export function normalise(text: string): string {
  return clean(expand(text))
}
