// The club's clock. Sound and light agree on where the kick lands.
// One authority: the page clock. `origin` is a page time (seconds, performance.now()/1000) on which
// a kick is *heard*. Lights read it every frame; audio derives its beat grid from it on every resume
// (see Sound.rebase), so muting, backgrounding or an interrupted AudioContext never shifts the lights.
// The tempo itself lives in the shared contract so renderer and audio cannot disagree.
import { BPM } from './contracts/stabilization'
export { BPM }
export const beat = { origin: 0 }
export function beatAt(nowSec: number) {
  const x = ((nowSec - beat.origin) * BPM) / 60
  const n = Math.floor(x)
  return { n, f: x - n }
}
