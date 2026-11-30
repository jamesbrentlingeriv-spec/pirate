import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  ALL_CHARACTER_ASSETS,
  type AnyCharacterId,
  type SemanticAnimKey,
} from '../config/assets';

export interface GLBInspectionReport {
  url: string;
  loaded: boolean;
  isFallback: boolean;
  meshCount: number;
  boneCount: number;
  rawClips: string[];
  boundClips: Partial<Record<SemanticAnimKey, string>>;
  error?: string;
}

export interface LoadedGLBAsset {
  gltf: GLTF;
  clips: THREE.AnimationClip[];
  report: GLBInspectionReport;
}

export type GLBLoadPriority = 'high' | 'normal' | 'low';

interface QueuedLoadTask {
  url: string;
  priority: GLBLoadPriority;
  run: () => void;
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const glbCache = new Map<string, Promise<LoadedGLBAsset | null>>();
const reportRegistry = new Map<string, GLBInspectionReport>();
const GLB_CACHE_REVISION = '20261129-r6';

const MAX_CONCURRENT_GLB = 4;
let activeGLBLoads = 0;
const loadQueues: Record<GLBLoadPriority, QueuedLoadTask[]> = {
  high: [],
  normal: [],
  low: [],
};

function pumpGLBQueue() {
  while (activeGLBLoads < MAX_CONCURRENT_GLB) {
    const next =
      loadQueues.high.shift() ?? loadQueues.normal.shift() ?? loadQueues.low.shift();
    if (!next) break;
    activeGLBLoads++;
    next.run();
  }
}

function enqueueGLBLoad<T>(
  url: string,
  priority: GLBLoadPriority,
  work: () => Promise<T>
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    loadQueues[priority].push({
      url,
      priority,
      run: () => {
        work()
          .then(resolve, reject)
          .finally(() => {
            activeGLBLoads = Math.max(0, activeGLBLoads - 1);
            pumpGLBQueue();
          });
      },
    });
    pumpGLBQueue();
  });
}

function promoteQueuedGLB(url: string, priority: GLBLoadPriority) {
  if (priority === 'low') return;
  const searchOrder: GLBLoadPriority[] =
    priority === 'high' ? ['normal', 'low'] : ['low'];
  for (const tier of searchOrder) {
    const idx = loadQueues[tier].findIndex((t) => t.url === url);
    if (idx !== -1) {
      const [task] = loadQueues[tier].splice(idx, 1);
      task.priority = priority;
      loadQueues[priority].push(task);
    }
  }
}

/**
 * Converts legacy KHR_materials_pbrSpecularGlossiness glTF materials to standard
 * pbrMetallicRoughness so Three.js r169+ renders Sketchfab animals & islands with full textures.
 */
function upgradeLegacyGLBExtensions(buffer: ArrayBuffer): ArrayBuffer {
  if (buffer.byteLength < 20) return buffer;
  const view = new DataView(buffer);
  const jsonLen = view.getUint32(12, true);
  if (20 + jsonLen > buffer.byteLength) return buffer;

  const decoder = new TextDecoder('utf-8');
  const jsonStr = decoder.decode(new Uint8Array(buffer, 20, jsonLen));
  if (!jsonStr.includes('KHR_materials_pbrSpecularGlossiness')) {
    return buffer;
  }

  try {
    const gltfJson = JSON.parse(jsonStr) as {
      materials?: Array<{
        extensions?: Record<string, Record<string, unknown>>;
        pbrMetallicRoughness?: Record<string, unknown>;
      }>;
      extensionsUsed?: string[];
      extensionsRequired?: string[];
    };

    if (Array.isArray(gltfJson.materials)) {
      for (const mat of gltfJson.materials) {
        const sg = mat.extensions?.KHR_materials_pbrSpecularGlossiness;
        if (sg) {
          const gloss = typeof sg.glossinessFactor === 'number' ? sg.glossinessFactor : 0.4;
          mat.pbrMetallicRoughness = {
            baseColorFactor: sg.diffuseFactor ?? [1, 1, 1, 1],
            ...(sg.diffuseTexture ? { baseColorTexture: sg.diffuseTexture } : {}),
            metallicFactor: 0.0,
            roughnessFactor: Math.max(0.15, 1.0 - gloss),
          };
          delete mat.extensions!.KHR_materials_pbrSpecularGlossiness;
        }
      }
    }

    if (Array.isArray(gltfJson.extensionsUsed)) {
      gltfJson.extensionsUsed = gltfJson.extensionsUsed.filter(
        (e) => e !== 'KHR_materials_pbrSpecularGlossiness'
      );
    }
    if (Array.isArray(gltfJson.extensionsRequired)) {
      gltfJson.extensionsRequired = gltfJson.extensionsRequired.filter(
        (e) => e !== 'KHR_materials_pbrSpecularGlossiness'
      );
    }

    const encoder = new TextEncoder();
    const rawJsonBytes = encoder.encode(JSON.stringify(gltfJson));
    const pad = (4 - (rawJsonBytes.length % 4)) % 4;
    const paddedJsonLen = rawJsonBytes.length + pad;
    const restLen = buffer.byteLength - (20 + jsonLen);
    const out = new Uint8Array(20 + paddedJsonLen + restLen);
    const outView = new DataView(out.buffer);

    out.set(new Uint8Array(buffer, 0, 20), 0);
    outView.setUint32(8, out.byteLength, true);
    outView.setUint32(12, paddedJsonLen, true);
    out.set(rawJsonBytes, 20);
    for (let i = 0; i < pad; i++) out[20 + rawJsonBytes.length + i] = 0x20;
    out.set(new Uint8Array(buffer, 20 + jsonLen), 20 + paddedJsonLen);

    return out.buffer;
  } catch {
    return buffer;
  }
}

/**
 * Probes the URL to verify it is a genuine binary glTF ('glTF' magic) before
 * handing bytes to GLTFLoader, avoiding Vite SPA HTML fallback parse errors.
 */
async function fetchValidGLBBuffer(url: string): Promise<ArrayBuffer | null> {
  try {
    const bustUrl = `${url}${url.includes('?') ? '&' : '?'}v=${GLB_CACHE_REVISION}`;
    const res = await fetch(bustUrl);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) return null;

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength < 12) return null;

    const magic = new Uint8Array(buffer, 0, 4);
    const isGlb =
      magic[0] === 0x67 && // g
      magic[1] === 0x6c && // l
      magic[2] === 0x54 && // T
      magic[3] === 0x46; // F
    if (!isGlb) return null;

    return upgradeLegacyGLBExtensions(buffer);
  } catch {
    return null;
  }
}

/**
 * Prevents root-motion drift in Mixamo/SmartRig animations while respecting
 * both meter-scale rigs (Hips.y ~ 0.9) and centimeter-scale rigs (Hips.y ~ 101).
 */
function sanitizeAnimationClips(clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  const sanitized = clips.map((clip) => {
    const cloned = clip.clone();
    for (const track of cloned.tracks) {
      if (track.name.endsWith('Hips.position') && track instanceof THREE.VectorKeyframeTrack) {
        const vals = track.values;
        if (vals.length < 3) continue;
        const restX = vals[0];
        const restY = vals[1];
        const restZ = vals[2];
        const isCentimeterRig = Math.abs(restY) > 10;
        const minY = isCentimeterRig ? restY * 0.65 : 0.56;
        const maxY = isCentimeterRig ? restY * 1.15 : 1.02;

        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = restX;
          vals[i + 1] = THREE.MathUtils.clamp(vals[i + 1], minY, maxY);
          vals[i + 2] = restZ;
        }
      }
    }
    return cloned;
  });

  // Synthesize a relaxed Idle clip with gentle breathing if no Idle/Combat_Stance exists
  const hasIdle = sanitized.some(
    (c) => c.name === 'Idle' || c.name === 'Combat_Stance' || c.name === 'Stand'
  );
  if (!hasIdle) {
    const source =
      sanitized.find((c) => c.name === 'Walking' || c.name === 'Walk') ?? sanitized[0];
    if (source) {
      const sampleTime = Math.min(0.25, source.duration * 0.25);
      const idleTracks: THREE.KeyframeTrack[] = [];
      for (const track of source.tracks) {
        const stride = track.getValueSize();
        const times = track.times;
        let idx = 0;
        let bestDiff = Infinity;
        for (let i = 0; i < times.length; i++) {
          const diff = Math.abs(times[i] - sampleTime);
          if (diff < bestDiff) {
            bestDiff = diff;
            idx = i;
          }
        }
        const slice = track.values.slice(idx * stride, (idx + 1) * stride);
        const loopTimes = new Float32Array([0, 1.2, 2.4]);
        const loopValues = new Float32Array(stride * 3);
        for (let k = 0; k < 3; k++) {
          loopValues.set(slice, k * stride);
        }

        if (track.name.includes('Spine1.quaternion') && stride === 4) {
          const q = new THREE.Quaternion(slice[0], slice[1], slice[2], slice[3]);
          const breath = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.035, 0, 0));
          q.multiply(breath);
          loopValues[4] = q.x;
          loopValues[5] = q.y;
          loopValues[6] = q.z;
          loopValues[7] = q.w;
        }

        if (track instanceof THREE.QuaternionKeyframeTrack) {
          idleTracks.push(new THREE.QuaternionKeyframeTrack(track.name, loopTimes, loopValues));
        } else if (track instanceof THREE.VectorKeyframeTrack) {
          idleTracks.push(new THREE.VectorKeyframeTrack(track.name, loopTimes, loopValues));
        }
      }
      sanitized.push(new THREE.AnimationClip('Synthesized_Idle', 2.4, idleTracks));
    }
  }

  return sanitized;
}

/**
 * Hides embedded skyboxes, ocean planes, and oversized background domes inside
 * third-party environment GLBs by checking both object names, material names,
 * and bounding-box dimensions so they never occlude the main ocean sky or camera.
 */
export function hideEmbeddedEnvironmentNodes(
  root: THREE.Object3D,
  extraPattern?: string
): void {
  const basePattern =
    /sky|dome|ocean plane|oeano|acqua|chiusura|terrenochiuso|m_water|waterfoam/i;
  const extraRegex = extraPattern ? new RegExp(extraPattern, 'i') : null;
  const size = new THREE.Vector3();
  const toHide: THREE.Object3D[] = [];

  root.traverse((obj) => {
    const objName = obj.name || '';
    let shouldHide = basePattern.test(objName) || (extraRegex ? extraRegex.test(objName) : false);

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        const matName = mat?.name || '';
        if (basePattern.test(matName) || (extraRegex ? extraRegex.test(matName) : false)) {
          shouldHide = true;
          break;
        }
      }

      if (!shouldHide && mesh.geometry) {
        if (!mesh.geometry.boundingBox) {
          mesh.geometry.computeBoundingBox();
        }
        if (mesh.geometry.boundingBox) {
          mesh.geometry.boundingBox.getSize(size);
          if (Math.max(size.x, size.y, size.z) > 4500) {
            shouldHide = true;
          }
        }
      }
    }

    if (shouldHide) {
      obj.visible = false;
      toHide.push(obj);
    }
  });

  // Physically strip hidden leaf nodes with no visible descendants so Box3 & Raycaster skip them
  for (const obj of toHide) {
    if (obj === root || !obj.parent) continue;
    let hasVisibleDescendant = false;
    obj.traverse((child) => {
      if (child !== obj && child.visible && (child as THREE.Mesh).isMesh) {
        hasVisibleDescendant = true;
      }
    });
    if (!hasVisibleDescendant) {
      obj.parent.remove(obj);
    }
  }
}

export function resolveCharacterAnimationMap(
  characterId: AnyCharacterId,
  availableClips: THREE.AnimationClip[]
): Partial<Record<SemanticAnimKey, THREE.AnimationClip>> {
  const cfg = ALL_CHARACTER_ASSETS[characterId];
  const byName = new Map(availableClips.map((c) => [c.name, c]));
  const result: Partial<Record<SemanticAnimKey, THREE.AnimationClip>> = {};

  (Object.keys(cfg.animationAliases) as SemanticAnimKey[]).forEach((key) => {
    for (const candidate of cfg.animationAliases[key]) {
      const found = byName.get(candidate);
      if (found) {
        result[key] = found;
        break;
      }
    }
    if (!result[key] && availableClips.length > 0) {
      result[key] = availableClips[0];
    }
  });

  return result;
}

export async function loadOptionalGLB(
  url: string,
  characterId?: AnyCharacterId,
  priority: GLBLoadPriority = 'normal'
): Promise<LoadedGLBAsset | null> {
  const cached = glbCache.get(url);
  if (cached) {
    promoteQueuedGLB(url, priority);
    return cached;
  }

  const promise = enqueueGLBLoad(url, priority, async (): Promise<LoadedGLBAsset | null> => {
    const buffer = await fetchValidGLBBuffer(url);
    if (!buffer) {
      glbCache.delete(url);
      reportRegistry.set(url, {
        url,
        loaded: false,
        isFallback: true,
        meshCount: 0,
        boneCount: 0,
        rawClips: [],
        boundClips: {},
      });
      return null;
    }

    try {
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        loader.parse(buffer, '', resolve, reject);
      });

      let meshCount = 0;
      let boneCount = 0;
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          meshCount++;
          const vertCount = mesh.geometry?.attributes?.position?.count ?? 0;
          mesh.castShadow = vertCount < 60000;
          mesh.receiveShadow = true;
        }
        if ((obj as THREE.Bone).isBone) {
          boneCount++;
        }
      });

      const clips = sanitizeAnimationClips(gltf.animations || []);
      const rawClips = (gltf.animations || []).map((c) => c.name);
      const boundClips: Partial<Record<SemanticAnimKey, string>> = {};
      if (characterId) {
        const resolved = resolveCharacterAnimationMap(characterId, clips);
        (Object.keys(resolved) as SemanticAnimKey[]).forEach((k) => {
          if (resolved[k]) boundClips[k] = resolved[k]!.name;
        });
      }

      const report: GLBInspectionReport = {
        url,
        loaded: true,
        isFallback: false,
        meshCount,
        boneCount,
        rawClips,
        boundClips,
      };
      reportRegistry.set(url, report);

      return { gltf, clips, report };
    } catch (err) {
      console.warn('[glbLoader] Failed to parse GLB:', url, err);
      glbCache.delete(url);
      reportRegistry.set(url, {
        url,
        loaded: false,
        isFallback: true,
        meshCount: 0,
        boneCount: 0,
        rawClips: [],
        boundClips: {},
        error: err instanceof Error ? err.message : 'Parse error',
      });
      return null;
    }
  });

  glbCache.set(url, promise);
  return promise;
}

export function cloneGLBScene(scene: THREE.Object3D): THREE.Object3D {
  return SkeletonUtils.clone(scene);
}

export function cloneStaticGLB(scene: THREE.Object3D): THREE.Object3D {
  let hasSkinned = false;
  scene.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      hasSkinned = true;
    }
  });
  return hasSkinned ? SkeletonUtils.clone(scene) : scene.clone(true);
}

export function getGLBReport(url: string): GLBInspectionReport | undefined {
  return reportRegistry.get(url);
}
