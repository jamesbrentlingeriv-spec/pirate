export type SoundSlotId =
  | 'ocean_waves'
  | 'water_splash'
  | 'ship_wake'
  | 'ship_creak'
  | 'sail_change'
  | 'anchor_drop'
  | 'cannon_fire'
  | 'wood_hit'
  | 'cutlass_slash'
  | 'cutlass_hit'
  | 'pistol_shot'
  | 'death_1'
  | 'death_2'
  | 'death_3'
  | 'hurt_grunt'
  | 'loot_chime';

export interface SoundSlotConfig {
  id: SoundSlotId;
  candidates: string[];
  loop?: boolean;
  defaultVolume: number;
}

export const SOUND_SLOTS: Record<SoundSlotId, SoundSlotConfig> = {
  ocean_waves: {
    id: 'ocean_waves',
    candidates: [
      '/sounds/ocean/ocean_waves.mp3',
      '/sounds/ocean/ocean_waves.ogg',
      '/sounds/ocean/ocean_waves.wav',
    ],
    loop: true,
    defaultVolume: 0.28,
  },
  water_splash: {
    id: 'water_splash',
    candidates: [
      '/sounds/ocean/water_splash.mp3',
      '/sounds/ocean/water_splash.ogg',
      '/sounds/ocean/water_splash.wav',
    ],
    defaultVolume: 0.45,
  },
  ship_wake: {
    id: 'ship_wake',
    candidates: [
      '/sounds/ship/ship_wake.mp3',
      '/sounds/ship/ship_wake.ogg',
      '/sounds/ship/ship_wake.wav',
    ],
    loop: true,
    defaultVolume: 0.22,
  },
  ship_creak: {
    id: 'ship_creak',
    candidates: [
      '/sounds/ship/ship_creak.mp3',
      '/sounds/ship/ship_creak.ogg',
      '/sounds/ship/ship_creak.wav',
    ],
    defaultVolume: 0.34,
  },
  sail_change: {
    id: 'sail_change',
    candidates: [
      '/sounds/ship/sail_billow.mp3',
      '/sounds/ship/sail_billow.ogg',
      '/sounds/ship/sail_billow.wav',
    ],
    defaultVolume: 0.4,
  },
  anchor_drop: {
    id: 'anchor_drop',
    candidates: [
      '/sounds/ship/anchor_splash.mp3',
      '/sounds/ship/anchor_splash.ogg',
      '/sounds/ship/anchor_splash.wav',
    ],
    defaultVolume: 0.45,
  },
  cannon_fire: {
    id: 'cannon_fire',
    candidates: [
      '/sounds/combat/cannon_fire.mp3',
      '/sounds/combat/cannon_fire.ogg',
      '/sounds/combat/cannon_fire.wav',
    ],
    defaultVolume: 0.72,
  },
  wood_hit: {
    id: 'wood_hit',
    candidates: [
      '/sounds/combat/wood_splinter.mp3',
      '/sounds/combat/wood_splinter.ogg',
      '/sounds/combat/wood_splinter.wav',
    ],
    defaultVolume: 0.62,
  },
  cutlass_slash: {
    id: 'cutlass_slash',
    candidates: [
      '/sounds/combat/cutlass_slash.mp3',
      '/sounds/combat/cutlass_slash.ogg',
      '/sounds/combat/cutlass_slash.wav',
    ],
    defaultVolume: 0.42,
  },
  cutlass_hit: {
    id: 'cutlass_hit',
    candidates: [
      '/sounds/combat/cutlass_hit.mp3',
      '/sounds/combat/cutlass_hit.ogg',
      '/sounds/combat/cutlass_hit.wav',
    ],
    defaultVolume: 0.52,
  },
  pistol_shot: {
    id: 'pistol_shot',
    candidates: [
      '/sounds/combat/pistol_shot.mp3',
      '/sounds/combat/pistol_shot.ogg',
      '/sounds/combat/pistol_shot.wav',
    ],
    defaultVolume: 0.65,
  },
  death_1: {
    id: 'death_1',
    candidates: [
      '/sounds/voices/death_1.mp3',
      '/sounds/voices/death_1.ogg',
      '/sounds/voices/death_1.wav',
    ],
    defaultVolume: 0.65,
  },
  death_2: {
    id: 'death_2',
    candidates: [
      '/sounds/voices/death_2.mp3',
      '/sounds/voices/death_2.ogg',
      '/sounds/voices/death_2.wav',
    ],
    defaultVolume: 0.65,
  },
  death_3: {
    id: 'death_3',
    candidates: [
      '/sounds/voices/death_3.mp3',
      '/sounds/voices/death_3.ogg',
      '/sounds/voices/death_3.wav',
    ],
    defaultVolume: 0.65,
  },
  hurt_grunt: {
    id: 'hurt_grunt',
    candidates: [
      '/sounds/voices/hurt_grunt.mp3',
      '/sounds/voices/hurt_grunt.ogg',
      '/sounds/voices/hurt_grunt.wav',
    ],
    defaultVolume: 0.55,
  },
  loot_chime: {
    id: 'loot_chime',
    candidates: [
      '/sounds/ui/loot_chime.mp3',
      '/sounds/ui/loot_chime.ogg',
      '/sounds/ui/loot_chime.wav',
    ],
    defaultVolume: 0.48,
  },
};
