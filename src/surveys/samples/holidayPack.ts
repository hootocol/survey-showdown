import type { SurveyPack } from '../types'
import { SurveySource } from '../types'
import { buildQuestion } from './build'

/** Original questions; point values are invented for play, not from a real poll. */
export const holidayPack: SurveyPack = {
  id: 'sample-holiday',
  title: 'Holiday Party',
  description: 'Winter-holiday questions for a festive game night.',
  author: 'Survey Showdown',
  createdAt: '2026-12-07T00:00:00Z',
  source: SurveySource.MANUAL,
  questions: [
    buildQuestion('holiday-1', 'Name something you hang on a holiday tree', [
      ['Ornaments', 45, ['balls', 'baubles']],
      ['Lights', 24],
      ['Tinsel', 11, ['garland']],
      ['Star', 8, ['angel']],
      ['Candy canes', 6],
    ]),
    buildQuestion('holiday-2', 'Name a popular holiday cookie', [
      ['Sugar cookies', 34],
      ['Gingerbread', 28, ['gingerbread man']],
      ['Chocolate chip', 14],
      ['Snickerdoodles', 9],
      ['Peanut butter', 6],
    ]),
    buildQuestion('holiday-3', "Name something people do on New Year's Eve", [
      ['Party', 33],
      ['Count down', 25, ['countdown']],
      ['Kiss someone', 14, ['kiss']],
      ['Watch fireworks', 11, ['fireworks']],
      ['Make a toast', 9, ['toast', 'drink champagne']],
    ]),
    buildQuestion('holiday-4', 'Name a gift that is hard to wrap', [
      ['Bicycle', 32, ['bike']],
      ['Ball', 21, ['basketball', 'football']],
      ['Puppy', 12, ['pet', 'dog']],
      ['Guitar', 10],
      ['TV', 8, ['television']],
      ['Golf clubs', 6],
    ]),
    buildQuestion('holiday-5', 'Name something that is cold', [
      ['Ice', 38],
      ['Snow', 27],
      ['Ice cream', 15],
      ['Freezer', 9, ['fridge']],
      ['My feet', 5, ['feet', 'toes']],
    ]),
    buildQuestion('holiday-6', 'Name a snack for a holiday movie night', [
      ['Popcorn', 51],
      ['Hot chocolate', 16, ['hot cocoa', 'cocoa']],
      ['Candy', 13],
      ['Cookies', 9],
      ['Eggnog', 5],
    ]),
    buildQuestion('holiday-7', 'Name something you shovel', [
      ['Snow', 62],
      ['Dirt', 16, ['soil']],
      ['Sand', 8],
      ['Food', 6],
      ['Manure', 4],
    ]),
    buildQuestion('holiday-8', 'Name a reason to return a gift', [
      ['Wrong size', 46, ["doesn't fit"]],
      ["Don't like it", 25],
      ['Already have it', 12, ['duplicate']],
      ['Broken', 8, ['damaged']],
      ['Ugly', 4],
    ]),
  ],
}
