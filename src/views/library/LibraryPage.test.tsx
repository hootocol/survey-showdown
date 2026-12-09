// @vitest-environment jsdom
import Anthropic from '@anthropic-ai/sdk'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { AiMessage } from '../../ai/errors'
import { fakeClaude, fruitQuestion, heldReply } from '../../ai/fakeClaude'
import { BONUS_QUESTIONS } from '../../engine/types'
import { loadLibrary, saveLibrary } from '../../surveys/library'
import { generalPack } from '../../surveys/samples/generalPack'
import type { SurveyPack } from '../../surveys/types'
import { LibraryPage } from './LibraryPage'

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const saved = () => loadLibrary(localStorage)
/** The list entry for a set, by its title. */
const entry = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('li') as HTMLElement
const question = (name: string) => screen.getByRole('listitem', { name })

/** A set of your own (a copy of the general sample), already in the library. */
const mine = (): SurveyPack => ({
  ...structuredClone(generalPack),
  id: 'mine',
  title: 'Mine',
})

/** Opens your own set in the editor. */
async function editMine(claude: Anthropic | null = null) {
  saveLibrary(localStorage, [mine()])
  const user = userEvent.setup()
  render(<LibraryPage claude={claude} />)
  await user.click(within(entry('Mine')).getByRole('button', { name: 'Edit' }))
  return user
}

const questions = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => fruitQuestion(`${prefix} number${i}`))

beforeEach(() => localStorage.clear())

describe('question set library', () => {
  it('lists the sample sets, ready to play', () => {
    render(<LibraryPage claude={null} />)
    expect(entry('General Fun')).toHaveTextContent(
      '8 questions, 5 bonus questions',
    )
    expect(entry('Holiday Party')).toBeInTheDocument()
    expect(screen.getByText('No sets of your own yet.')).toBeInTheDocument()
  })

  it('makes sets only with Claude: no blank sets, no files', () => {
    render(<LibraryPage claude={null} />)
    expect(
      screen.queryByRole('button', { name: 'New question set' }),
    ).toBeNull()
    expect(screen.queryByText(/import/i)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Export' })).toBeNull()
  })

  it('edits a question: its words, answers, points and other wordings', async () => {
    const user = await editMine()
    await user.click(button('Edit question 1'))
    const text = screen.getByLabelText('Question')
    await user.clear(text)
    await user.type(text, 'Name a battery user')
    const points = screen.getByLabelText('Answer 1 points')
    await user.clear(points)
    await user.type(points, '25')
    await user.type(screen.getByLabelText('Answer 2 other wordings'), ', clock')
    await user.click(button('Done with this question'))

    const edited = saved()[0].questions[0]
    expect(edited.text).toBe('Name a battery user')
    expect(edited.answers[0].points).toBe(25)
    expect(edited.answers[1].aliases.at(-1)).toBe('clock')
    expect(question('Question 1')).toHaveTextContent('Ready')
  })

  it('says what a question still needs', async () => {
    const user = await editMine()
    await user.click(button('Edit question 1'))
    await user.clear(screen.getByLabelText('Question'))
    await user.clear(screen.getByLabelText('Answer 1'))
    expect(screen.getByText('Write the question.')).toBeInTheDocument()
    expect(screen.getByText('Answer 1 needs words.')).toBeInTheDocument()
    await user.click(button('Done with this question'))
    expect(question('Question 1')).toHaveTextContent('Needs work')
  })

  it('removes answers, and adds them back up to 10', async () => {
    const user = await editMine()
    await user.click(button('Edit question 1')) // 10 answers
    expect(button('Add answer')).toBeDisabled()
    await user.click(button('Remove answer 10'))
    expect(screen.queryByLabelText('Answer 10')).toBeNull()
    await user.click(button('Add answer'))
    expect(screen.getByLabelText('Answer 10')).toHaveValue('')
  })

  it('removes a question', async () => {
    const user = await editMine()
    const first = mine().questions[1].text
    await user.click(button('Remove question 1'))
    expect(saved()[0].questions).toHaveLength(7)
    expect(saved()[0].questions[0].text).toBe(first)
  })

  it('renames a set, saved as you type', async () => {
    const user = await editMine()
    const title = screen.getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Fruit')
    expect(saved()[0].title).toBe('Fruit')
    await user.click(button('Done'))
    expect(entry('Fruit')).toHaveTextContent('8 questions')
  })

  it('copies a sample so it can be edited', async () => {
    const user = userEvent.setup()
    render(<LibraryPage claude={null} />)
    expect(
      within(entry('General Fun')).queryByRole('button', { name: 'Edit' }),
    ).toBeNull()
    await user.click(
      within(entry('General Fun')).getByRole('button', { name: 'Duplicate' }),
    )
    expect(saved()[0].title).toBe('General Fun (copy)')
    expect(screen.getByLabelText('Title')).toHaveValue('General Fun (copy)')
  })

  it('asks before deleting a set', async () => {
    saveLibrary(localStorage, [mine()])
    const user = userEvent.setup()
    render(<LibraryPage claude={null} />)
    await user.click(
      within(entry('Mine')).getByRole('button', { name: 'Delete' }),
    )
    expect(saved()).toHaveLength(1)
    await user.click(button('Yes, delete "Mine"'))
    expect(saved()).toEqual([])
  })
})

describe('generating with Claude', () => {
  it('needs an API key, and says where to add one', () => {
    render(<LibraryPage claude={null} />)
    expect(button('Generate a question set')).toBeDisabled()
    expect(screen.getByText(/Settings/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      '#/settings',
    )
  })

  it('generates a set from a topic, saves it and opens it', async () => {
    const { claude, prompt } = fakeClaude({
      title: 'Snack Attack',
      questions: questions('Name a snack', 3),
      bonusQuestions: questions('Quick', 7),
    })
    const user = userEvent.setup()
    render(<LibraryPage claude={claude} />)
    await user.type(screen.getByLabelText('Topic'), 'snacks')
    const count = screen.getByLabelText('Questions')
    await user.clear(count)
    await user.type(count, '3')
    await user.click(button('Generate a question set'))

    expect(await screen.findByLabelText('Title')).toHaveValue('Snack Attack')
    expect(prompt()).toContain('snacks')
    expect(prompt()).toContain('3 questions')
    expect(saved()[0].questions).toHaveLength(3)
    expect(
      screen.getByText(
        `Claude wrote 3 questions and ${BONUS_QUESTIONS} bonus questions.`,
      ),
    ).toBeInTheDocument()
  })

  it('says why generating failed, and saves nothing', async () => {
    const { claude } = fakeClaude(
      Anthropic.APIError.generate(429, undefined, 'x', new Headers()),
    )
    const user = userEvent.setup()
    render(<LibraryPage claude={claude} />)
    await user.click(button('Generate a question set'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      AiMessage.RATE_LIMITED,
    )
    expect(saved()).toEqual([])
    expect(button('Generate a question set')).toBeEnabled()
  })

  it('asks for a sensible number of questions', async () => {
    const { claude, create } = fakeClaude()
    const user = userEvent.setup()
    render(<LibraryPage claude={claude} />)
    const count = screen.getByLabelText('Questions')
    await user.clear(count)
    await user.type(count, '0')
    await user.click(button('Generate a question set'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ask for 2 to 15 questions.',
    )
    expect(create).not.toHaveBeenCalled()
  })

  it('adds more questions to a set', async () => {
    const { claude, prompt } = fakeClaude({
      questions: questions('Name a planet', 2),
    })
    const user = await editMine(claude)
    const count = screen.getByLabelText('How many more')
    await user.clear(count)
    await user.type(count, '2')
    await user.click(button('Generate more'))
    expect(
      await screen.findByText('Claude added 2 questions.'),
    ).toBeInTheDocument()
    expect(prompt()).toContain(mine().questions[0].text)
    expect(saved()[0].questions).toHaveLength(10)
    expect(question('Question 10')).toHaveTextContent('Name a planet number1')
  })

  it("doesn't pull the host out of a set they went on to edit", async () => {
    saveLibrary(localStorage, [mine()])
    const held = heldReply({
      title: 'Snack Attack',
      questions: questions('Name a snack', 3),
      bonusQuestions: [],
    })
    const { claude } = fakeClaude(held.reply)
    const user = userEvent.setup()
    render(<LibraryPage claude={claude} />)
    await user.click(button('Generate a question set'))
    await user.click(
      within(entry('Mine')).getByRole('button', { name: 'Edit' }),
    )
    held.release()
    expect(
      await screen.findByText(/Claude wrote 3 questions/),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Mine')
    expect(saved().map((p) => p.title)).toEqual(['Mine', 'Snack Attack'])
    expect(saved()[0].questions).toHaveLength(8)
  })

  it('keeps the topic for another try when writing fails meanwhile', async () => {
    saveLibrary(localStorage, [mine()])
    const held = heldReply(
      Anthropic.APIError.generate(429, undefined, 'x', new Headers()),
    )
    const { claude } = fakeClaude(held.reply)
    const user = userEvent.setup()
    render(<LibraryPage claude={claude} />)
    await user.type(screen.getByLabelText('Topic'), 'snacks')
    await user.click(button('Generate a question set'))
    await user.click(
      within(entry('Mine')).getByRole('button', { name: 'Edit' }),
    )
    held.release()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      AiMessage.RATE_LIMITED,
    )
    await user.click(button('Done'))
    expect(screen.getByLabelText('Topic')).toHaveValue('snacks')
  })

  it('keeps the set open until its new questions are in', async () => {
    const held = heldReply({ questions: questions('Name a planet', 3) })
    const { claude } = fakeClaude(held.reply)
    const user = await editMine(claude)
    await user.click(button('Generate more'))
    expect(button('Done')).toBeDisabled()
    expect(screen.getByText('Claude is writing…')).toBeInTheDocument()
    held.release()
    expect(
      await screen.findByText('Claude added 3 questions.'),
    ).toBeInTheDocument()
    expect(button('Done')).toBeEnabled()
  })

  it("adds the host's own question, with answers by Claude, open to check", async () => {
    const { claude, prompt } = fakeClaude({
      answers: fruitQuestion('x').answers,
    })
    const user = await editMine(claude)
    await user.type(
      screen.getByLabelText('Your own question'),
      'Name something in a lunchbox',
    )
    await user.click(button('Add it, with answers'))
    expect(
      await screen.findByText('Claude wrote 5 answers for your question.'),
    ).toBeInTheDocument()
    expect(prompt()).toContain('Name something in a lunchbox')
    const added = saved()[0].questions.at(-1)!
    expect(added.text).toBe('Name something in a lunchbox')
    // Open in the editor, to check Claude's answers.
    expect(screen.getByLabelText('Question')).toHaveValue(
      'Name something in a lunchbox',
    )
    expect(screen.getByLabelText('Your own question')).toHaveValue('')
  })

  it('asks for the words before asking Claude', async () => {
    const { claude, create } = fakeClaude()
    const user = await editMine(claude)
    await user.click(button('Add it, with answers'))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Write your question first.',
    )
    expect(create).not.toHaveBeenCalled()
  })

  it('writes new bonus questions for a set', async () => {
    const { claude } = fakeClaude({ questions: questions('Quick', 7) })
    const user = await editMine(claude)
    expect(
      screen.getByText('Replaces the 5 bonus questions above.'),
    ).toBeInTheDocument()
    await user.click(button('New bonus questions'))
    expect(
      await screen.findByText(
        `Claude wrote ${BONUS_QUESTIONS} bonus questions.`,
      ),
    ).toBeInTheDocument()
    expect(saved()[0].bonusQuestions!.map((q) => q.text)).toEqual(
      questions('Quick', 5).map((q) => q.text),
    )
  })
})
