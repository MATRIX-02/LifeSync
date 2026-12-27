/** The page inside the app's web view. The app calls `window.app`; answers go back as messages. */
import { ExercisePlayer, type Heat } from './index'
import type { Framing, Sex } from './asset'

interface Show {
  id: string
  sex: Sex
  shares: number[]
  accent: string
  /** Regions of the common mistakes, by number. */
  mistakes: { id: string; region: string }[]
}

const send = (message: object) => (window as any).ReactNativeWebView?.postMessage(JSON.stringify(message))

const canvas = document.querySelector('canvas')!
let mistakes: Show['mistakes'] = []
let player: ExercisePlayer | null = null
try {
  player = new ExercisePlayer(canvas, {
    ask: (keys) => send({ need: keys }),
    onMuscle: (muscle) => send({ muscle }),
    onBody: (body) => send({ body }),
  })
} catch (e) {
  send({ error: String(e) })
}

const report = (work: Promise<boolean>) =>
  work.then((done) => done && send({ loaded: true })).catch((e) => send({ error: String(e) }))

;(window as any).app = {
  give: (key: string, data: string | null) => player?.library.give(key, data),
  show(o: Show) {
    if (!player) return
    mistakes = o.mistakes
    player.setColors(o.accent, null)
    player.play()
    void report(player.load(o.id, o.sex, o.shares))
  },
  body(o: { sex: Sex; heat: Heat; frame: Framing }) {
    if (player) void report(player.showBody(o.sex, o.heat, o.frame))
  },
  face: (back: boolean) => player?.face(back),
  select: (muscle: number) => player?.select(muscle),
  compare: (i: number | null, wrong: boolean) => player?.compare(i === null ? null : mistakes[i], wrong),
  speed(v: number) {
    if (player) player.speed = v
  },
  /** To a point of the movement, from 0 to 1. */
  seek(t: number) {
    player?.pause()
    player?.seek(t * (player.frames - 1))
  },
  play: () => player?.play(),
  pause: () => player?.pause(),
}
send({ ready: true })
