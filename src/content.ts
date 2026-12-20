// Single source of truth for portfolio content.
// Every claim here was checked against the local repositories on 2026-12-18 (read-only).
// Status vocabulary is deliberately honest: RELEASED / RELEASE CANDIDATE / LIVE PROTOTYPE / IN BUILD / PLANNED.

export type NodeId = 'street' | 'wall' | 'crt' | 'door' | 'puddle' | 'alley';

export interface Entry {
  id: NodeId;
  route: string;
  time: string; // running-order time on the Quick Index
  place: string; // where it lives in the world
  title: string;
  status: string;
  lines: string[];
  links?: { label: string; href: string }[];
}

export const ENTRIES: Entry[] = [
  {
    id: 'wall',
    route: '/about',
    time: '02:43',
    place: 'The Wall',
    title: 'Manan Gulati',
    status: 'UNFINISHED — ON PURPOSE',
    lines: [
      'BCA graduate in India, working out what a creative technologist is by building things.',
      'Software that solves my own problems. Electronic music — industrial techno, acid, psytrance, ambient. Streetwear. Mountains.',
      'Learning to DJ and produce. Not a DJ yet. The booth in this world will say so.',
      'Somewhere between sound, software and human experience.',
    ],
    links: [
      { label: 'Email — manangulati40@gmail.com', href: 'mailto:manangulati40@gmail.com' },
      { label: 'GitHub — Zagotmefreakin', href: 'https://github.com/Zagotmefreakin' },
    ],
  },
  {
    id: 'crt',
    route: '/work/void',
    time: '02:51',
    place: 'The dumped CRT',
    title: 'VOID',
    status: 'RELEASED · v1.0.0 · ON MY OWN TV',
    lines: [
      'An ad-free Android TV launcher-style app in Kotlin. Pin apps to a dock, hide clutter, drive it all with the remote.',
      'Standard edition requests no permissions. Optional music edition adds a full-screen Spotify Now Playing view.',
      'Runs on a TCL 43S5K (Android TV 14). Recent work: Aura edge-glow paced to vsync (~15 fps hold), and stopping the hidden Home layer redrawing behind the app drawer — idle drawer frames 190 → 0 over 15 s on the emulator.',
      'Google TV stays the system Home. VOID never replaces it.',
    ],
    links: [{ label: 'Source — github.com/Zagotmefreakin/VOID', href: 'https://github.com/Zagotmefreakin/VOID' }],
  },
  {
    id: 'door',
    route: '/work/crypt',
    time: '03:07',
    place: 'Warehouse door',
    title: 'CRYPT',
    status: 'IN BUILD · NOT PUBLIC',
    lines: [
      'A research engine for underground music discovery: artists, aliases, labels and releases, with every relationship tied to evidence and provenance.',
      'TypeScript monorepo (pnpm + Turborepo), Next.js, PostgreSQL via Prisma. Aliases are modelled as artists linked to each other, and data origin is enforced in the database itself.',
      'Phase 2 (domain and persistence) closed 2026-12-17. The door stays shut until there is something worth letting you in for.',
    ],
  },
  {
    id: 'puddle',
    route: '/becoming',
    time: '03:33',
    place: 'The puddle',
    title: 'Who he is becoming',
    status: 'REFLECTION · NOT A PROMISE',
    lines: [
      'Look down. The street in the water is not quite this one.',
      'A long-term dream: a café or hostel somewhere in the mountains — music at night, people passing through.',
      'Also in the water: SymphonyGraph (a live music-taste universe, React + Vite, Spotify import) and VAEL (a live, explainable personal styling engine, Next.js). Both are live prototypes; each will get its own room. SymphonyGraph is already here: look for the stars in the puddle, and touch them.',
    ],
    links: [
      { label: 'SymphonyGraph — live prototype', href: 'https://music-taste-graph.vercel.app/' },
      { label: 'VAEL — live prototype', href: 'https://vael-eight.vercel.app/' },
    ],
  },
  {
    id: 'alley',
    route: '/basement',
    time: '04:04',
    place: 'The alley',
    title: 'Basement (closed)',
    status: 'UNDER CONSTRUCTION',
    lines: [
      'Unfinished projects, abandoned prototypes, strange interactions.',
      'AURA — a planned ESP32 lighting ecosystem — will be built down here. Planned, nothing built yet.',
      'There is a maintenance code. It is not hard to guess.',
    ],
  },
];

export const CONTACT = {
  github: 'https://github.com/Zagotmefreakin',
  email: 'manangulati40@gmail.com', // confirmed by Manan for public display, 2026-12-19
};

export function entryByRoute(path: string): Entry | undefined {
  return ENTRIES.find((e) => e.route === path);
}
export function entryById(id: NodeId): Entry | undefined {
  return ENTRIES.find((e) => e.id === id);
}
