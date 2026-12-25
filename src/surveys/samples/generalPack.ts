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
    // Questions most people answer the same way (D54): five answers and a big
    // top one, so the bonus goal can be reached.
    buildQuestion('general-bonus-1', "Name a fruit you'd pack in a lunchbox", [
      ['Apple', 50, ['apples']],
      ['Banana', 24, ['bananas']],
      ['Grapes', 10, ['grape']],
      ['Orange', 7, ['oranges', 'clementine']],
      ['Strawberries', 4, ['strawberry']],
    ]),
    buildQuestion(
      'general-bonus-2',
      'Name something people do right after waking up',
      [
        ['Brush teeth', 44, ['brush my teeth']],
        ['Check phone', 24, ['look at phone', 'phone']],
        ['Shower', 12, ['take a shower']],
        ['Make coffee', 10, ['coffee']],
        ['Use the bathroom', 6, ['bathroom']],
      ],
    ),
    buildQuestion(
      'general-bonus-3',
      'Name a pet that lives in a cage or tank',
      [
        ['Fish', 46, ['goldfish']],
        ['Hamster', 28, ['hamsters']],
        ['Bird', 12, ['parrot', 'parakeet']],
        ['Guinea pig', 6],
        ['Snake', 4],
      ],
    ),
    buildQuestion(
      'general-bonus-4',
      'Name something people lose all the time',
      [
        ['Keys', 56, ['key', 'car keys']],
        ['Phone', 18],
        ['Glasses', 10, ['sunglasses']],
        ['TV remote', 8, ['remote']],
        ['Wallet', 4],
      ],
    ),
    buildQuestion('general-bonus-5', "Name a topping you'd put on a pizza", [
      ['Pepperoni', 58],
      ['Sausage', 14],
      ['Mushrooms', 12, ['mushroom']],
      ['Extra cheese', 7, ['cheese']],
      ['Pineapple', 4],
    ]),
  ],
  questions: [
    buildQuestion(
      'general-1',
      'Name something you might find in a junk drawer',
      [
        ['Batteries', 22, ['battery']],
        ['Rubber bands', 16, ['rubber band']],
        ['Tape', 11],
        ['Pens', 10, ['pen', 'pencils']],
        ['Scissors', 8],
        ['Keys', 7, ['key']],
        ['Takeout menus', 6, ['menus']],
        ['Coins', 5, ['change', 'pennies']],
        ['Twist ties', 4, ['twist tie']],
        ['Paper clips', 3, ['paper clip']],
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
      ['Pizza', 30],
      ['Burger', 20, ['hamburger', 'cheeseburger']],
      ['Chicken wings', 14, ['wings']],
      ['Tacos', 10, ['taco']],
      ['Fries', 7, ['french fries']],
      ['Sandwich', 5],
      ['Hot dog', 4, ['hotdog']],
      ['Popcorn', 3],
    ]),
    buildQuestion('general-5', 'Name something you take on a camping trip', [
      ['Tent', 32],
      ['Sleeping bag', 18],
      ['Flashlight', 12, ['torch', 'lantern']],
      ['Food', 9, ['snacks']],
      ['Bug spray', 7, ['insect repellent']],
      ['Matches', 5, ['lighter']],
      ['Marshmallows', 4, ['smores', "s'mores"]],
      ['First aid kit', 3, ['first aid']],
      ['Fishing pole', 3, ['fishing rod']],
    ]),
    buildQuestion('general-6', 'Name a chore kids try to get out of', [
      ['Washing dishes', 36, ['dishes']],
      ['Cleaning their room', 27, ['clean room']],
      ['Taking out the trash', 14, ['trash', 'garbage']],
      ['Laundry', 9],
      ['Mowing the lawn', 7, ['mowing', 'yard work']],
    ]),
    buildQuestion('general-7', 'Name something that has buttons', [
      ['Shirt', 28],
      ['Remote control', 22, ['remote']],
      ['Phone', 12],
      ['Coat', 10, ['jacket']],
      ['Elevator', 7],
      ['Keyboard', 6, ['computer']],
      ['Microwave', 4],
      ['Calculator', 3],
    ]),
    buildQuestion('general-8', 'Name a place where you have to be quiet', [
      ['Library', 54],
      ['Church', 19, ['place of worship']],
      ['Hospital', 12],
      ['Movie theater', 9, ['movies', 'cinema']],
    ]),
  ],
}
