import { lazy, Suspense } from 'react'
import { Route, useHashRoute } from './app/useHashRoute'
import { BoardWindow } from './views/board/BoardWindow'
import { HostConsole } from './views/host/HostConsole'

// Loaded when opened: they bring the Claude SDK, which the board and console don't need.
const LibraryPage = lazy(() =>
  import('./views/library/LibraryPage').then((m) => ({
    default: m.LibraryPage,
  })),
)
const BuzzerPage = lazy(() =>
  import('./views/buzzer/BuzzerPage').then((m) => ({
    default: m.BuzzerPage,
  })),
)
const SettingsPage = lazy(() =>
  import('./views/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  })),
)

export default function App() {
  switch (useHashRoute()) {
    case Route.BOARD:
      return <BoardWindow />
    case Route.LIBRARY:
      return (
        <Suspense>
          <LibraryPage />
        </Suspense>
      )
    case Route.BUZZ:
      return (
        <Suspense>
          <BuzzerPage />
        </Suspense>
      )
    case Route.SETTINGS:
      return (
        <Suspense>
          <SettingsPage />
        </Suspense>
      )
    default:
      return <HostConsole />
  }
}
