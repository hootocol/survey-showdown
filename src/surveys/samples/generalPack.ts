import type { SurveyPack } from '../types'
import { SurveySource } from '../types'
import { buildQuestion } from './build'

/** Original questions; point values are invented for play, not from a real poll. */
export const generalPack: SurveyPack = {
  id: 'sample-general',
  title: 'General Fun',
  description: 'Everyday questions for any party.',
  author: 'Survey Showdown',
  createdAt: '2026-12-07T00:00:00Z',
  source: SurveySource.MANUAL,
  bonusQuestions: [
    buildQuestion('general-bonus-1', "Name a fruit you'd pack in a lunchbox", [
      ['Apple', 38, ['apples']],
      ['Banana', 24, ['bananas']],
      ['Grapes', 12, ['grape']],
      ['Orange', 9, ['oranges', 'clementine']],
      ['Strawberries', 5, ['strawberry']],
      ['Pear', 4, ['pears']],
    ]),
    buildQuestion(
      'general-bonus-2',
      'Name something people do right after waking up',
      [
        ['Brush teeth', 30, ['brush my teeth']],
        ['Check phone', 22, ['look at phone', 'phone']],
        ['Shower', 15, ['take a shower']],
        ['Make coffee', 13, ['coffee']],
        ['Use the bathroom', 9, ['bathroom']],
        ['Stretch', 5],
      ],
    ),
    buildQuestion(
      'general-bonus-3',
      'Name a pet that lives in a cage or tank',
      [
        ['Hamster', 31, ['hamsters']],
        ['Fish', 25, ['goldfish']],
        ['Bird', 16, ['parrot', 'parakeet']],
        ['Guinea pig', 11],
        ['Snake', 6],
        ['Rabbit', 5, ['bunny']],
      ],
    ),
    buildQuestion(
      'general-bonus-4',
      'Name something people lose all the time',
      [
        ['Keys', 44, ['key', 'car keys']],
        ['Phone', 18],
        ['Glasses', 12, ['sunglasses']],
        ['TV remote', 10, ['remote']],
        ['Wallet', 7],
        ['Socks', 4, ['sock']],
      ],
    ),
    buildQuestion('general-bonus-5', "Name a topping you'd put on a pizza", [
      ['Pepperoni', 42],
      ['Mushrooms', 17, ['mushroom']],
      ['Sausage', 12],
      ['Extra cheese', 9, ['cheese']],
      ['Onions', 6, ['onion']],
      ['Peppers', 5, ['green peppers']],
      ['Pineapple', 4],
    ]),
  ],
  questions: [
    buildQuestion(
      'general-1',
      'Name something you might find in a junk drawer',
      [
        ['Batteries', 28, ['battery']],
        ['Rubber bands', 19, ['rubber band']],
        ['Tape', 14],
        ['Pens', 12, ['pen', 'pencils']],
        ['Scissors', 9],
        ['Keys', 7, ['key']],
        ['Takeout menus', 5, ['menus']],
      ],
    ),
    buildQuestion('general-2', 'Name a reason you might be late for work', [
      ['Traffic', 41],
      ['Overslept', 26, ['slept in', 'alarm']],
      ['Car trouble', 12, ['flat tire', 'car broke down']],
      ['Kids', 9, ['children']],
      ['Weather', 6, ['snow', 'rain']],
    ]),
    buildQuestion(
      'general-3',
      'Name something people do while waiting in line',
      [
        ['Look at their phone', 52, ['phone', 'scroll', 'text']],
        ['Talk', 14, ['chat']],
        ['People-watch', 11],
        ['Complain', 9],
        ['Read', 6],
      ],
    ),
    buildQuestion('general-4', 'Name a food people eat with their hands', [
      ['Pizza', 33],
      ['Burger', 22, ['hamburger', 'cheeseburger']],
      ['Chicken wings', 16, ['wings']],
      ['Tacos', 11, ['taco']],
      ['Fries', 8, ['french fries']],
      ['Sandwich', 5],
    ]),
    buildQuestion('general-5', 'Name something you take on a camping trip', [
      ['Tent', 38],
      ['Sleeping bag', 21],
      ['Flashlight', 14, ['torch', 'lantern']],
      ['Food', 10, ['snacks']],
      ['Bug spray', 7, ['insect repellent']],
      ['Matches', 5, ['lighter']],
    ]),
    buildQuestion('general-6', 'Name a chore kids try to get out of', [
      ['Washing dishes', 36, ['dishes']],
      ['Cleaning their room', 27, ['clean room']],
      ['Taking out the trash', 14, ['trash', 'garbage']],
      ['Laundry', 9],
      ['Mowing the lawn', 7, ['mowing', 'yard work']],
    ]),
    buildQuestion('general-7', 'Name something that has buttons', [
      ['Shirt', 31],
      ['Remote control', 25, ['remote']],
      ['Phone', 14],
      ['Coat', 11, ['jacket']],
      ['Elevator', 8],
      ['Keyboard', 6, ['computer']],
    ]),
    buildQuestion('general-8', 'Name a place where you have to be quiet', [
      ['Library', 54],
      ['Church', 17, ['place of worship']],
      ['Hospital', 10],
      ['Movie theater', 8, ['movies', 'cinema']],
      ['Funeral', 5],
    ]),
  ],
}
