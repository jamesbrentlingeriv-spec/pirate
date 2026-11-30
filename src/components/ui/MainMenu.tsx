import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Anchor, CheckCircle2, Play, RotateCcw, Sparkles } from 'lucide-react';
import {
  ALL_CHARACTER_ASSETS,
  BUILDING_ASSETS,
  CHARACTER_ASSETS,
  ENEMY_SHIP_ASSETS,
  PLAYER_SHIP_ASSETS,
  PROP_ASSETS,
  type CharacterId,
  type SemanticAnimKey,
} from '../../config/assets';
import { useGameStore, type GraphicsQuality } from '../../stores/useGameStore';
import { useProgressionStore } from '../../stores/useProgressionStore';
import { loadOptionalGLB, type GLBInspectionReport } from '../../utils/glbLoader';
import { CharacterModel } from '../characters/CharacterModel';

const PREVIEW_SEQUENCE: SemanticAnimKey[] = [
  'Idle',
  'Attack_Sword',
  'Attack_Sword_2',
  'Attack_Sword_3',
  'Attack_Sword_4',
  'Attack_Sword_5',
  'Run',
];

const TurntableStage: React.FC<{
  characterId: CharacterId;
  action: SemanticAnimKey;
  onReport: (r: GLBInspectionReport) => void;
}> = ({ characterId, action, onReport }) => {
  const stageRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (stageRef.current) {
      stageRef.current.rotation.y += dt * 0.45;
    }
  });

  return (
    <>
      <ambientLight intensity={0.75} />
      <hemisphereLight args={['#8be9fd', '#1d2d3a', 1.1]} />
      <directionalLight position={[3, 5, 4]} intensity={2.1} color="#fff2d6" castShadow />
      <pointLight position={[-3, 2, -2]} intensity={1.2} color="#6b4f36" />

      <group ref={stageRef} position={[0, -0.88, 0]}>
        <CharacterModel characterId={characterId} action={action} onReport={onReport} />
        {/* Wooden Pirate Pedestal */}
        <mesh position={[0, -0.06, 0]} receiveShadow>
          <cylinderGeometry args={[1.05, 1.15, 0.12, 24]} />
          <meshStandardMaterial color="#2b1b12" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.96, 1.03, 32]} />
          <meshBasicMaterial color={CHARACTER_ASSETS[characterId].accentColor} />
        </mesh>
      </group>
    </>
  );
};

export const MainMenu: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);

  const selectedCharacter = useProgressionStore((s) => s.selectedCharacter);
  const setSelectedCharacter = useProgressionStore((s) => s.setSelectedCharacter);
  const doubloons = useProgressionStore((s) => s.doubloons);
  const salvageScrap = useProgressionStore((s) => s.salvageScrap);
  const currentShipTier = useProgressionStore((s) => s.currentShipTier);
  const resetVoyage = useProgressionStore((s) => s.resetVoyage);
  const resetBountyQuest = useGameStore((s) => s.resetBountyQuest);

  const [report, setReport] = useState<GLBInspectionReport | null>(null);
  const [previewIdx, setPreviewIdx] = useState(0);
  const previewAction = PREVIEW_SEQUENCE[previewIdx % PREVIEW_SEQUENCE.length];

  // Preload player's active ship GLB, enemy ships, Blender islands, merchant & cutlass while on Main Menu
  useEffect(() => {
    if (screen !== 'menu') return;
    loadOptionalGLB(ALL_CHARACTER_ASSETS.npc_merchant.modelPath, 'npc_merchant', 'high');
    loadOptionalGLB(PLAYER_SHIP_ASSETS[currentShipTier].modelPath, undefined, 'high');
    loadOptionalGLB(ENEMY_SHIP_ASSETS.merchant.modelPath, undefined, 'high');
    loadOptionalGLB(ENEMY_SHIP_ASSETS.english.modelPath, undefined, 'high');
    loadOptionalGLB(ENEMY_SHIP_ASSETS.spanish.modelPath, undefined, 'high');
    loadOptionalGLB(BUILDING_ASSETS.blender_port_island.modelPath, undefined, 'high');
    loadOptionalGLB(BUILDING_ASSETS.blender_tropical_isle_lod.modelPath, undefined, 'high');
    loadOptionalGLB(BUILDING_ASSETS.blender_sea_spire.modelPath, undefined, 'high');
    loadOptionalGLB(BUILDING_ASSETS.blender_sea_arch.modelPath, undefined, 'high');
    loadOptionalGLB(PROP_ASSETS.cutlass.modelPath, undefined, 'high');
  }, [screen, currentShipTier]);

  if (screen !== 'menu') return null;

  const charCfg = CHARACTER_ASSETS[selectedCharacter];

  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-50 bg-[#f3ead4] flex flex-col lg:flex-row overflow-y-auto pt-safe pb-safe pl-safe pr-safe"
    >
      {/* Left: Live 3D Character Turntable */}
      <div className="relative w-full lg:w-1/2 h-[44vh] lg:h-full bg-gradient-to-b from-[#04141F] via-black to-black border-b lg:border-b-0 lg:border-r border-[#6b4f36]/25">
        <Canvas
          camera={{ position: [0, 0.35, 3.1], fov: 40 }}
          dpr={[1, 1.5]}
          className="w-full h-full"
        >
          <TurntableStage characterId={selectedCharacter} action={previewAction} onReport={setReport} />
        </Canvas>

        {/* Top-left Title */}
        <div className="pointer-events-none absolute top-4 left-4">
          <div className="text-[11px] font-mono uppercase tracking-[0.25em] text-[#c9a66b]">
            OPEN-WORLD PIRATE ACTION PWA
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-mono text-[#f3ead4] tracking-tight mt-0.5">
            A BLACKENED FLAG
          </h1>
        </div>

        {/* Top-right Preview Move Button */}
        <button
          type="button"
          onClick={() => setPreviewIdx((i) => (i + 1) % PREVIEW_SEQUENCE.length)}
          className="absolute top-4 right-4 amoled-panel border border-[#6b4f36]/40 hover:border-[#6b4f36] rounded-lg px-2.5 py-1.5 font-mono text-[10px] text-[#6b4f36] uppercase tracking-wider cursor-pointer transition-colors"
        >
          [PREVIEW MOVE: {report?.boundClips?.[previewAction] || previewAction}]
        </button>

        {/* Bottom-left GLB Auto-Inspector Badge */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 amoled-panel rounded-xl px-3 py-2 font-mono text-[10px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#6b4f36]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              GLB: {charCfg.modelPath.split('/').pop()} (
              {report?.loaded ? `${report.boneCount} bones · ${report.rawClips.length} clips` : 'loading...'})
            </span>
          </div>
          {report?.boundClips && (
            <div className="text-[#3d2e1e]/60 truncate">
              Bound: Idle→{report.boundClips.Idle || 'fallback'} · Run→{report.boundClips.Run || 'fallback'}
            </div>
          )}
        </div>
      </div>

      {/* Right: Captain Selection, Quality & Set Sail */}
      <div className="w-full lg:w-1/2 p-4 sm:p-8 flex flex-col justify-between gap-4 font-mono">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-widest text-[#3d2e1e]/60">
              Select Your Captain
            </span>
            <span className="text-xs text-[#c9a66b]">
              Save: {doubloons}g · {salvageScrap} Scrap · {currentShipTier.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(['james', 'naerobi'] as CharacterId[]).map((id) => {
              const item = CHARACTER_ASSETS[id];
              const active = selectedCharacter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedCharacter(id)}
                  className={`text-left p-4 rounded-2xl border-2 transition-all ${
                    active
                      ? 'bg-[#f3ead4] border-[#6b4f36] shadow-[0_0_24px_rgba(107,79,54,0.35)]'
                      : 'bg-[#f3ead4] border-[#8c7458]/30 hover:border-[#8c7458]/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-[#3d2e1e]">{item.name}</span>
                    {active && <Sparkles className="w-4 h-4 text-[#6b4f36]" />}
                  </div>
                  <div className="text-[11px] text-[#6b4f36] mt-0.5">{item.title}</div>
                  <p className="text-[11px] text-[#3d2e1e]/75 mt-2 leading-relaxed">{item.bio}</p>
                </button>
              );
            })}
          </div>

          {/* Graphics Quality Selector */}
          <div className="amoled-panel rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#3d2e1e]">Adaptive Graphics Quality</div>
              <div className="text-[10px] text-[#3d2e1e]/55">
                Scales ocean Gerstner subdivisions, DPR & shadows for 60 FPS
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setGraphicsQuality(q)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] uppercase font-bold border ${
                    graphicsQuality === q
                      ? 'bg-[#6b4f36] text-[#f3ead4] border-[#6b4f36]'
                      : 'bg-[#e6d5bd] text-[#3d2e1e] border-[#8c7458]/30'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Controls Summary */}
          <div className="p-3.5 rounded-xl bg-[#f3ead4] border border-[#8c7458]/15 text-[11px] text-[#3d2e1e]/70 space-y-1">
            <div className="text-[#c9a66b] font-bold mb-1">CONTROLS</div>
            <div>
              <span className="text-[#6b4f36]">Helm:</span> W/S Sails · A/D Steer · Q/E Broadside · 1/2 Ammo · RMB Spyglass · F Board/Dock · M Chart
            </div>
            <div>
              <span className="text-[#6b4f36]">Deck / Port:</span> WASD Move · Mouse Orbit · LMB Cutlass · RMB Pistol · Space Jump · E Loot/Shop · F Helm
            </div>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              resetVoyage();
              resetBountyQuest();
            }}
            className="px-3.5 py-2.5 rounded-xl border border-[#8c7458]/20 text-[#3d2e1e]/60 hover:text-[#3d2e1e] hover:border-[#8c7458]/40 text-xs flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Save
          </button>

          <button
            type="button"
            onClick={() => setScreen('playing')}
            className="flex-1 sm:flex-none px-8 py-3.5 rounded-xl bg-[#6b4f36] text-[#f3ead4] font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(107,79,54,0.45)] hover:brightness-110 active:scale-95"
          >
            <Anchor className="w-4 h-4" />
            SET SAIL AS {charCfg.name.toUpperCase()}
            <Play className="w-4 h-4 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
};
