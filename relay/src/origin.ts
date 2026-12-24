/** A room's name: the host's random id for its game (PLAN D50). */
const ROOM_ID = /^[A-Za-z0-9_-]{16,64}$/
/** Where the game is played from, plus this Worker's own test page. */
const GAME_ORIGINS = ['https://hootocol.github.io']
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/

export const isRoomId = (id: string) => ROOM_ID.test(id)

/** Only the game's own pages may open a room: a browser always sends Origin. */
export function allowedOrigin(origin: string | null, self: string) {
  return (
    origin !== null &&
    (origin === self || GAME_ORIGINS.includes(origin) || LOCAL.test(origin))
  )
}
