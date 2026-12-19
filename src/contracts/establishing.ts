// Canvas painters receive a clear transparent sRGB canvas in pixel coordinates.
// Origin top left. Keep content within bounds. No network, DOM, timers or animation.
export type Painter = (ctx: CanvasRenderingContext2D, width: number, height: number) => void
export const artwork = {
  wall: [2048, 1280], // 6.4 x 4 m, full UV, two-line name & layered paper
  number: [512, 640], // 1 x 1.25 m, weathered 03
  voidIdle: [512, 384], // full 4:3 CRT face, opaque idle wordmark
} as const
export type StreetArt = Record<keyof typeof artwork, Painter>
