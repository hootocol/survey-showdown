import { describe, expect, it } from 'vitest'
import {
  bonusQuestions,
  gameWonByA,
  faceoffWon,
  makeQuestion,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
} from '../engine/testFixtures'
import type { SurveyPack } from '../surveys/types'
import { SurveySource } from '../surveys/types'
import { bonusQuestionsFor, nextQuestion } from './questions'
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
    const state = run([
      startGame(),
      startRound(pack.questions[0]),
      showQuestion,
    ])
    expect(nextQuestion(pack, state)?.id).toBe('q2')
  })

  it('skips questions from completed rounds', () => {
    const state = run([
      startGame(),
      startRound(pack.questions[0]),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
      strike(),
      strike(),
      strike(),
      strike(),
      startRound(pack.questions[1]),
      showQuestion,
    ])
    expect(nextQuestion(pack, state)).toBeNull()
  })
})

describe('choosing the bonus questions', () => {
  const sevenQuestions = [1, 2, 3, 4, 5, 6, 7].map((n) => makeQuestion(`q${n}`))
  const won = run(gameWonByA())

  it("uses the pack's own bonus questions", () => {
    const withBonus = { ...pack, bonusQuestions: bonusQuestions() }
    expect(bonusQuestionsFor(withBonus, won)?.map((q) => q.id)).toEqual([
      'b1',
      'b2',
      'b3',
      'b4',
      'b5',
    ])
  })

  it('falls back to questions not played in the game', () => {
    // gameWonByA played q1.
    const plain = { ...pack, questions: sevenQuestions }
    expect(bonusQuestionsFor(plain, won)?.map((q) => q.id)).toEqual([
      'q2',
      'q3',
      'q4',
      'q5',
      'q6',
    ])
  })

  it('has none when the pack is too small', () => {
    const tooFewBonus = { ...pack, bonusQuestions: bonusQuestions().slice(1) }
    expect(bonusQuestionsFor(tooFewBonus, won)).toBeNull()
  })
})
