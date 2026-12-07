import { Route, useHashRoute } from './app/useHashRoute'
import { BoardWindow } from './views/board/BoardWindow'
import { HostConsole } from './views/host/HostConsole'
import { LibraryPage } from './views/library/LibraryPage'

export default function App() {
  switch (useHashRoute()) {
    case Route.BOARD:
      return <BoardWindow />
    case Route.LIBRARY:
      return <LibraryPage />
    default:
      return <HostConsole />
  }
}
