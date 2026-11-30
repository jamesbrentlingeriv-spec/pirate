import { create } from 'zustand';
import type { EnemyFactionId, ShipTierId } from '../config/assets';
import { PORTS, SCATTERED_ISLANDS } from '../config/world';
import {
  BOUNTY_CONTRACTS,
  DEFAULT_BOUNTY,
  rollBountyContract,
  type BountyContract,
} from '../config/bounty';
import { useProgressionStore } from './useProgressionStore';

export type GameScreen = 'splash' | 'menu' | 'playing';
export type PlayMode = 'helm' | 'boarding' | 'port' | 'tavern' | 'island';
export type ActiveModal = 'none' | 'map' | 'shipwright' | 'quartermaster' | 'bounty';
export type BountyQuestStatus = 'available' | 'active' | 'ready' | 'completed';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type CameraViewMode = 'chase' | 'wide' | 'deck';
export type AmmoType = 'round' | 'chain';

export interface SpyglassTargetInfo {
  kind: 'ship' | 'island' | 'port';
  id: string;
  name: string;
  subtitle?: string;
  faction?: EnemyFactionId;
  tier?: 1 | 2 | 3 | 4;
  hullPct?: number;
  sailPct?: number;
  lootDoubloons?: number;
  lootScrap?: number;
  distance: number;
}

export interface DeckInteractPrompt {
  type:
    | 'wheel'
    | 'shipwright'
    | 'quartermaster'
    | 'loot'
    | 'capture'
    | 'enter_tavern'
    | 'exit_tavern'
    | 'return_ship'
    | 'bounty';
  label: string;
  targetId?: string;
}

export interface HudNotification {
  id: number;
  text: string;
  tone: 'phosphor' | 'amber' | 'crimson';
}

export interface EnemyShipSnapshot {
  id: string;
  name: string;
  faction: EnemyFactionId;
  tier: 1 | 2 | 3 | 4;
  x: number;
  z: number;
  heading: number;
  hull: number;
  maxHull: number;
  sailHp: number;
  crippled: boolean;
  sunk: boolean;
  aggro: boolean;
}

export interface BoardingLootNode {
  id: string;
  kind: 'chest' | 'crate';
  localPos: [number, number, number];
  looted: boolean;
  doubloons: number;
  scrap: number;
  cargo: number;
}

export interface BoardingEnemyNode {
  id: string;
  name: string;
  localPos: [number, number, number];
  hp: number;
  maxHp: number;
  dead: boolean;
}

export interface ActiveBoardingSession {
  enemyShipId: string;
  enemyFaction: EnemyFactionId;
  enemyTier: 1 | 2 | 3 | 4;
  enemyShipName: string;
  playerShipPos: [number, number, number];
  playerShipHeading: number;
  enemyShipPos: [number, number, number];
  enemyShipHeading: number;
  gangplankCenter: [number, number, number];
  gangplankLength: number;
  lootNodes: BoardingLootNode[];
  defenders: BoardingEnemyNode[];
  captured: boolean;
}

interface GameState {
  screen: GameScreen;
  playMode: PlayMode;
  activeModal: ActiveModal;
  graphicsQuality: GraphicsQuality;
  soundMuted: boolean;
  cameraView: CameraViewMode;

  // Player Ship Telemetry
  playerPos: [number, number, number];
  playerHeading: number;
  playerRudder: number;
  playerSpeed: number;
  sailState: 0 | 1 | 2;
  ammoType: AmmoType;
  playerHull: number;
  playerMaxHull: number;
  portReloadPct: number;
  starboardReloadPct: number;
  windAngle: number;
  windSpeed: number;

  // Character Telemetry (Deck / Port)
  charHp: number;
  charMaxHp: number;
  pistolReloadPct: number;

  // Context & Targets
  nearbyPortId: string | null;
  dockedPortId: string | null;
  nearbyIslandId: string | null;
  activeIslandId: string | null;
  islandReturnShipPos: [number, number, number];
  islandReturnHeading: number;
  islandSummary: { lootLeft: number; enemiesLeft: number };
  tavernReturnPos: [number, number, number];
  portSpawnPos: [number, number, number];
  boardableShipId: string | null;
  deckInteractPrompt: DeckInteractPrompt | null;
  spyglassTarget: SpyglassTargetInfo | null;
  spyglassBearing: number;
  enemySnapshots: EnemyShipSnapshot[];
  boardingSession: ActiveBoardingSession | null;
  notifications: HudNotification[];
  bountyStatus: BountyQuestStatus;
  activeBounty: BountyContract;

  // Actions
  setScreen: (screen: GameScreen) => void;
  setPlayMode: (mode: PlayMode) => void;
  setActiveModal: (modal: ActiveModal) => void;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  toggleSoundMuted: () => void;
  cycleCameraView: () => void;
  setCameraView: (view: CameraViewMode) => void;
  setAmmoType: (ammo: AmmoType) => void;
  toggleAmmoType: () => void;
  setSailState: (sail: 0 | 1 | 2) => void;
  stepSailState: (delta: -1 | 1) => void;

  setShipTelemetry: (patch: Partial<Pick<
    GameState,
    | 'playerPos'
    | 'playerHeading'
    | 'playerRudder'
    | 'playerSpeed'
    | 'playerHull'
    | 'playerMaxHull'
    | 'portReloadPct'
    | 'starboardReloadPct'
    | 'windAngle'
    | 'windSpeed'
  >>) => void;

  damagePlayerHull: (amount: number) => void;
  healPlayerHull: (amount: number) => void;
  resetPlayerShipForTier: (tier: ShipTierId, maxHull: number) => void;
  damageCharacter: (amount: number) => void;
  setCharTelemetry: (hp: number, maxHp: number, pistolReloadPct: number) => void;

  setNearbyPortId: (id: string | null) => void;
  setDockedPortId: (id: string | null) => void;
  setNearbyIslandId: (id: string | null) => void;
  setIslandSummary: (lootLeft: number, enemiesLeft: number) => void;
  setBoardableShipId: (id: string | null) => void;
  setDeckInteractPrompt: (prompt: DeckInteractPrompt | null) => void;
  setSpyglassTarget: (target: SpyglassTargetInfo | null, bearing?: number) => void;
  setEnemySnapshots: (list: EnemyShipSnapshot[]) => void;

  acceptBounty: () => void;
  declineBounty: () => void;
  markBountyTargetDestroyed: (enemyId: string) => void;
  claimBountyReward: () => void;
  resetBountyQuest: () => void;

  startBoarding: (session: ActiveBoardingSession) => void;
  markBoardingLooted: (lootId: string) => void;
  damageBoardingDefender: (defenderId: string, amount: number) => boolean;
  setBoardingCaptured: () => void;
  endBoarding: () => void;

  enterTavern: (portId: string) => void;
  exitTavern: () => void;
  enterIsland: (islandId: string) => void;
  exitIsland: () => void;
  setPortSpawnPos: (pos: [number, number, number]) => void;

  pushNotification: (text: string, tone?: 'phosphor' | 'amber' | 'crimson') => void;
}

function detectInitialQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return isMobile ? 'medium' : 'high';
}

let notifSeq = 1;

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'splash',
  playMode: 'helm',
  activeModal: 'none',
  graphicsQuality: detectInitialQuality(),
  soundMuted: false,
  cameraView: 'deck',

  playerPos: [0, 0, 105],
  playerHeading: Math.PI,
  playerRudder: 0,
  playerSpeed: 0,
  sailState: 0,
  ammoType: 'round',
  playerHull: 240,
  playerMaxHull: 240,
  portReloadPct: 1,
  starboardReloadPct: 1,
  windAngle: 0.65,
  windSpeed: 12,

  charHp: 100,
  charMaxHp: 100,
  pistolReloadPct: 1,

  nearbyPortId: null,
  dockedPortId: null,
  nearbyIslandId: null,
  activeIslandId: null,
  islandReturnShipPos: [0, 0, 105],
  islandReturnHeading: Math.PI,
  islandSummary: { lootLeft: 0, enemiesLeft: 0 },
  tavernReturnPos: [7.7, 2.7, 29.4],
  portSpawnPos: [0, 2.35, 52],
  boardableShipId: null,
  deckInteractPrompt: null,
  spyglassTarget: null,
  spyglassBearing: 180,
  enemySnapshots: [],
  boardingSession: null,
  notifications: [],
  bountyStatus: 'available',
  activeBounty: DEFAULT_BOUNTY,

  setScreen: (screen) => set({ screen }),
  setPlayMode: (playMode) => set({ playMode }),
  setActiveModal: (activeModal) => set({ activeModal }),
  setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),
  toggleSoundMuted: () => set((s) => ({ soundMuted: !s.soundMuted })),
  cycleCameraView: () =>
    set((s) => ({
      cameraView:
        s.cameraView === 'deck' ? 'chase' : s.cameraView === 'chase' ? 'wide' : 'deck',
    })),
  setCameraView: (cameraView) => set({ cameraView }),
  setAmmoType: (ammoType) => set({ ammoType }),
  toggleAmmoType: () =>
    set((s) => ({ ammoType: s.ammoType === 'round' ? 'chain' : 'round' })),
  setSailState: (sailState) => set({ sailState }),
  stepSailState: (delta) =>
    set((s) => ({
      sailState: Math.max(0, Math.min(2, s.sailState + delta)) as 0 | 1 | 2,
    })),

  setShipTelemetry: (patch) => set(patch),

  damagePlayerHull: (amount) =>
    set((s) => ({
      playerHull: Math.max(0, s.playerHull - amount),
    })),

  healPlayerHull: (amount) =>
    set((s) => ({
      playerHull: Math.min(s.playerMaxHull, s.playerHull + amount),
    })),

  resetPlayerShipForTier: (_tier, maxHull) =>
    set({
      playerMaxHull: maxHull,
      playerHull: maxHull,
    }),

  damageCharacter: (amount) =>
    set((s) => ({
      charHp: Math.max(0, s.charHp - amount),
    })),

  setCharTelemetry: (charHp, charMaxHp, pistolReloadPct) =>
    set({ charHp, charMaxHp, pistolReloadPct }),

  setNearbyPortId: (nearbyPortId) => set({ nearbyPortId }),
  setDockedPortId: (dockedPortId) => set({ dockedPortId }),
  setNearbyIslandId: (nearbyIslandId) => set({ nearbyIslandId }),
  setIslandSummary: (lootLeft, enemiesLeft) => set({ islandSummary: { lootLeft, enemiesLeft } }),
  setBoardableShipId: (boardableShipId) => set({ boardableShipId }),
  setDeckInteractPrompt: (deckInteractPrompt) => set({ deckInteractPrompt }),
  setSpyglassTarget: (spyglassTarget, bearing) =>
    set((s) => ({
      spyglassTarget,
      spyglassBearing: bearing !== undefined ? bearing : s.spyglassBearing,
    })),
  setEnemySnapshots: (enemySnapshots) => set({ enemySnapshots }),

  acceptBounty: () => {
    if (get().bountyStatus !== 'available') return;
    const contract = rollBountyContract();
    set({ bountyStatus: 'active', activeModal: 'map', activeBounty: contract });
    get().pushNotification(
      `Bounty accepted: sink ${contract.name}. Its position is marked on your sea chart.`,
      'amber'
    );
  },

  declineBounty: () => set({ activeModal: 'none' }),

  markBountyTargetDestroyed: (enemyId) => {
    if (enemyId !== get().activeBounty.id || get().bountyStatus !== 'active') return;
    set({ bountyStatus: 'ready' });
    get().pushNotification(
      `Bounty target defeated! Return to Bounty outside Port Haven Tavern.`,
      'amber'
    );
  },

  claimBountyReward: () => {
    if (get().bountyStatus !== 'ready') return;
    const { activeBounty } = get();
    set({ bountyStatus: 'available', activeBounty: rollBountyContract() });
    useProgressionStore
      .getState()
      .addLoot(activeBounty.reward.doubloons, activeBounty.reward.scrap, 0);
    get().pushNotification(
      `Bounty paid: +${activeBounty.reward.doubloons}g & +${activeBounty.reward.scrap} Scrap!`,
      'amber'
    );
  },

  resetBountyQuest: () => set({ bountyStatus: 'available', activeBounty: DEFAULT_BOUNTY, activeModal: 'none' }),

  startBoarding: (boardingSession) =>
    set({
      boardingSession,
      playMode: 'boarding',
      sailState: 0,
      playerSpeed: 0,
    }),

  markBoardingLooted: (lootId) =>
    set((s) => {
      if (!s.boardingSession) return s;
      return {
        boardingSession: {
          ...s.boardingSession,
          lootNodes: s.boardingSession.lootNodes.map((n) =>
            n.id === lootId ? { ...n, looted: true } : n
          ),
        },
      };
    }),

  damageBoardingDefender: (defenderId, amount) => {
    let killedNow = false;
    set((s) => {
      if (!s.boardingSession) return s;
      const defenders = s.boardingSession.defenders.map((d) => {
        if (d.id !== defenderId || d.dead) return d;
        const nextHp = Math.max(0, d.hp - amount);
        if (nextHp <= 0) killedNow = true;
        return { ...d, hp: nextHp, dead: nextHp <= 0 };
      });
      const allDead = defenders.every((d) => d.dead);
      return {
        boardingSession: {
          ...s.boardingSession,
          defenders,
          captured: allDead ? true : s.boardingSession.captured,
        },
      };
    });
    return killedNow;
  },

  setBoardingCaptured: () =>
    set((s) =>
      s.boardingSession
        ? { boardingSession: { ...s.boardingSession, captured: true } }
        : s
    ),

  endBoarding: () =>
    set({
      boardingSession: null,
      playMode: 'helm',
      deckInteractPrompt: null,
    }),

  enterTavern: (portId) => {
    const port = PORTS.find((p) => p.id === portId) ?? PORTS[0];
    set({
      dockedPortId: port.id,
      tavernReturnPos: [
        port.tavernDoorPos[0],
        port.tavernDoorPos[1] + 0.5,
        port.tavernDoorPos[2] + 2.8,
      ],
      playMode: 'tavern',
      sailState: 0,
      playerSpeed: 0,
      deckInteractPrompt: null,
    });
    get().pushNotification(
      `Entered ${port.name} Tavern — Talk to the Keeper or click Exit Door`,
      'amber'
    );
  },

  exitTavern: () => {
    const ret = get().tavernReturnPos;
    set({
      playMode: 'port',
      playerPos: ret,
      portSpawnPos: ret,
      deckInteractPrompt: null,
    });
    get().pushNotification('Stepped outside into harbor plaza.', 'phosphor');
  },

  setPortSpawnPos: (portSpawnPos) => set({ portSpawnPos }),

  enterIsland: (islandId) => {
    const isl = SCATTERED_ISLANDS.find((i) => i.id === islandId);
    if (!isl) return;
    useProgressionStore.getState().discoverIsland(isl.id);
    const curPos = get().playerPos;
    const dx = curPos[0] - isl.position[0];
    const dz = curPos[2] - isl.position[1];
    const dist = Math.hypot(dx, dz);
    const ux = dist > 1 ? dx / dist : 0;
    const uz = dist > 1 ? dz / dist : 1;
    const safeDist = isl.radius + 16;
    set({
      activeIslandId: isl.id,
      islandReturnShipPos: [isl.position[0] + ux * safeDist, 0, isl.position[1] + uz * safeDist],
      islandReturnHeading: Math.atan2(ux, uz),
      playMode: 'island',
      sailState: 0,
      playerSpeed: 0,
      deckInteractPrompt: null,
      islandSummary: { lootLeft: isl.lootCount, enemiesLeft: isl.enemyFaction ? 3 : 0 },
    });
    get().pushNotification(
      `Landed ashore at ${isl.name}! Explore on foot or press [F] to return to ship.`,
      'phosphor'
    );
  },

  exitIsland: () => {
    const retPos = get().islandReturnShipPos;
    const retHeading = get().islandReturnHeading;
    set({
      playMode: 'helm',
      activeIslandId: null,
      playerPos: retPos,
      playerHeading: retHeading,
      playerSpeed: 0,
      deckInteractPrompt: null,
    });
    get().pushNotification('Rowed back aboard your ship!', 'phosphor');
  },

  pushNotification: (text, tone = 'phosphor') => {
    const id = notifSeq++;
    set((s) => ({
      notifications: [...s.notifications.slice(-3), { id, text, tone }],
    }));
    setTimeout(() => {
      set((s) => ({
        notifications: s.notifications.filter((n) => n.id !== id),
      }));
    }, 3600);
  },
}));
