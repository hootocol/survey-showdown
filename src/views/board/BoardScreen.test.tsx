// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { toBoardView } from '../../engine/boardView'
import {
  buzz,
  faceoffWon,
  questionWithAnswers,
  play,
  reveal,
  run,
  startGame,
  startRound,
  strike,
  showQuestion,
} from '../../engine/testFixtures'
import { DEFAULT_CONFIG, Team } from '../../engine/types'
import { Theme } from '../../settings/theme'
import { GAME_TITLE } from '../../app/brand'
import { BuzzerWords } from '../../buzzers/buzzerWords'
import { BoardScreen, BUZZER_INVITE } from './BoardScreen'

const { PHONE_READY } = BuzzerWords

const config = {
  ...DEFAULT_CONFIG,
  teamNames: { A: 'Smiths', B: 'Joneses' },
}

describe('board screen', () => {
  it('shows the title and waits for the host before a game is shared', () => {
    render(<BoardScreen snapshot={null} />)
    expect(screen.getByText('Survey Showdown')).toBeInTheDocument()
    expect(screen.getByText(/waiting for the host/i)).toBeInTheDocument()
  })

  it('shows hidden answers as numbers only and revealed answers in full', () => {
    const view = toBoardView(
      run([
        startGame(config),
        startRound(),
        showQuestion,
        reveal('q1-blanket'),
      ]),
    )
    render(<BoardScreen snapshot={{ view, theme: Theme.CLASSIC }} />)
    const tile = screen.getByLabelText('Answer 2: Blanket, 25 points')
    expect(tile).toHaveTextContent('Blanket')
    expect(tile).toHaveTextContent('25')
    expect(screen.queryByText('Sandwiches')).toBeNull()
    expect(screen.getByLabelText('Answer 1 hidden')).toBeInTheDocument()
  })

  it('shows family names, scores, the bank and strikes', () => {
    const view = toBoardView(
      run([
        startGame(config),
        startRound(),
        showQuestion,
        reveal('q1-sandwiches'),
        faceoffWon(Team.A),
        play,
        strike(),
        strike(),
      ]),
    )
    render(<BoardScreen snapshot={{ view, theme: Theme.HOLIDAY }} />)
    expect(screen.getByText('Smiths')).toBeInTheDocument()
    expect(screen.getByText('Joneses')).toBeInTheDocument()
    expect(screen.getByLabelText('Round bank')).toHaveTextContent('40')
    expect(screen.getByLabelText('2 strikes')).toBeInTheDocument()
  })

  // Each dressed stage's own marks: its decor layer, the piece on the title's
  // garland, and an icon that only its side panels carry.
  const DRESSINGS = {
    [Theme.CLASSIC]: null,
    [Theme.HOLIDAY]: {
      decor: '.holiday',
      topper: '.topper-bow',
      icon: '.neon--green',
    },
    [Theme.THANKSGIVING]: {
      decor: '.harvest',
      topper: '.topper-pumpkin',
      icon: '.neon--amber',
    },
    [Theme.NEW_YEAR]: {
      decor: '.new-year',
      topper: '.topper-clock',
      icon: '.neon--violet',
    },
    [Theme.INDEPENDENCE_DAY]: {
      decor: '.fourth',
      topper: '.topper-fan',
      icon: '.neon--red',
    },
    [Theme.BEACH]: {
      decor: '.beach',
      topper: '.topper-ball',
      icon: '.neon--aqua',
    },
  }

  it.each(Object.values(Theme))(
    'dresses the %s stage in its own decorations (D40, D45)',
    (theme) => {
      const { container } = render(
        <BoardScreen
          snapshot={{ view: toBoardView(run([startGame(config)])), theme }}
        />,
      )
      const has = (selector: string) =>
        container.querySelector(selector) !== null
      expect(has(`.stage--${theme}`)).toBe(true)
      // Classic leaves the title bare and the side panels plain.
      expect(has('.marquee__topper')).toBe(DRESSINGS[theme] !== null)
      expect(has('.panel-icons')).toBe(DRESSINGS[theme] !== null)
      for (const [other, dressing] of Object.entries(DRESSINGS)) {
        if (!dressing) continue
        const mine = other === theme
        expect(has(dressing.decor)).toBe(mine)
        expect(has(`.marquee__topper ${dressing.topper}`)).toBe(mine)
        for (const side of ['left', 'right']) {
          expect(has(`.stage__side--${side} ${dressing.icon}`)).toBe(mine)
        }
      }
      expect(
        screen.getByRole('heading', { name: GAME_TITLE }),
      ).toBeInTheDocument()
    },
  )

  it('sends the bank to the family that won it (D42)', () => {
    const doubled = { ...config, multipliers: [2] }
    const won = [
      startGame(doubled),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
      strike(),
      strike(),
      strike(),
      strike(),
    ]
    render(
      <BoardScreen
        snapshot={{ view: toBoardView(run(won)), theme: Theme.CLASSIC }}
      />,
    )
    expect(screen.getByLabelText('Smiths win 80 points')).toHaveTextContent(
      '40 × 2 = 80',
    )
  })

  it('sends a stolen bank to the family that stole it', () => {
    const stolen = [
      startGame(config),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
      strike(),
      strike(),
      strike(),
      reveal('q1-blanket'),
    ]
    render(
      <BoardScreen
        snapshot={{ view: toBoardView(run(stolen)), theme: Theme.CLASSIC }}
      />,
    )
    expect(screen.getByLabelText('Joneses win 65 points')).toHaveTextContent(
      '+65',
    )
  })

  it.each(Object.values(Theme))(
    'puts the title above the board in play only on the undressed %s stage',
    (theme) => {
      const { container } = render(
        <BoardScreen
          snapshot={{
            view: toBoardView(
              run([startGame(config), startRound(), showQuestion]),
            ),
            theme,
          }}
        />,
      )
      expect(container.querySelector('.stage__wordmark') !== null).toBe(
        theme === Theme.CLASSIC,
      )
    },
  )

  it("names who's up under each family, when they gave names (D34)", () => {
    const named = {
      ...config,
      teamMembers: { A: ['Ann', 'Al'], B: ['Bo', 'Bea'] },
    }
    const view = toBoardView(
      run([startGame(named), startRound(), showQuestion]),
    )
    render(<BoardScreen snapshot={{ view, theme: Theme.CLASSIC }} />)
    expect(screen.getByLabelText('Smiths: up now')).toHaveTextContent('Ann')
    expect(screen.getByLabelText('Joneses: up now')).toHaveTextContent('Bo')
  })

  it('shows the face-off winner deciding to play or pass', () => {
    const deciding = run([
      startGame(config),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.B),
    ])
    render(
      <BoardScreen
        snapshot={{ view: toBoardView(deciding), theme: Theme.CLASSIC }}
      />,
    )
    const panel = (name: string) =>
      screen.getByText(name).closest('.family') as HTMLElement
    expect(panel('Joneses')).toHaveTextContent('Play or pass?')
    expect(panel('Smiths')).toHaveClass('family--waiting')
  })

  describe('phone buzzers (D50)', () => {
    const buzzers = {
      joinUrl: 'https://example.test/#/buzz/abcdefghijklmnopqrstuv',
      phones: { A: 1, B: 0 },
      buzzed: null,
    }
    const started = toBoardView(run([startGame(config)]))

    it('shows the code to scan before the first round, and whose phone is in', () => {
      render(
        <BoardScreen
          snapshot={{ view: started, theme: Theme.CLASSIC, buzzers }}
        />,
      )
      expect(
        screen.getByRole('img', { name: 'Code for the phone buzzers' }),
      ).toBeInTheDocument()
      expect(screen.getByText(BUZZER_INVITE)).toBeInTheDocument()
      const panel = (name: string) =>
        screen.getByText(name).closest('.family') as HTMLElement
      expect(panel('Smiths')).toHaveTextContent(PHONE_READY)
      expect(panel('Joneses')).not.toHaveTextContent(PHONE_READY)
    })

    it('takes the code away once the round starts, and without the relay', () => {
      const inRound = toBoardView(
        run([startGame(config), startRound(), showQuestion]),
      )
      const first = render(
        <BoardScreen
          snapshot={{ view: inRound, theme: Theme.CLASSIC, buzzers }}
        />,
      )
      expect(screen.queryByRole('img', { name: /phone buzzers/ })).toBeNull()
      expect(screen.queryByText(PHONE_READY)).toBeNull()
      first.unmount()
      render(
        <BoardScreen
          snapshot={{
            view: started,
            theme: Theme.CLASSIC,
            buzzers: { ...buzzers, joinUrl: null },
          }}
        />,
      )
      expect(screen.queryByRole('img', { name: /phone buzzers/ })).toBeNull()
      expect(screen.queryByText(BUZZER_INVITE)).toBeNull()
    })

    it('flashes the family whose phone pressed first', () => {
      const view = toBoardView(
        run([startGame(config), startRound(), showQuestion, buzz(Team.B)]),
      )
      render(
        <BoardScreen
          snapshot={{ view, theme: Theme.CLASSIC }}
          buzzFlash={{ team: Team.B, id: 1 }}
        />,
      )
      const panel = (name: string) =>
        screen.getByText(name).closest('.family') as HTMLElement
      expect(panel('Joneses')).toHaveClass('family--buzzed')
      expect(panel('Smiths')).not.toHaveClass('family--buzzed')
    })
  })

  it('shows the question as the face-off starts', () => {
    const view = toBoardView(
      run([startGame(config), startRound(), showQuestion]),
    )
    render(<BoardScreen snapshot={{ view, theme: Theme.CLASSIC }} />)
    expect(
      screen.getByText('Name something people bring to a picnic'),
    ).toBeInTheDocument()
  })

  it('lights up the face-off player answering, then the other one (D35)', () => {
    const panel = (name: string) =>
      screen.getByText(name).closest('.family') as HTMLElement
    const buzzed = [startGame(config), startRound(), showQuestion, buzz(Team.B)]
    const first = render(
      <BoardScreen
        snapshot={{ view: toBoardView(run(buzzed)), theme: Theme.CLASSIC }}
      />,
    )
    expect(panel('Joneses')).toHaveTextContent('Answering')
    expect(panel('Joneses')).toHaveClass('family--answering')
    expect(panel('Smiths')).toHaveClass('family--waiting')
    first.unmount()
    const missed = run([...buzzed, strike()])
    render(
      <BoardScreen
        snapshot={{ view: toBoardView(missed), theme: Theme.CLASSIC }}
      />,
    )
    expect(panel('Smiths')).toHaveClass('family--answering')
    expect(panel('Joneses')).toHaveClass('family--waiting')
  })

  it('shows who is answering: the playing family, then the family stealing', () => {
    const playing = [
      startGame(config),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
    ]
    const panel = (name: string) =>
      screen.getByText(name).closest('.family') as HTMLElement
    const during = render(
      <BoardScreen
        snapshot={{ view: toBoardView(run(playing)), theme: Theme.CLASSIC }}
      />,
    )
    expect(panel('Smiths')).toHaveTextContent('Playing')
    expect(panel('Smiths')).toHaveClass('family--playing')
    expect(panel('Joneses')).toHaveClass('family--waiting')
    during.unmount()

    const stealing = run([...playing, strike(), strike(), strike()])
    render(
      <BoardScreen
        snapshot={{ view: toBoardView(stealing), theme: Theme.CLASSIC }}
      />,
    )
    expect(panel('Joneses')).toHaveTextContent('Steal!')
    expect(panel('Joneses')).toHaveClass('family--stealing')
    expect(panel('Smiths')).toHaveClass('family--waiting')
    expect(panel('Smiths')).not.toHaveTextContent('Playing')
  })

  it('stops highlighting the playing family once the round is won', () => {
    const playing = [
      startGame(config),
      startRound(),
      showQuestion,
      reveal('q1-sandwiches'),
      faceoffWon(Team.A),
      play,
    ]
    const familyPanel = () =>
      screen.getByText('Smiths').closest('.family') as HTMLElement
    const during = render(
      <BoardScreen
        snapshot={{ view: toBoardView(run(playing)), theme: Theme.CLASSIC }}
      />,
    )
    expect(familyPanel()).toHaveClass('family--playing')
    during.unmount()

    const awarded = run([...playing, strike(), strike(), strike(), strike()])
    render(
      <BoardScreen
        snapshot={{ view: toBoardView(awarded), theme: Theme.CLASSIC }}
      />,
    )
    expect(familyPanel()).not.toHaveClass('family--playing')
  })

  it('sizes the board to the answers: 8 slots for 4–8 answers, 10 for 9 or 10', () => {
    const boardWith = (count: number) => {
      const view = toBoardView(
        run([
          startGame(config),
          startRound(questionWithAnswers(count)),
          showQuestion,
        ]),
      )
      const { container, unmount } = render(
        <BoardScreen snapshot={{ view, theme: Theme.CLASSIC }} />,
      )
      const slots = container.querySelectorAll('.tile').length
      const rows = (container.querySelector('.board__tiles') as HTMLElement)
        .style.gridTemplateRows
      const answers = screen.getAllByLabelText(/^Answer \d+ hidden$/).length
      unmount()
      return { slots, answers, rows }
    }
    expect(boardWith(4)).toEqual({
      slots: 8,
      answers: 4,
      rows: 'repeat(4, 1fr)',
    })
    expect(boardWith(6)).toEqual({
      slots: 8,
      answers: 6,
      rows: 'repeat(4, 1fr)',
    })
    expect(boardWith(10)).toEqual({
      slots: 10,
      answers: 10,
      rows: 'repeat(5, 1fr)',
    })
  })

  it('shows a sudden-death board as a single column of 4 slots', () => {
    // One regular round, then round 2 is sudden death: only the top answer shows.
    const sd = toBoardView(
      run([
        startGame({ ...config, multipliers: [1] }),
        startRound(),
        showQuestion,
        reveal('q1-sandwiches'),
        faceoffWon(Team.A),
        play,
        strike(),
        strike(),
        strike(),
        strike(),
        startRound(questionWithAnswers(6)),
        showQuestion,
      ]),
    )
    expect(sd.isSuddenDeath).toBe(true)
    const { container } = render(
      <BoardScreen snapshot={{ view: sd, theme: Theme.CLASSIC }} />,
    )
    expect(container.querySelectorAll('.tile')).toHaveLength(4)
  })

  it('names the doubled round', () => {
    const doubled = { ...config, multipliers: [2] }
    const view = toBoardView(
      run([startGame(doubled), startRound(), showQuestion]),
    )
    render(<BoardScreen snapshot={{ view, theme: Theme.CLASSIC }} />)
    expect(screen.getByText('Double points')).toBeInTheDocument()
  })
})
