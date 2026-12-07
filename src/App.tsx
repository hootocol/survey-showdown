import { Route, useHashRoute } from './app/useHashRoute'
import { BoardWindow } from './views/board/BoardWindow'
import { HostConsole } from './views/host/HostConsole'

export default function App() {
  return useHashRoute() === Route.BOARD ? <BoardWindow /> : <HostConsole />
}
