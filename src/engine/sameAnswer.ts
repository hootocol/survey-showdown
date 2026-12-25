/** Little words that don't change an answer: "a frisbee" is "frisbee". */
const FILLER = new Set(['a', 'an', 'the', 'some'])

/** "-es" makes a plural only after these: boxes, dishes, buses, potatoes. */
const ES_PLURAL = /(s|x|z|ch|sh|o)es$/
/** Shorter words ending in "s" are rarely plurals: "his", "Mrs", "bus". */
const MIN_PLURAL_LENGTH = 4

/**
 * What an answer could be in the singular: itself, and the plurals it might
 * be (movies → movie, berries → berry or berrie, boxes → box).
 */
function singulars(text: string): Set<string> {
  const forms = new Set([text])
  if (text.length < MIN_PLURAL_LENGTH || !text.endsWith('s')) return forms
  if (!text.endsWith('ss')) forms.add(text.slice(0, -1))
  if (ES_PLURAL.test(text)) forms.add(text.slice(0, -2))
  if (text.endsWith('ies')) forms.add(`${text.slice(0, -3)}y`)
  return forms
}

/**
 * An answer reduced to what it says: no case, accents, punctuation,
 * apostrophes, filler words or spaces ("Hot dogs" is "hotdogs").
 */
function gist(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word && !FILLER.has(word))
    .join('')
}

/**
 * Two answers in the same words, loosely (D53): a repeat when said again. A
 * plural ending on the last word doesn't count.
 */
export function sameAnswer(a: string, b: string): boolean {
  const x = gist(a)
  const y = gist(b)
  if (x === '' || y === '') return false
  const ys = singulars(y)
  return [...singulars(x)].some((form) => ys.has(form))
}
