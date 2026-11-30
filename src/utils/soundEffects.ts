import { SOUND_SLOTS, type SoundSlotId } from '../config/sounds';
import { useGameStore } from '../stores/useGameStore';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let compressorNode: DynamicsCompressorNode | null = null;
let seamlessNoiseBuffer: AudioBuffer | null = null;
let softClipCurve: Float32Array<ArrayBuffer> | null = null;

const sampleCache = new Map<SoundSlotId, AudioBuffer | 'none'>();
const pendingProbes = new Map<SoundSlotId, Promise<AudioBuffer | 'none'>>();

// Continuous Ambient Engine State
interface AmbientNodes {
  oceanGain: GainNode;
  wakeGain: GainNode;
  wakeFilter: BiquadFilterNode;
  oceanSource: AudioBufferSourceNode;
  wakeSource: AudioBufferSourceNode;
  usingCustomOcean: boolean;
  usingCustomWake: boolean;
}

let ambientNodes: AmbientNodes | null = null;
let lastHurtTime = 0;

function ensureMasterBus(ctx: AudioContext): GainNode {
  if (!compressorNode) {
    compressorNode = ctx.createDynamicsCompressor();
    compressorNode.threshold.value = -14;
    compressorNode.knee.value = 18;
    compressorNode.ratio.value = 5;
    compressorNode.attack.value = 0.004;
    compressorNode.release.value = 0.22;
    compressorNode.connect(ctx.destination);
  }
  if (!masterGain) {
    masterGain = ctx.createGain();
    masterGain.gain.value = useGameStore.getState().soundMuted ? 0 : 0.9;
    masterGain.connect(compressorNode);
  }
  return masterGain;
}

function getCtx(allowWhenMuted = false): AudioContext | null {
  if (!allowWhenMuted && useGameStore.getState().soundMuted) return null;
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (!audioCtx) return null;

  ensureMasterBus(audioCtx);
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getSoftClipCurve(): Float32Array<ArrayBuffer> {
  if (softClipCurve) return softClipCurve;
  const n = 256;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 2.4);
  }
  softClipCurve = curve;
  return curve;
}

function getSeamlessNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (seamlessNoiseBuffer && seamlessNoiseBuffer.sampleRate === ctx.sampleRate) {
    return seamlessNoiseBuffer;
  }
  const durationSec = 6;
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Pink-ish / brown-weighted noise
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = Math.max(-0.95, Math.min(0.95, (b0 + b1 + b2 + white * 0.06) * 1.4));
  }

  // Crossfade last 0.25s into first 0.25s for a click-free seamless loop
  const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.25), Math.floor(length / 4));
  for (let i = 0; i < fadeSamples; i++) {
    const t = i / fadeSamples;
    const head = data[i];
    const tail = data[length - fadeSamples + i];
    data[i] = head * t + tail * (1 - t);
  }

  seamlessNoiseBuffer = buffer;
  return buffer;
}

function isAudioMagicValid(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 64) return false;
  const b = new Uint8Array(buffer, 0, Math.min(16, buffer.byteLength));
  // ID3v2 MP3
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true;
  // Raw MPEG frame sync
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return true;
  // OggS
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return true;
  // RIFF (WAV)
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return true;
  // WebM / Matroska
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return true;
  // MP4 / M4A ftyp
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return true;
  return false;
}

async function fetchValidAudioBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('text/html')) return null;

    const raw = await res.arrayBuffer();
    if (!isAudioMagicValid(raw)) return null;

    return await ctx.decodeAudioData(raw.slice(0));
  } catch {
    return null;
  }
}

function probeSlot(ctx: AudioContext, slotId: SoundSlotId): Promise<AudioBuffer | 'none'> {
  const cached = sampleCache.get(slotId);
  if (cached !== undefined) return Promise.resolve(cached);

  const pending = pendingProbes.get(slotId);
  if (pending) return pending;

  const cfg = SOUND_SLOTS[slotId];
  const promise = (async (): Promise<AudioBuffer | 'none'> => {
    for (const url of cfg.candidates) {
      const decoded = await fetchValidAudioBuffer(ctx, url);
      if (decoded) {
        sampleCache.set(slotId, decoded);
        pendingProbes.delete(slotId);
        return decoded;
      }
    }
    sampleCache.set(slotId, 'none');
    pendingProbes.delete(slotId);
    return 'none';
  })();

  pendingProbes.set(slotId, promise);
  return promise;
}

function playSampleOrFallback(
  slotId: SoundSlotId,
  volumeMul: number,
  fallback: (ctx: AudioContext, bus: AudioNode) => void
) {
  const ctx = getCtx();
  if (!ctx || !masterGain) return;

  const cached = sampleCache.get(slotId);
  if (cached && cached !== 'none') {
    const src = ctx.createBufferSource();
    src.buffer = cached;
    src.playbackRate.value = 0.93 + Math.random() * 0.14;
    const gain = ctx.createGain();
    gain.gain.value = SOUND_SLOTS[slotId].defaultVolume * volumeMul;
    src.connect(gain);
    gain.connect(masterGain);
    src.start();
    return;
  }

  if (cached === undefined) {
    void probeSlot(ctx, slotId);
  }
  fallback(ctx, masterGain);
}

function playNoiseBurst(
  ctx: AudioContext,
  bus: AudioNode,
  duration: number,
  filterType: BiquadFilterType,
  freqStart: number,
  freqEnd: number,
  q: number,
  gainPeak: number,
  delay = 0
) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp((-i / length) * 3.8);
  }

  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(Math.max(20, freqStart), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.0001, gainPeak), t0);
  gain.gain.exponentialRampToValueAtTime(0.0005, t0 + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(bus);
  src.start(t0);
}

function playTone(
  ctx: AudioContext,
  bus: AudioNode,
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  delay = 0
) {
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.0001, gainPeak), t0);
  gain.gain.exponentialRampToValueAtTime(0.0005, t0 + duration);

  osc.connect(gain);
  gain.connect(bus);
  osc.start(t0);
  osc.stop(t0 + duration + 0.03);
}

function createProceduralOceanSource(
  ctx: AudioContext,
  bus: AudioNode
): { source: AudioBufferSourceNode; gain: GainNode } {
  const noiseBuf = getSeamlessNoiseBuffer(ctx);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;

  // Branch 1: Rolling ocean swell (lowpass modulated by 0.13 Hz LFO)
  const swellFilter = ctx.createBiquadFilter();
  swellFilter.type = 'lowpass';
  swellFilter.frequency.value = 340;
  swellFilter.Q.value = 0.85;

  const swellGain = ctx.createGain();
  swellGain.gain.value = 0.65;

  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.13;
  const lfoFilterDepth = ctx.createGain();
  lfoFilterDepth.gain.value = 180;
  const lfoGainDepth = ctx.createGain();
  lfoGainDepth.gain.value = 0.25;
  lfo.connect(lfoFilterDepth);
  lfoFilterDepth.connect(swellFilter.frequency);
  lfo.connect(lfoGainDepth);
  lfoGainDepth.connect(swellGain.gain);

  // Branch 2: Coastal surf & sea breeze
  const surfFilter = ctx.createBiquadFilter();
  surfFilter.type = 'bandpass';
  surfFilter.frequency.value = 900;
  surfFilter.Q.value = 0.7;
  const surfGain = ctx.createGain();
  surfGain.gain.value = 0.28;

  const outGain = ctx.createGain();
  outGain.gain.value = 0;

  src.connect(swellFilter);
  swellFilter.connect(swellGain);
  swellGain.connect(outGain);

  src.connect(surfFilter);
  surfFilter.connect(surfGain);
  surfGain.connect(outGain);

  outGain.connect(bus);
  src.start();
  lfo.start();

  return { source: src, gain: outGain };
}

function ensureAmbientNodes(ctx: AudioContext): AmbientNodes | null {
  if (ambientNodes) return ambientNodes;
  if (!masterGain) return null;

  const oceanSample = sampleCache.get('ocean_waves');
  const wakeSample = sampleCache.get('ship_wake');

  let oceanSource: AudioBufferSourceNode;
  let oceanGain: GainNode;
  let usingCustomOcean = false;

  if (oceanSample && oceanSample !== 'none') {
    usingCustomOcean = true;
    oceanSource = ctx.createBufferSource();
    oceanSource.buffer = oceanSample;
    oceanSource.loop = true;
    oceanGain = ctx.createGain();
    oceanGain.gain.value = 0;
    oceanSource.connect(oceanGain);
    oceanGain.connect(masterGain);
    oceanSource.start();
  } else {
    const proc = createProceduralOceanSource(ctx, masterGain);
    oceanSource = proc.source;
    oceanGain = proc.gain;
  }

  let wakeSource: AudioBufferSourceNode;
  let wakeFilter: BiquadFilterNode;
  let wakeGain: GainNode;
  let usingCustomWake = false;

  if (wakeSample && wakeSample !== 'none') {
    usingCustomWake = true;
    wakeSource = ctx.createBufferSource();
    wakeSource.buffer = wakeSample;
    wakeSource.loop = true;
    wakeFilter = ctx.createBiquadFilter();
    wakeFilter.type = 'lowpass';
    wakeFilter.frequency.value = 4000;
    wakeGain = ctx.createGain();
    wakeGain.gain.value = 0;
    wakeSource.connect(wakeFilter);
    wakeFilter.connect(wakeGain);
    wakeGain.connect(masterGain);
    wakeSource.start();
  } else {
    wakeSource = ctx.createBufferSource();
    wakeSource.buffer = getSeamlessNoiseBuffer(ctx);
    wakeSource.loop = true;
    wakeFilter = ctx.createBiquadFilter();
    wakeFilter.type = 'bandpass';
    wakeFilter.frequency.value = 340;
    wakeFilter.Q.value = 0.65;
    wakeGain = ctx.createGain();
    wakeGain.gain.value = 0;
    wakeSource.connect(wakeFilter);
    wakeFilter.connect(wakeGain);
    wakeGain.connect(masterGain);
    wakeSource.start();
  }

  ambientNodes = {
    oceanGain,
    wakeGain,
    wakeFilter,
    oceanSource,
    wakeSource,
    usingCustomOcean,
    usingCustomWake,
  };
  return ambientNodes;
}

export interface AmbientSoundParams {
  active: boolean;
  indoors: boolean;
  sailing: boolean;
  speedNorm: number; // 0..1
  muted: boolean;
}

let manifestLoaded = false;

export const sfx = {
  /**
   * Unlocks Web Audio on the first user gesture and probes only custom sound slots
   * declared in /sounds/manifest.json (eliminating 48 unused 404 probes on startup).
   */
  unlock() {
    const ctx = getCtx(true);
    if (!ctx || manifestLoaded) return;
    manifestLoaded = true;

    const allSlots: SoundSlotId[] = [
      'ocean_waves',
      'ship_wake',
      'ship_creak',
      'cannon_fire',
      'wood_hit',
      'water_splash',
      'death_1',
      'death_2',
      'death_3',
      'hurt_grunt',
      'cutlass_slash',
      'cutlass_hit',
      'pistol_shot',
      'sail_change',
      'anchor_drop',
      'loot_chime',
    ];

    fetch('/sounds/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { probeAll?: boolean; customFiles?: string[] } | null) => {
        if (!data) {
          for (const id of allSlots) sampleCache.set(id, 'none');
          return;
        }
        const customSet = new Set(data.customFiles ?? []);
        for (const id of allSlots) {
          const candidates = SOUND_SLOTS[id].candidates;
          if (data.probeAll || candidates.some((c) => customSet.has(c))) {
            void probeSlot(ctx, id);
          } else {
            sampleCache.set(id, 'none');
          }
        }
      })
      .catch(() => {
        for (const id of allSlots) sampleCache.set(id, 'none');
      });
  },

  /**
   * Smoothly updates continuous ocean waves and speed-reactive bow-wake loops.
   */
  updateAmbient(params: AmbientSoundParams) {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    masterGain.gain.setTargetAtTime(params.muted ? 0 : 0.9, now, 0.08);

    if (audioCtx.state !== 'running') return;
    const nodes = ensureAmbientNodes(audioCtx);
    if (!nodes) return;

    // Hot-swap to custom ocean/wake samples if they finish loading after initial creation
    const oceanSample = sampleCache.get('ocean_waves');
    if (!nodes.usingCustomOcean && oceanSample && oceanSample !== 'none') {
      try {
        nodes.oceanSource.stop();
      } catch {
        // ignore
      }
      const nextSrc = audioCtx.createBufferSource();
      nextSrc.buffer = oceanSample;
      nextSrc.loop = true;
      nextSrc.connect(nodes.oceanGain);
      nextSrc.start();
      nodes.oceanSource = nextSrc;
      nodes.usingCustomOcean = true;
    }

    const wakeSample = sampleCache.get('ship_wake');
    if (!nodes.usingCustomWake && wakeSample && wakeSample !== 'none') {
      try {
        nodes.wakeSource.stop();
      } catch {
        // ignore
      }
      const nextSrc = audioCtx.createBufferSource();
      nextSrc.buffer = wakeSample;
      nextSrc.loop = true;
      nextSrc.connect(nodes.wakeFilter);
      nextSrc.start();
      nodes.wakeSource = nextSrc;
      nodes.usingCustomWake = true;
    }

    const baseOcean = nodes.usingCustomOcean ? SOUND_SLOTS.ocean_waves.defaultVolume : 0.16;
    const oceanTarget = !params.active || params.muted
      ? 0
      : params.indoors
      ? baseOcean * 0.22
      : baseOcean;
    nodes.oceanGain.gain.setTargetAtTime(oceanTarget, now, 0.35);

    const clampedSpd = Math.max(0, Math.min(1, params.speedNorm));
    const wakeMax = nodes.usingCustomWake ? SOUND_SLOTS.ship_wake.defaultVolume : 0.11;
    const wakeTarget =
      !params.active || params.muted || !params.sailing ? 0 : wakeMax * clampedSpd;
    nodes.wakeGain.gain.setTargetAtTime(wakeTarget, now, 0.25);

    const wakeHz = nodes.usingCustomWake ? 4200 : 340 + clampedSpd * 1110;
    nodes.wakeFilter.frequency.setTargetAtTime(wakeHz, now, 0.25);
  },

  cannonFire(distanceMeters = 0) {
    const distAtten = Math.max(0.16, 1 - distanceMeters / 220);
    playSampleOrFallback('cannon_fire', distAtten, (ctx, bus) => {
      const t0 = ctx.currentTime;

      // (a) Waveshaped sub-bass punch
      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(115, t0);
      subOsc.frequency.exponentialRampToValueAtTime(25, t0 + 0.55);

      const shaper = ctx.createWaveShaper();
      shaper.curve = getSoftClipCurve();

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.45 * distAtten, t0);
      subGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);

      subOsc.connect(shaper);
      shaper.connect(subGain);
      subGain.connect(bus);
      subOsc.start(t0);
      subOsc.stop(t0 + 0.58);

      // (b) Crisp gunpowder crack
      playNoiseBurst(ctx, bus, 0.065, 'highpass', 2600, 1200, 0.8, 0.32 * distAtten);
      // (c) Low-mid broadside roar
      playNoiseBurst(ctx, bus, 0.75, 'lowpass', 420, 140, 0.9, 0.42 * distAtten);
      // (d) Delayed open-water echo rumble
      playNoiseBurst(ctx, bus, 1.0, 'lowpass', 180, 75, 0.7, 0.22 * distAtten, 0.09);
    });
  },

  shipCreak() {
    playSampleOrFallback('ship_creak', 1, (ctx, bus) => {
      const baseHz = 78 + Math.random() * 50;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 3.6;
      filter.connect(bus);

      for (let i = 0; i < 3; i++) {
        const delay = i * 0.14;
        playTone(
          ctx,
          filter,
          baseHz + i * 9,
          baseHz - 14 + i * 4,
          0.16,
          'sawtooth',
          0.09,
          delay
        );
      }
    });
  },

  waterSplash() {
    playSampleOrFallback('water_splash', 1, (ctx, bus) => {
      playTone(ctx, bus, 150, 68, 0.18, 'sine', 0.18);
      playNoiseBurst(ctx, bus, 0.55, 'bandpass', 1800, 520, 0.75, 0.24, 0.02);
    });
  },

  woodHit() {
    playSampleOrFallback('wood_hit', 1, (ctx, bus) => {
      // Heavy hull thud
      playTone(ctx, bus, 195, 48, 0.22, 'sawtooth', 0.24);
      // 3 staggered timber-splinter cracks
      playNoiseBurst(ctx, bus, 0.09, 'bandpass', 1550, 720, 1.4, 0.25, 0);
      playNoiseBurst(ctx, bus, 0.11, 'bandpass', 2100, 900, 1.6, 0.22, 0.028);
      playNoiseBurst(ctx, bus, 0.12, 'bandpass', 2400, 820, 1.5, 0.18, 0.064);
    });
  },

  deathCry() {
    const ctx = getCtx();
    if (!ctx || !masterGain) return;

    const loadedVariants = (['death_1', 'death_2', 'death_3'] as SoundSlotId[]).filter((id) => {
      const c = sampleCache.get(id);
      return c && c !== 'none';
    });

    if (loadedVariants.length > 0) {
      const pick = loadedVariants[Math.floor(Math.random() * loadedVariants.length)];
      const buf = sampleCache.get(pick) as AudioBuffer;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 0.93 + Math.random() * 0.14;
      const gain = ctx.createGain();
      gain.gain.value = SOUND_SLOTS[pick].defaultVolume;
      src.connect(gain);
      gain.connect(masterGain);
      src.start();
      return;
    }

    // Probe all 3 variants in background if not yet probed
    for (const id of ['death_1', 'death_2', 'death_3'] as SoundSlotId[]) {
      if (sampleCache.get(id) === undefined) {
        void probeSlot(ctx, id);
      }
    }

    // Formant-filtered pirate/soldier death groan + body thud
    const t0 = ctx.currentTime;
    const dur = 0.58;
    const startPitch = 180 + Math.random() * 35;
    const endPitch = 75 + Math.random() * 20;

    const voiceOsc = ctx.createOscillator();
    voiceOsc.type = 'sawtooth';
    voiceOsc.frequency.setValueAtTime(startPitch, t0);
    voiceOsc.frequency.exponentialRampToValueAtTime(endPitch, t0 + dur);

    // 5.5 Hz vocal vibrato
    const vibrato = ctx.createOscillator();
    vibrato.type = 'sine';
    vibrato.frequency.value = 5.5;
    const vibGain = ctx.createGain();
    vibGain.gain.value = 6.5;
    vibrato.connect(vibGain);
    vibGain.connect(voiceOsc.frequency);

    // Dual vocal-tract bandpass formants (F1 & F2)
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 4.5;
    f1.frequency.setValueAtTime(680, t0);
    f1.frequency.exponentialRampToValueAtTime(410, t0 + dur);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 4.5;
    f2.frequency.setValueAtTime(1180, t0);
    f2.frequency.exponentialRampToValueAtTime(820, t0 + dur);

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.001, t0);
    voiceGain.gain.linearRampToValueAtTime(0.24, t0 + 0.05);
    voiceGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    voiceOsc.connect(f1);
    voiceOsc.connect(f2);
    f1.connect(voiceGain);
    f2.connect(voiceGain);
    voiceGain.connect(masterGain);

    voiceOsc.start(t0);
    vibrato.start(t0);
    voiceOsc.stop(t0 + dur + 0.03);
    vibrato.stop(t0 + dur + 0.03);

    // Breath aspiration + deck body-thud
    playNoiseBurst(ctx, masterGain, 0.38, 'bandpass', 950, 420, 1.2, 0.12, 0.02);
    playTone(ctx, masterGain, 92, 36, 0.16, 'sine', 0.22, 0.18);
  },

  hurtGrunt() {
    const nowMs = performance.now();
    if (nowMs - lastHurtTime < 450) return;
    lastHurtTime = nowMs;

    playSampleOrFallback('hurt_grunt', 1, (ctx, bus) => {
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = 620;
      f1.Q.value = 3.8;
      f1.connect(bus);
      playTone(ctx, f1, 190, 125, 0.18, 'sawtooth', 0.22);
    });
  },

  cutlassSlash() {
    playSampleOrFallback('cutlass_slash', 1, (ctx, bus) => {
      playNoiseBurst(ctx, bus, 0.14, 'bandpass', 2600, 900, 1.1, 0.15);
      playTone(ctx, bus, 640, 260, 0.12, 'sine', 0.09);
    });
  },

  cutlassHit() {
    playSampleOrFallback('cutlass_hit', 1, (ctx, bus) => {
      playTone(ctx, bus, 980, 340, 0.14, 'square', 0.14);
      playNoiseBurst(ctx, bus, 0.13, 'bandpass', 1800, 750, 1.2, 0.16);
    });
  },

  pistolShot() {
    playSampleOrFallback('pistol_shot', 1, (ctx, bus) => {
      playTone(ctx, bus, 340, 52, 0.18, 'sawtooth', 0.26);
      playNoiseBurst(ctx, bus, 0.24, 'lowpass', 2400, 480, 0.8, 0.3);
    });
  },

  lootChime() {
    playSampleOrFallback('loot_chime', 1, (ctx, bus) => {
      playTone(ctx, bus, 587, 587, 0.12, 'triangle', 0.14, 0);
      playTone(ctx, bus, 880, 880, 0.18, 'triangle', 0.15, 0.08);
      playTone(ctx, bus, 1174, 1174, 0.24, 'triangle', 0.14, 0.16);
    });
  },

  sailChange() {
    playSampleOrFallback('sail_change', 1, (ctx, bus) => {
      playNoiseBurst(ctx, bus, 0.28, 'lowpass', 950, 320, 0.9, 0.13);
    });
  },

  anchorDrop() {
    playSampleOrFallback('anchor_drop', 1, (ctx, bus) => {
      playTone(ctx, bus, 180, 75, 0.3, 'square', 0.12);
      playNoiseBurst(ctx, bus, 0.38, 'lowpass', 720, 220, 0.8, 0.18, 0.05);
    });
  },
};
