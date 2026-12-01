/**
 * Turns arbitrary text into what the translator reads: printable ASCII. The
 * translator turns anything else into a space, which silently drops letters
 * like the é in "café", so accents are stripped and common typography is
 * mapped first.
 */

const REPLACEMENTS: Record<string, string> = {
  '‘': "'", '’': "'", 'ʼ': "'", '′': "'",
  '“': '"', '”': '"', '″': '"',
  '–': ', ', '—': ', ', '―': ', ',
  '…': '...',
  'ß': 'ss', 'æ': 'ae', 'Æ': 'AE', 'œ': 'oe', 'Œ': 'OE', 'ø': 'o', 'Ø': 'O',
  'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D', 'þ': 'th', 'Þ': 'Th', 'ð': 'th',
  // translate() ends input at "##", and the narrator stops at '#'. expand() reads "#1".
  '#': ' ',
}

export function clean(text: string): string {
  const s = text.normalize('NFKD').replace(/\p{Mn}+/gu, '').replace(/\s*\n\s*\n\s*/g, '. ')
  let out = ''
  for (const c of s) {
    const mapped = REPLACEMENTS[c]
    if (mapped !== undefined) out += mapped
    else if (c >= ' ' && c <= '~') out += c
    else out += ' '
  }
  return out.replace(/\s+/g, ' ').replace(/ ([,.;:!?])/g, '$1').trim()
}
