// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadLibrary } from '../../surveys/library'
import { packFileText } from '../../surveys/packFile'
import { generalPack } from '../../surveys/samples/generalPack'
import { LibraryPage } from './LibraryPage'

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const saved = () => loadLibrary(localStorage)
/** The list entry for a set, by its title. */
const entry = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('li') as HTMLElement

async function newSet() {
  const user = userEvent.setup()
  render(<LibraryPage />)
  await user.click(button('New question set'))
  return user
}

/** Fills the open question: its words and four answers worth 40, 30, 20, 5. */
async function fillQuestion(
  user: ReturnType<typeof userEvent.setup>,
  text: string,
) {
  await user.type(screen.getByLabelText('Question'), text)
  const answers = [
    ['Apple', '40'],
    ['Banana', '30'],
    ['Grape', '20'],
    ['Pear', '5'],
  ]
  for (const [i, [words, points]] of answers.entries()) {
    await user.type(screen.getByLabelText(`Answer ${i + 1}`), words)
    await user.type(screen.getByLabelText(`Answer ${i + 1} points`), points)
  }
}

describe('question set library', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('lists the sample sets, ready to play', () => {
    render(<LibraryPage />)
    expect(entry('General Fun')).toHaveTextContent(
      '8 questions, 5 bonus questions',
    )
    expect(entry('Holiday Party')).toBeInTheDocument()
    expect(screen.getByText('No sets of your own yet.')).toBeInTheDocument()
  })

  it('makes a new set, saved as you type', async () => {
    const user = await newSet()
    const title = screen.getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Fruit')
    expect(saved().map((p) => p.title)).toEqual(['Fruit'])
    expect(
      screen.getByText(
        'Add at least 2 complete questions to play it (it has 0).',
      ),
    ).toBeInTheDocument()
    await user.click(button('Done'))
    expect(entry('Fruit')).toHaveTextContent('0 questions')
  })

  it('adds questions with answers, points and other wordings', async () => {
    const user = await newSet()
    await user.click(button('Add question'))
    await fillQuestion(user, 'Name a fruit')
    await user.type(
      screen.getByLabelText('Answer 1 other wordings'),
      'apples, red apple',
    )
    expect(screen.getByText('95 of 100 people')).toBeInTheDocument()
    await user.click(button('Done with this question'))

    const [pack] = saved()
    expect(pack.questions[0].text).toBe('Name a fruit')
    expect(pack.questions[0].answers.map((a) => [a.text, a.points])).toEqual([
      ['Apple', 40],
      ['Banana', 30],
      ['Grape', 20],
      ['Pear', 5],
    ])
    expect(pack.questions[0].answers[0].aliases).toEqual([
      'apples',
      'red apple',
    ])
    expect(
      screen.getByRole('listitem', { name: 'Question 1' }),
    ).toHaveTextContent('Name a fruit4 answersReady')
  })

  it('says what a question still needs', async () => {
    const user = await newSet()
    await user.click(button('Add question'))
    await user.type(screen.getByLabelText('Question'), 'Name a color')
    expect(screen.getByText('Answer 1 needs words.')).toBeInTheDocument()
    await user.click(button('Done with this question'))
    expect(
      screen.getByRole('listitem', { name: 'Question 1' }),
    ).toHaveTextContent('Needs work')
  })

  it('adds answers up to 10, and removes them', async () => {
    const user = await newSet()
    await user.click(button('Add question'))
    for (let i = 0; i < 6; i++) await user.click(button('Add answer'))
    expect(screen.getByLabelText('Answer 10')).toBeInTheDocument()
    expect(button('Add answer')).toBeDisabled()
    await user.click(button('Remove answer 10'))
    expect(screen.queryByLabelText('Answer 10')).toBeNull()
  })

  it('removes a question', async () => {
    const user = await newSet()
    await user.click(button('Add question'))
    await user.type(screen.getByLabelText('Question'), 'Going')
    await user.click(button('Done with this question'))
    await user.click(button('Remove question 1'))
    expect(saved()[0].questions).toEqual([])
  })

  it('keeps bonus questions in their own list', async () => {
    const user = await newSet()
    await user.click(button('Add bonus question'))
    await fillQuestion(user, 'Name a quick snack')
    await user.click(button('Done with this question'))
    const [pack] = saved()
    expect(pack.questions).toEqual([])
    expect(pack.bonusQuestions![0].text).toBe('Name a quick snack')
    expect(
      screen.getByRole('listitem', { name: 'Bonus question 1' }),
    ).toBeInTheDocument()
  })

  it('copies a sample so it can be edited', async () => {
    const user = userEvent.setup()
    render(<LibraryPage />)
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
    const user = await newSet()
    await user.click(button('Done'))
    await user.click(
      within(entry('New question set')).getByRole('button', { name: 'Delete' }),
    )
    expect(saved()).toHaveLength(1)
    await user.click(button('Yes, delete "New question set"'))
    expect(saved()).toEqual([])
  })

  it('imports a set from a file', async () => {
    const user = userEvent.setup()
    render(<LibraryPage />)
    const file = new File([packFileText(generalPack)], 'fun.survey.json', {
      type: 'application/json',
    })
    await user.upload(screen.getByLabelText('Import a set from a file'), file)
    expect(
      await screen.findByText('Imported "General Fun".'),
    ).toBeInTheDocument()
    expect(saved()).toHaveLength(1)
    expect(saved()[0].id).not.toBe(generalPack.id)
  })

  it("explains a file that isn't a question set", async () => {
    const user = userEvent.setup()
    render(<LibraryPage />)
    const file = new File(['{"hello": 1}'], 'nope.json', {
      type: 'application/json',
    })
    await user.upload(screen.getByLabelText('Import a set from a file'), file)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "That file isn't a question set",
    )
    expect(saved()).toEqual([])
  })

  it("explains a file that can't be read at all", async () => {
    const user = userEvent.setup()
    render(<LibraryPage />)
    const file = new File(['x'], 'broken.json', { type: 'application/json' })
    file.text = () => Promise.reject(new Error('gone'))
    await user.upload(screen.getByLabelText('Import a set from a file'), file)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "That file couldn't be read.",
    )
  })

  it('exports a set as a file', async () => {
    const createObjectURL = vi.fn(() => 'blob:set')
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL: vi.fn() })
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe('general-fun.survey.json')
        expect(this.href).toBe('blob:set')
      })
    const user = userEvent.setup()
    render(<LibraryPage />)
    await user.click(
      within(entry('General Fun')).getByRole('button', { name: 'Export' }),
    )
    expect(click).toHaveBeenCalledOnce()
    const blob = (createObjectURL.mock.calls[0] as unknown[])[0] as Blob
    expect(JSON.parse(await blob.text()).pack.title).toBe('General Fun')
    click.mockRestore()
  })
})
