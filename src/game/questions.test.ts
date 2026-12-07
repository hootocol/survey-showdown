import { describe, expect, it } from 'vitest'
import {
  faceoffWon,
  makeQuestion,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
} from '../engine/testFixtures'
import type { SurveyPack } from '../surveys/types'
import { SurveySource } from '../surveys/types'
import { nextQuestion } from './questions'
import { Team } from '../engine/types'

const pack: SurveyPack = {
  id: 'p',
  title: 'Test pack',
  createdAt: '2026-12-07T00:00:00Z',
  source: SurveySource.MANUAL,
  questions: [makeQuestion('q1'), makeQuestion('q2')],
}

describe('choosing the next question', () => {
  it('starts with the first question in the pack', () => {
    expect(nextQuestion(pack, run([startGame()]))?.id).toBe('q1')
  })

  it('skips the question already on the board', () => {
    const state = run([startGame(), startRound(pack.questions[0])])
    expect(nextQuestion(pack, state)?.id).toBe('q2')
  })

  it('skips questions from completed rounds', () => {
    const state = run([
      startGame(),
      startRound(pack.questions[0]),
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
      strike(),
      strike(),
      strike(),
      strike(),
      startRound(pack.questions[1]),
    ])
    expect(nextQuestion(pack, state)).toBeNull()
  })
})
