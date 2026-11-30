export type CharacterId = 'james' | 'naerobi';
export type AnyCharacterId =
  | CharacterId
  | 'english_soldier'
  | 'spanish_soldier'
  | 'pirate_grunt'
  | 'npc_merchant'
  | 'bounty';

export type ShipTierId = 'sloop' | 'brigantine' | 'galleon' | 'manowar';
export type EnemyFactionId = 'english' | 'spanish' | 'merchant';
export type PropAssetId =
  | 'cargo_crate'
  | 'treasure_chest'
  | 'cannon'
  | 'barrels'
  | 'cutlass'
  | 'flintlock'
  | 'dock_pier'
  | 'drydock_crane'
  | 'gangplank';

export type AnimalAssetId =
  | 'swimming_shark'
  | 'great_white_shark'
  | 'sperm_whale'
  | 'humpback_whale'
  | 'sea_turtle';

export type BuildingAssetId =
  | 'tavern_exterior'
  | 'tavern_interior'
  | 'house'
  | 'dae_diorama_cove'
  | 'dae_diorama_hideout'
  | 'gerezani_fort'
  | 'psx_temple_island'
  | 'tropical_island_main'
  | 'tropical_island_ridge'
  | 'tropical_island_lagoon'
  | 'tropical_island_lowpoly'
  | 'green_island'
  | 'pirate_island_pack'
  | 'blender_port_island'
  | 'blender_tropical_isle_lod'
  | 'blender_sea_spire'
  | 'blender_sea_arch';

export type SemanticAnimKey =
  | 'Idle'
  | 'Walk'
  | 'Run'
  | 'Jump'
  | 'Attack_Sword'
  | 'Attack_Sword_2'
  | 'Attack_Sword_3'
  | 'Attack_Sword_4'
  | 'Attack_Sword_5'
  | 'Shoot_Pistol'
  | 'Steer_Wheel';

export interface CharacterAssetConfig {
  id: AnyCharacterId;
  name: string;
  title: string;
  bio: string;
  modelPath: string;
  scale: number;
  height: number;
  yOffset: number;
  accentColor: string;
  rightHandBone: string;
  leftHandBone: string;
  animationAliases: Record<SemanticAnimKey, string[]>;
}

export interface ShipDeckDimensions {
  width: number;
  length: number;
  deckY: number;
  quarterdeckY: number;
  quarterdeckZStart: number;
  wheelOffset: [number, number, number];
  boardingGapZ: number;
  gangplankLength: number;
}

export interface ShipAssetConfig {
  id: ShipTierId;
  tier: 1 | 2 | 3 | 4;
  name: string;
  subtitle: string;
  modelPath: string;
  scale: number;
  rotationY: number;
  waterlineYOffset: number;
  hullHP: number;
  baseSpeed: number;
  turnRate: number;
  cargoCapacity: number;
  cannonsPerSide: number;
  reloadSeconds: number;
  cost: { doubloons: number; scrap: number };
  deck: ShipDeckDimensions;
  portCannons: [number, number, number][];
  starboardCannons: [number, number, number][];
}

export interface EnemyShipAssetConfig {
  faction: EnemyFactionId;
  label: string;
  modelPath: string;
  baseUnitLength: number;
  rotationY: number;
  waterlineFactor: number;
  hullColor: string;
  trimColor: string;
  sailColor: string;
  flagColor: string;
}

export interface StaticModelConfig {
  modelPath: string;
  scale: number;
  yOffset: number;
  rotationY: number;
  exploreScale?: number;
  hideNodePattern?: string;
}

export interface AnimalAssetConfig {
  id: AnimalAssetId;
  label: string;
  modelPath: string;
  scale: number;
  yOffset: number;
  rotationY: number;
  swimSpeed: number;
  preferredClip: string;
}

export const CHARACTER_ASSETS: Record<CharacterId, CharacterAssetConfig> = {
  james: {
    id: 'james',
    name: 'Captain James',
    title: 'Rogue Quartermaster',
    bio: 'Quick with a cutlass combo and ruthless in broadside duels. Master of fast sloops and boarding raids.',
    modelPath: '/models/characters/james.glb',
    scale: 1.0,
    height: 1.7,
    yOffset: 0.0,
    accentColor: '#6b4f36',
    rightHandBone: 'mixamorig:RightHand',
    leftHandBone: 'mixamorig:LeftHand',
    animationAliases: {
      Idle: ['Idle', 'Combat_Stance', 'Stand', 'Synthesized_Idle'],
      Walk: ['Walking', 'Walk'],
      Run: ['Running', 'Run', 'Sprint'],
      Jump: ['Basic_Jump', 'Jump', 'Spartan_Kick'],
      Attack_Sword: ['Right_Hand_Sword_Slash', 'Attack', 'sword_fight'],
      Attack_Sword_2: ['Left_Slash', 'Double_Combo_Attack', 'Attack'],
      Attack_Sword_3: ['Double_Combo_Attack', 'sword_fight', 'Attack'],
      Attack_Sword_4: ['Triple_Combo_Attack', 'sword_fight', 'Attack'],
      Attack_Sword_5: ['Charged_Slash', 'Triple_Combo_Attack', 'Spartan_Kick'],
      Shoot_Pistol: ['Attack', 'Spartan_Kick', 'Right_Hand_Sword_Slash'],
      Steer_Wheel: ['Steer_Wheel', 'Combat_Stance', 'Synthesized_Idle'],
    },
  },
  naerobi: {
    id: 'naerobi',
    name: 'Captain Naerobi',
    title: 'Corsair Navigator',
    bio: 'Deadly marksman and agile deck fighter. Commands the wind and strikes hard with flintlock & blade.',
    modelPath: '/models/characters/naerobi.glb',
    scale: 1.0,
    height: 1.7,
    yOffset: 0.0,
    accentColor: '#c9a66b',
    rightHandBone: 'mixamorig:RightHand',
    leftHandBone: 'mixamorig:LeftHand',
    animationAliases: {
      Idle: ['Idle', 'Combat_Stance', 'Stand', 'Synthesized_Idle'],
      Walk: ['Walking', 'Walk'],
      Run: ['Running', 'Run', 'Sprint'],
      Jump: ['Basic_Jump', 'Jump'],
      Attack_Sword: ['Right_Hand_Sword_Slash', 'Attack', 'sword_fight'],
      Attack_Sword_2: ['sword_fight', 'Attack', 'Right_Hand_Sword_Slash'],
      Attack_Sword_3: ['Attack', 'sword_fight', 'Right_Hand_Sword_Slash'],
      Attack_Sword_4: ['Right_Hand_Sword_Slash', 'sword_fight', 'Attack'],
      Attack_Sword_5: ['Attack', 'Right_Hand_Sword_Slash'],
      Shoot_Pistol: ['Attack', 'Combat_Stance', 'Right_Hand_Sword_Slash'],
      Steer_Wheel: ['Steer_Wheel', 'Combat_Stance', 'Synthesized_Idle'],
    },
  },
};

export const ALL_CHARACTER_ASSETS: Record<AnyCharacterId, CharacterAssetConfig> = {
  ...CHARACTER_ASSETS,
  english_soldier: {
    id: 'english_soldier',
    name: 'Royal Marine',
    title: 'English Royal Navy',
    bio: 'Disciplined naval boarding guard.',
    modelPath: '/models/characters/english_soldier.glb',
    scale: 1.0,
    height: 1.75,
    yOffset: 0.0,
    accentColor: '#38BDF8',
    rightHandBone: 'mixamorig:RightHand',
    leftHandBone: 'mixamorig:LeftHand',
    animationAliases: {
      Idle: ['Idle', 'Synthesized_Idle'],
      Walk: ['Walking', 'Walk'],
      Run: ['Running', 'Run'],
      Jump: ['Walking'],
      Attack_Sword: ['Right_Hand_Sword_Slash', 'Attack', 'Double_Combo_Attack'],
      Attack_Sword_2: ['Double_Combo_Attack', 'Attack'],
      Attack_Sword_3: ['Attack', 'Right_Hand_Sword_Slash'],
      Attack_Sword_4: ['Double_Combo_Attack', 'Right_Hand_Sword_Slash'],
      Attack_Sword_5: ['Attack', 'Double_Combo_Attack'],
      Shoot_Pistol: ['Attack'],
      Steer_Wheel: ['Synthesized_Idle'],
    },
  },
  spanish_soldier: {
    id: 'spanish_soldier',
    name: 'Armada Guard',
    title: 'Spanish Armada',
    bio: 'Heavily armed Spanish galleon defender.',
    modelPath: '/models/characters/spanish_soldier.glb',
    scale: 1.0,
    height: 1.7,
    yOffset: 0.0,
    accentColor: '#FF3344',
    rightHandBone: 'mixamorig:RightHand',
    leftHandBone: 'mixamorig:LeftHand',
    animationAliases: {
      Idle: ['Idle', 'Synthesized_Idle'],
      Walk: ['Walking', 'Walk'],
      Run: ['Running', 'Run'],
      Jump: ['Walking'],
      Attack_Sword: ['Right_Hand_Sword_Slash', 'Attack', 'Double_Combo_Attack'],
      Attack_Sword_2: ['Double_Combo_Attack', 'Attack'],
      Attack_Sword_3: ['Attack', 'Right_Hand_Sword_Slash'],
      Attack_Sword_4: ['Double_Combo_Attack', 'Right_Hand_Sword_Slash'],
      Attack_Sword_5: ['Attack', 'Double_Combo_Attack'],
      Shoot_Pistol: ['Attack'],
      Steer_Wheel: ['Synthesized_Idle'],
    },
  },
  pirate_grunt: {
    id: 'pirate_grunt',
    name: 'Deck Buccaneer',
    title: 'Freebooter',
    bio: 'Rowdy corsair and tavern patron.',
    modelPath: '/models/characters/pirate_grunt.glb',
    scale: 1.0,
    height: 1.7,
    yOffset: 0.0,
    accentColor: '#c9a66b',
    rightHandBone: 'mixamorig:RightHand',
    leftHandBone: 'mixamorig:LeftHand',
    animationAliases: {
      Idle: ['Idle', 'Synthesized_Idle'],
      Walk: ['Walking', 'Walk'],
      Run: ['Running', 'Run'],
      Jump: ['Walking'],
      Attack_Sword: ['Attack', 'Double_Combo_Attack'],
      Attack_Sword_2: ['Double_Combo_Attack', 'Attack'],
      Attack_Sword_3: ['Attack'],
      Attack_Sword_4: ['Double_Combo_Attack', 'Attack'],
      Attack_Sword_5: ['Attack'],
      Shoot_Pistol: ['Attack'],
      Steer_Wheel: ['Synthesized_Idle'],
    },
  },
  bounty: {
    id: 'bounty',
    name: 'Bounty',
    title: 'Bounty Hunter & Pirate Broker',
    bio: 'Tracks Navy predators and pays pirates bold enough to hunt them down.',
    modelPath: '/models/characters/bounty.glb',
    scale: 1.0,
    height: 1.7,
    yOffset: 0.0,
    accentColor: '#c9a66b',
    rightHandBone: 'mixamorig:RightHand',
    leftHandBone: 'mixamorig:LeftHand',
    animationAliases: {
      Idle: ['Idle_15', 'Idle', 'Synthesized_Idle'],
      Walk: ['Walking', 'Walk'],
      Run: ['Running', 'Run'],
      Jump: ['Happy_jump_f', 'Idle_15'],
      Attack_Sword: ['Happy_jump_f', 'Idle_15'],
      Attack_Sword_2: ['Happy_jump_f', 'Idle_15'],
      Attack_Sword_3: ['Happy_jump_f', 'Idle_15'],
      Attack_Sword_4: ['Happy_jump_f', 'Idle_15'],
      Attack_Sword_5: ['Happy_jump_f', 'Idle_15'],
      Shoot_Pistol: ['Happy_jump_f', 'Idle_15'],
      Steer_Wheel: ['Idle_15'],
    },
  },
  npc_merchant: {
    id: 'npc_merchant',
    name: 'Harbor Merchant',
    title: 'Port Trader & Tavern Keeper',
    bio: 'Trades stolen cargo, ship hulls, and Admiralty pardons.',
    modelPath: '/models/characters/npc_merchant.glb',
    scale: 1.0,
    height: 1.73,
    yOffset: 0.0,
    accentColor: '#6b4f36',
    rightHandBone: 'mixamorig:RightHand',
    leftHandBone: 'mixamorig:LeftHand',
    animationAliases: {
      Idle: ['Idle', 'Synthesized_Idle'],
      Walk: ['Walking', 'Walk'],
      Run: ['Running', 'Run'],
      Jump: ['Walking'],
      Attack_Sword: ['Attack', 'Double_Combo_Attack'],
      Attack_Sword_2: ['Double_Combo_Attack'],
      Attack_Sword_3: ['Attack'],
      Attack_Sword_4: ['Double_Combo_Attack'],
      Attack_Sword_5: ['Attack'],
      Shoot_Pistol: ['Attack'],
      Steer_Wheel: ['Synthesized_Idle'],
    },
  },
};

function makeBroadsideRow(
  count: number,
  sideSign: -1 | 1,
  halfWidth: number,
  y: number,
  zSpan: number
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const z = (t - 0.5) * zSpan;
    pts.push([sideSign * halfWidth, y, z]);
  }
  return pts;
}

export const PLAYER_SHIP_ASSETS: Record<ShipTierId, ShipAssetConfig> = {
  sloop: {
    id: 'sloop',
    tier: 1,
    name: 'Starter Sloop',
    subtitle: 'Nimble Coastal Raider',
    modelPath: '/models/ships/player_sloop.glb',
    scale: 7.9,
    rotationY: Math.PI / 2,
    waterlineYOffset: 5.55,
    hullHP: 240,
    baseSpeed: 23,
    turnRate: 1.15,
    cargoCapacity: 12,
    cannonsPerSide: 2,
    reloadSeconds: 2.3,
    cost: { doubloons: 0, scrap: 0 },
    deck: {
      width: 5.2,
      length: 14.5,
      deckY: 2.35,
      quarterdeckY: 3.1,
      quarterdeckZStart: -3.4,
      wheelOffset: [0, 3.1, -4.6],
      boardingGapZ: 0.5,
      gangplankLength: 5.8,
    },
    portCannons: makeBroadsideRow(2, 1, 2.45, 2.55, 4.2),
    starboardCannons: makeBroadsideRow(2, -1, 2.45, 2.55, 4.2),
  },
  brigantine: {
    id: 'brigantine',
    tier: 2,
    name: 'Brigantine',
    subtitle: 'Balanced Corsair Hunter',
    modelPath: '/models/ships/player_brigantine.glb',
    scale: 20.9,
    rotationY: Math.PI / 2,
    waterlineYOffset: 7.55,
    hullHP: 440,
    baseSpeed: 21,
    turnRate: 0.96,
    cargoCapacity: 25,
    cannonsPerSide: 4,
    reloadSeconds: 2.5,
    cost: { doubloons: 450, scrap: 35 },
    deck: {
      width: 6.8,
      length: 19.5,
      deckY: 2.65,
      quarterdeckY: 3.5,
      quarterdeckZStart: -4.8,
      wheelOffset: [0, 3.5, -6.6],
      boardingGapZ: 0.5,
      gangplankLength: 6.4,
    },
    portCannons: makeBroadsideRow(4, 1, 3.25, 2.85, 7.6),
    starboardCannons: makeBroadsideRow(4, -1, 3.25, 2.85, 7.6),
  },
  galleon: {
    id: 'galleon',
    tier: 3,
    name: 'Heavy Galleon',
    subtitle: 'Armored Treasure Warship',
    modelPath: '/models/ships/player_galleon.glb',
    scale: 12.8,
    rotationY: 0,
    waterlineYOffset: 7.55,
    hullHP: 760,
    baseSpeed: 18.5,
    turnRate: 0.8,
    cargoCapacity: 45,
    cannonsPerSide: 6,
    reloadSeconds: 2.75,
    cost: { doubloons: 1200, scrap: 95 },
    deck: {
      width: 8.4,
      length: 25.0,
      deckY: 3.0,
      quarterdeckY: 4.0,
      quarterdeckZStart: -6.2,
      wheelOffset: [0, 4.0, -8.8],
      boardingGapZ: 0.6,
      gangplankLength: 7.0,
    },
    portCannons: makeBroadsideRow(6, 1, 4.05, 3.2, 11.0),
    starboardCannons: makeBroadsideRow(6, -1, 4.05, 3.2, 11.0),
  },
  manowar: {
    id: 'manowar',
    tier: 4,
    name: "Pirate Man-o'-War",
    subtitle: 'Apex Dreadnought of the Seas',
    modelPath: '/models/ships/player_manowar.glb',
    scale: 15.9,
    rotationY: Math.PI / 2,
    waterlineYOffset: 10.5,
    hullHP: 1250,
    baseSpeed: 17.0,
    turnRate: 0.68,
    cargoCapacity: 80,
    cannonsPerSide: 8,
    reloadSeconds: 2.9,
    cost: { doubloons: 2800, scrap: 220 },
    deck: {
      width: 10.0,
      length: 31.0,
      deckY: 3.4,
      quarterdeckY: 4.6,
      quarterdeckZStart: -7.8,
      wheelOffset: [0, 4.6, -11.2],
      boardingGapZ: 0.8,
      gangplankLength: 7.5,
    },
    portCannons: makeBroadsideRow(8, 1, 4.8, 3.6, 15.0),
    starboardCannons: makeBroadsideRow(8, -1, 4.8, 3.6, 15.0),
  },
};

export const SHIP_TIER_ORDER: ShipTierId[] = ['sloop', 'brigantine', 'galleon', 'manowar'];

export const ENEMY_SHIP_ASSETS: Record<EnemyFactionId, EnemyShipAssetConfig> = {
  english: {
    faction: 'english',
    label: 'Royal Navy',
    modelPath: '/models/ships/english_ship.glb',
    baseUnitLength: 1.9,
    rotationY: Math.PI / 2,
    waterlineFactor: 0.62,
    hullColor: '#263859',
    trimColor: '#E8C547',
    sailColor: '#F3EFE0',
    flagColor: '#D62828',
  },
  spanish: {
    faction: 'spanish',
    label: 'Spanish Armada',
    modelPath: '/models/ships/spanish_ship.glb',
    baseUnitLength: 1.9,
    rotationY: Math.PI / 2,
    waterlineFactor: 0.63,
    hullColor: '#5C1E1E',
    trimColor: '#c9a66b',
    sailColor: '#F6E8C3',
    flagColor: '#c9a66b',
  },
  merchant: {
    faction: 'merchant',
    label: 'Merchant Convoy',
    modelPath: '/models/ships/merchant_ship.glb',
    baseUnitLength: 2.0,
    rotationY: Math.PI / 2,
    waterlineFactor: 0.61,
    hullColor: '#6B4423',
    trimColor: '#C29B61',
    sailColor: '#EFE6D5',
    flagColor: '#2EC4B6',
  },
};

export const PROP_ASSETS: Record<PropAssetId, StaticModelConfig> = {
  cargo_crate: {
    modelPath: '/models/props/cargo_crate.glb',
    scale: 0.5,
    yOffset: 0.49,
    rotationY: 0,
  },
  treasure_chest: {
    modelPath: '/models/props/treasure_chest.glb',
    scale: 0.52,
    yOffset: 0.38,
    rotationY: 0,
  },
  cannon: {
    modelPath: '/models/props/cannon.glb',
    scale: 0.95,
    yOffset: 0.53,
    rotationY: 0,
  },
  barrels: {
    modelPath: '/models/props/barrels.glb',
    scale: 0.45,
    yOffset: 0.0,
    rotationY: 0,
  },
  cutlass: {
    modelPath: '/models/props/cutlass.glb',
    scale: 0.46,
    yOffset: 0.36,
    rotationY: 0,
  },
  flintlock: {
    modelPath: '/models/props/flintlock.glb',
    scale: 0.38,
    yOffset: 0.06,
    rotationY: Math.PI / 2,
  },
  dock_pier: {
    modelPath: '/models/props/dock_pier.glb',
    scale: 1.0,
    yOffset: 0.0,
    rotationY: 0,
  },
  drydock_crane: {
    modelPath: '/models/props/drydock_crane.glb',
    scale: 1.0,
    yOffset: 0.0,
    rotationY: 0,
  },
  gangplank: {
    modelPath: '/models/props/gangplank.glb',
    scale: 1.0,
    yOffset: 0.0,
    rotationY: 0,
  },
};

export const ANIMAL_ASSETS: Record<AnimalAssetId, AnimalAssetConfig> = {
  swimming_shark: {
    id: 'swimming_shark',
    label: 'Reef Shark',
    modelPath: '/models/animals/swimming_shark.glb',
    scale: 0.28,
    yOffset: -1.05,
    rotationY: 0,
    swimSpeed: 5.5,
    preferredClip: 'swimming',
  },
  great_white_shark: {
    id: 'great_white_shark',
    label: 'Great White Shark',
    modelPath: '/models/animals/shark.glb',
    scale: 0.0052,
    yOffset: -0.55,
    rotationY: 0,
    swimSpeed: 6.2,
    preferredClip: 'Armature|ArmatureAction',
  },
  sperm_whale: {
    id: 'sperm_whale',
    label: 'Sperm Whale',
    modelPath: '/models/animals/animated_sperm_whale.glb',
    scale: 1.65,
    yOffset: -3.85,
    rotationY: 0,
    swimSpeed: 4.0,
    preferredClip: 'Armature|ArmatureAction',
  },
  humpback_whale: {
    id: 'humpback_whale',
    label: 'Humpback Whale',
    modelPath: '/models/animals/whale_3d_model.glb',
    scale: 3.8,
    yOffset: -0.85,
    rotationY: 0,
    swimSpeed: 3.8,
    preferredClip: 'rig.001|rig.001Action',
  },
  sea_turtle: {
    id: 'sea_turtle',
    label: 'Loggerhead Sea Turtle',
    modelPath: '/models/animals/model_47a_-_loggerhead_sea_turtle.glb',
    scale: 0.024,
    yOffset: -0.05,
    rotationY: Math.PI,
    swimSpeed: 2.3,
    preferredClip: 'Swim Cycle',
  },
};

export const BUILDING_ASSETS: Record<BuildingAssetId, StaticModelConfig> = {
  tavern_exterior: {
    modelPath: '/models/buildings/tavern_exterior.glb',
    scale: 5.6,
    yOffset: 5.32,
    rotationY: 0,
  },
  tavern_interior: {
    modelPath: '/models/buildings/tavern_interior.glb',
    scale: 9.0,
    yOffset: 5.22,
    rotationY: 0,
  },
  house: {
    modelPath: '/models/buildings/house.glb',
    scale: 0.38,
    yOffset: 0.12,
    rotationY: 0,
  },
  dae_diorama_cove: {
    modelPath: '/models/buildings/dae_diorama_-_by_the_ocean.glb',
    scale: 2.2,
    exploreScale: 2.4,
    yOffset: 0.0,
    rotationY: 0,
  },
  dae_diorama_hideout: {
    modelPath: '/models/buildings/dae_diorama_-_by_the_ocean (1).glb',
    scale: 1.7,
    exploreScale: 1.9,
    yOffset: 0.0,
    rotationY: 0,
  },
  gerezani_fort: {
    modelPath: '/models/buildings/gerezani_fort_kilwa_kisiwani_tanzania.glb',
    scale: 1.25,
    exploreScale: 1.35,
    yOffset: 0.0,
    rotationY: 0,
  },
  psx_temple_island: {
    modelPath: '/models/buildings/psx_temple_island.glb',
    scale: 0.34,
    exploreScale: 0.45,
    yOffset: 0.0,
    rotationY: 0,
    hideNodePattern: 'skybox|ocean plane',
  },
  tropical_island_main: {
    modelPath: '/models/buildings/tropical_island.glb',
    scale: 0.42,
    exploreScale: 0.48,
    yOffset: 0.0,
    rotationY: 0,
  },
  tropical_island_ridge: {
    modelPath: '/models/buildings/tropical_island (1).glb',
    scale: 0.42,
    exploreScale: 0.48,
    yOffset: 0.0,
    rotationY: 0,
  },
  tropical_island_lagoon: {
    modelPath: '/models/buildings/tropical_island (2).glb',
    scale: 4.8,
    exploreScale: 4.5,
    yOffset: 0.0,
    rotationY: 0,
    hideNodePattern: 'acqua|chiusura|terrenochiuso',
  },
  tropical_island_lowpoly: {
    modelPath: '/models/buildings/tropical_island_lowpoly_scene.glb',
    scale: 115,
    exploreScale: 120,
    yOffset: 0.0,
    rotationY: 0,
  },
  green_island: {
    modelPath: '/models/buildings/green_island.glb',
    scale: 28,
    exploreScale: 30,
    yOffset: 0.0,
    rotationY: 0,
  },
  pirate_island_pack: {
    modelPath: '/models/buildings/stylized_pirate_island_pack__low_poly_3d_assets.glb',
    scale: 0.9,
    exploreScale: 1.0,
    yOffset: 0.0,
    rotationY: 0,
  },
  blender_port_island: {
    modelPath: '/models/buildings/blender_port_island.glb',
    scale: 1.0,
    yOffset: 0.0,
    rotationY: 0,
  },
  blender_tropical_isle_lod: {
    modelPath: '/models/buildings/blender_tropical_isle_lod.glb',
    scale: 1.0,
    yOffset: 0.0,
    rotationY: 0,
  },
  blender_sea_spire: {
    modelPath: '/models/buildings/blender_sea_spire.glb',
    scale: 1.0,
    yOffset: 0.0,
    rotationY: 0,
  },
  blender_sea_arch: {
    modelPath: '/models/buildings/blender_sea_arch.glb',
    scale: 1.0,
    yOffset: 0.0,
    rotationY: 0,
  },
};
