import { describe, expect, it } from 'vitest'
import { sameAnswer } from './sameAnswer'

describe('the same answer, said again (D53)', () => {
  it.each([
    ['Frisbee', 'a frisbee'],
    ['Frisbee', 'FRISBEES!'],
    ['Frisbee', ' the  Frisbee '],
    ['Hot dog', 'Hotdogs'],
    ['Berry', 'Berries'],
    ["Grandma's", 'Grandmas'],
    ["Mom's car", 'moms car'],
    ['Box', 'Boxes'],
    ['Potato', 'potatoes'],
    ['Glass', 'Glasses'],
    ['Dish', 'dishes'],
    ['Movie', 'movies'],
    ['Cookie', 'cookies'],
    ['Shoe', 'shoes'],
    ['Horse', 'horses'],
    ['Bus', 'buses'],
    ['Prize', 'prizes'],
    ['Headache', 'headaches'],
    ['Café', 'cafe'],
  ])('"%s" and "%s" are the same', (a, b) => {
    expect(sameAnswer(a, b)).toBe(true)
    expect(sameAnswer(b, a)).toBe(true)
  })

  it.each([
    ['Kit', 'Kites'],
    ['Cloth', 'Clothes'],
    ['Hat', 'Hates'],
    ['Plan', 'Planes'],
    ['Frisbee', 'Kites'],
    ['Mr', 'Mrs'],
    ['Hi', 'his'],
    ['Frisbee', 'Playing catch'],
    ['', ''],
    ['the', 'a'],
  ])('"%s" and "%s" are not', (a, b) => {
    expect(sameAnswer(a, b)).toBe(false)
  })
})
