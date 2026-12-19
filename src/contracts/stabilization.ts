import type { Painter } from './establishing'

// The active renderer reads one immutable revision per visible frame.
// Repainting a revision must be deterministic. Advance revision even on return to idle.
export interface ScreenFrame { readonly revision: number; readonly paint: Painter }
export interface ScreenSource { current(): ScreenFrame }

export type RendererState = 'loading' | 'ready' | 'unavailable' | 'lost'
export const BPM = 132
