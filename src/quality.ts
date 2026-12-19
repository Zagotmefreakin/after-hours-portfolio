// Quality tiers. Picked from a cheap device guess, overridable with ?q=low|mid|high,
// and stepped down at runtime if the measured frame time stays over budget.
export type Tier = 'low' | 'mid' | 'high';
export interface Quality {
  tier: Tier;
  dpr: number;
  shadow: number;
  reflect: number;
  rain: number;
  steam: number;
  bloom: boolean;
}

const TIERS: Record<Tier, Omit<Quality, 'tier' | 'dpr'> & { dprMax: number }> = {
  low: { dprMax: 1, shadow: 512, reflect: 384, rain: 420, steam: 8, bloom: false },
  mid: { dprMax: 1.5, shadow: 1024, reflect: 384, rain: 950, steam: 14, bloom: true },
  high: { dprMax: 1.5, shadow: 2048, reflect: 512, rain: 1500, steam: 20, bloom: true },
};

export function pickTier(): Tier {
  const forced = new URLSearchParams(location.search).get('q');
  if (forced === 'low' || forced === 'mid' || forced === 'high') return forced;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const cores = navigator.hardwareConcurrency || 4;
  if (coarse && small) return cores >= 8 ? 'mid' : 'low';
  return cores >= 8 ? 'high' : 'mid';
}

export function quality(tier: Tier): Quality {
  const t = TIERS[tier];
  return { tier, dpr: Math.min(window.devicePixelRatio || 1, t.dprMax), shadow: t.shadow, reflect: t.reflect, rain: t.rain, steam: t.steam, bloom: t.bloom };
}

export function lower(t: Tier): Tier | null {
  return t === 'high' ? 'mid' : t === 'mid' ? 'low' : null;
}
