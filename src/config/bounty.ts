export const BOUNTY_PORT_ID = 'port_haven';

export const BOUNTY_NPC_POSITION: [number, number, number] = [12.8, 2.2, 28.4];

export type BountyDifficulty = 'easy' | 'medium' | 'hard' | 'legendary';

export interface BountyContract {
  id: string;
  name: string;
  faction: 'english' | 'spanish';
  tier: 1 | 2 | 3 | 4;
  position: [number, number];
  heading: number;
  lootMultiplier: number;
  sinkLoot: { doubloons: number; scrap: number; cargo: number };
  reward: { doubloons: number; scrap: number };
  difficulty: BountyDifficulty;
  flavourLine: string;
}

export const BOUNTY_CONTRACTS: BountyContract[] = [
  {
    id: 'bounty-hms-redoubt',
    name: 'HMS Redoubt',
    faction: 'english',
    tier: 3,
    position: [80, 250],
    heading: Math.PI * 0.7,
    lootMultiplier: 3,
    sinkLoot: { doubloons: 600, scrap: 75, cargo: 9 },
    reward: { doubloons: 300, scrap: 45 },
    difficulty: 'medium',
    flavourLine: 'The English galleon HMS Redoubt has been hunting pirate crews and causing trouble in our waters.',
  },
  {
    id: 'bounty-san-mateo',
    name: 'San Mateo',
    faction: 'spanish',
    tier: 1,
    position: [-200, 180],
    heading: Math.PI * 0.2,
    lootMultiplier: 1.5,
    sinkLoot: { doubloons: 180, scrap: 30, cargo: 4 },
    reward: { doubloons: 120, scrap: 18 },
    difficulty: 'easy',
    flavourLine: 'A Spanish sloop, the San Mateo, has been raiding our supply lines near Port Haven.',
  },
  {
    id: 'bounty-el-dorado',
    name: 'El Dorado',
    faction: 'spanish',
    tier: 4,
    position: [520, -690],
    heading: Math.PI * 1.1,
    lootMultiplier: 5,
    sinkLoot: { doubloons: 1400, scrap: 160, cargo: 14 },
    reward: { doubloons: 700, scrap: 95 },
    difficulty: 'legendary',
    flavourLine: 'The Spanish man-o-war El Dorado is terrorizing the southern lanes. Sink her if you dare.',
  },
  {
    id: 'bounty-hms-vanguard',
    name: 'HMS Vanguard',
    faction: 'english',
    tier: 2,
    position: [420, -280],
    heading: Math.PI * 0.4,
    lootMultiplier: 2,
    sinkLoot: { doubloons: 320, scrap: 45, cargo: 6 },
    reward: { doubloons: 200, scrap: 28 },
    difficulty: 'easy',
    flavourLine: 'HMS Vanguard, an English brigantine, has been ambushing lone traders off the east coast.',
  },
  {
    id: 'bounty-la-fortaleza',
    name: 'La Fortaleza',
    faction: 'spanish',
    tier: 3,
    position: [-690, -520],
    heading: Math.PI * 1.6,
    lootMultiplier: 3.5,
    sinkLoot: { doubloons: 850, scrap: 100, cargo: 11 },
    reward: { doubloons: 420, scrap: 60 },
    difficulty: 'hard',
    flavourLine: 'The Spanish galleon La Fortaleza plunders everything west of the archipelago.',
  },
];

export function rollBountyContract(): BountyContract {
  const pool = BOUNTY_CONTRACTS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const DEFAULT_BOUNTY = BOUNTY_CONTRACTS[0];
