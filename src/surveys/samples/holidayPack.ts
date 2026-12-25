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
  bonusQuestions: [
    // Questions most people answer the same way (D54): five answers and a big
    // top one, so the bonus goal can be reached.
    buildQuestion(
      'holiday-bonus-1',
      'Name a holiday tradition families do together',
      [
        ['Decorate the tree', 48, ['decorating', 'decorate']],
        ['Open presents', 22, ['presents', 'gifts']],
        ['Bake cookies', 14, ['baking']],
        ['Watch movies', 8, ['movies']],
        ['Sing carols', 4, ['caroling', 'carols']],
      ],
    ),
    buildQuestion(
      'holiday-bonus-2',
      'Name a food people eat too much of at a holiday dinner',
      [
        ['Turkey', 46],
        ['Pie', 20, ['pumpkin pie']],
        ['Mashed potatoes', 15, ['potatoes']],
        ['Stuffing', 10],
        ['Ham', 5],
      ],
    ),
    buildQuestion(
      'holiday-bonus-3',
      'Name something you need to build a snowman',
      [
        ['Snow', 52],
        ['Carrot', 30, ['carrots']],
        ['Hat', 6, ['top hat']],
        ['Scarf', 5],
        ['Coal', 3],
      ],
    ),
    buildQuestion(
      'holiday-bonus-4',
      "Name a gift that's easy to buy at the last minute",
      [
        ['Gift card', 60, ['gift cards']],
        ['Socks', 12],
        ['Candle', 10, ['candles']],
        ['Chocolate', 9],
        ['Mug', 4],
      ],
    ),
    buildQuestion(
      'holiday-bonus-5',
      "Name something you'd see in a winter parade",
      [
        ['Santa', 55, ['santa claus']],
        ['Floats', 18, ['float']],
        ['Marching band', 12, ['band']],
        ['Reindeer', 6],
        ['Elves', 4, ['elf']],
      ],
    ),
  ],
  questions: [
    buildQuestion('holiday-1', 'Name something you hang on a Christmas tree', [
      ['Ornaments', 30, ['balls', 'baubles']],
      ['Lights', 20],
      ['Tinsel', 10],
      ['Star', 8, ['angel']],
      ['Candy canes', 6, ['candy cane']],
      ['Garland', 5],
      ['Popcorn string', 4, ['popcorn']],
      ['Bows', 3, ['ribbon']],
      ['Photos', 3, ['pictures']],
      ['Snowflakes', 3, ['snowflake']],
    ]),
    buildQuestion('holiday-2', 'Name a popular holiday cookie', [
      ['Sugar cookies', 34],
      ['Gingerbread', 28, ['gingerbread man']],
      ['Chocolate chip', 14],
      ['Snickerdoodles', 9],
      ['Peanut butter', 6],
    ]),
    buildQuestion('holiday-3', "Name something people do on New Year's Eve", [
      ['Party', 28],
      ['Count down', 20, ['countdown']],
      ['Kiss someone', 12, ['kiss']],
      ['Watch fireworks', 10, ['fireworks']],
      ['Make a toast', 8, ['toast', 'drink champagne']],
      ['Make resolutions', 6, ['resolutions']],
      ['Watch the ball drop', 5, ['ball drop']],
      ['Sing', 3, ['auld lang syne']],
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
      ['Ice', 30],
      ['Snow', 22],
      ['Ice cream', 12],
      ['Freezer', 8, ['fridge']],
      ['My feet', 5, ['feet', 'toes']],
      ['Winter', 5],
      ['Popsicle', 4, ['ice pop']],
      ['North Pole', 3, ['arctic']],
      ['Penguin', 3, ['penguins']],
    ]),
    buildQuestion('holiday-6', 'Name a snack for a holiday movie night', [
      ['Popcorn', 51],
      ['Hot chocolate', 16, ['hot cocoa', 'cocoa']],
      ['Candy', 13],
      ['Cookies', 9],
      ['Eggnog', 5],
    ]),
    buildQuestion('holiday-7', 'Name something you shovel', [
      ['Snow', 64],
      ['Dirt', 18, ['soil']],
      ['Sand', 9],
      ['Manure', 5],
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
