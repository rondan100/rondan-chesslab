"use client";

export type ChessSoundType =
  | "move"
  | "capture"
  | "check"
  | "castle"
  | "promote"
  | "wrong"
  | "solved";

export interface SoundMoveLike {
  san?: string;
  captured?: string;
  promotion?: string;
  flags?: string;
}

const STORAGE_KEY = "rondan-chesslab-sound-enabled";

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.12);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // Exponentially decaying white noise for natural wooden click transient
    const env = Math.exp(-i / (ctx.sampleRate * 0.015));
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playWoodKnock(
  ctx: AudioContext,
  startTime: number,
  opts: {
    noiseFreq: number;
    noiseQ: number;
    noiseGain: number;
    bodyStartHz: number;
    bodyEndHz: number;
    bodyGain: number;
    duration: number;
  }
): void {
  // 1. Filtered transient click (piece hitting wooden board)
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(opts.noiseFreq, startTime);
  filter.Q.setValueAtTime(opts.noiseQ, startTime);

  const noiseGainNode = ctx.createGain();
  noiseGainNode.gain.setValueAtTime(opts.noiseGain, startTime);
  noiseGainNode.gain.exponentialRampToValueAtTime(0.001, startTime + opts.duration);

  noiseSrc.connect(filter);
  filter.connect(noiseGainNode);
  noiseGainNode.connect(ctx.destination);
  noiseSrc.start(startTime);
  noiseSrc.stop(startTime + opts.duration + 0.02);

  // 2. Warm low-mid wooden resonance body
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(opts.bodyStartHz, startTime);
  osc.frequency.exponentialRampToValueAtTime(opts.bodyEndHz, startTime + opts.duration);

  const bodyGainNode = ctx.createGain();
  bodyGainNode.gain.setValueAtTime(opts.bodyGain, startTime);
  bodyGainNode.gain.exponentialRampToValueAtTime(0.001, startTime + opts.duration);

  osc.connect(bodyGainNode);
  bodyGainNode.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + opts.duration + 0.02);
}

function playTone(
  ctx: AudioContext,
  startTime: number,
  freq: number,
  endFreq: number,
  duration: number,
  gainValue: number,
  type: OscillatorType = "sine"
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(gainValue, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playChessSound(type: ChessSoundType, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + 0.005;

  switch (type) {
    case "move":
      playWoodKnock(ctx, now, {
        noiseFreq: 680,
        noiseQ: 2.2,
        noiseGain: 0.34,
        bodyStartHz: 185,
        bodyEndHz: 78,
        bodyGain: 0.24,
        duration: 0.055,
      });
      break;

    case "capture":
      // Crisp sharper knock + heavier wooden slap
      playWoodKnock(ctx, now, {
        noiseFreq: 1250,
        noiseQ: 1.8,
        noiseGain: 0.48,
        bodyStartHz: 260,
        bodyEndHz: 85,
        bodyGain: 0.32,
        duration: 0.072,
      });
      playWoodKnock(ctx, now + 0.018, {
        noiseFreq: 520,
        noiseQ: 2.0,
        noiseGain: 0.22,
        bodyStartHz: 140,
        bodyEndHz: 62,
        bodyGain: 0.2,
        duration: 0.06,
      });
      break;

    case "castle":
      // King lands, then Rook lands 75ms later
      playWoodKnock(ctx, now, {
        noiseFreq: 650,
        noiseQ: 2.2,
        noiseGain: 0.32,
        bodyStartHz: 180,
        bodyEndHz: 76,
        bodyGain: 0.22,
        duration: 0.052,
      });
      playWoodKnock(ctx, now + 0.078, {
        noiseFreq: 820,
        noiseQ: 2.4,
        noiseGain: 0.3,
        bodyStartHz: 210,
        bodyEndHz: 92,
        bodyGain: 0.22,
        duration: 0.055,
      });
      break;

    case "check":
      playWoodKnock(ctx, now, {
        noiseFreq: 1050,
        noiseQ: 2.0,
        noiseGain: 0.4,
        bodyStartHz: 230,
        bodyEndHz: 90,
        bodyGain: 0.26,
        duration: 0.06,
      });
      // Subtle alert ping
      playTone(ctx, now + 0.01, 880, 840, 0.13, 0.11, "triangle");
      playTone(ctx, now + 0.015, 1320, 1280, 0.09, 0.06, "sine");
      break;

    case "promote":
      playWoodKnock(ctx, now, {
        noiseFreq: 900,
        noiseQ: 2.0,
        noiseGain: 0.36,
        bodyStartHz: 220,
        bodyEndHz: 95,
        bodyGain: 0.24,
        duration: 0.06,
      });
      playTone(ctx, now + 0.03, 523.25, 523.25, 0.11, 0.1, "triangle");
      playTone(ctx, now + 0.1, 783.99, 783.99, 0.16, 0.12, "triangle");
      break;

    case "wrong":
      playTone(ctx, now, 175, 122, 0.14, 0.14, "sawtooth");
      playTone(ctx, now + 0.04, 135, 96, 0.15, 0.1, "triangle");
      break;

    case "solved":
      playTone(ctx, now, 523.25, 523.25, 0.13, 0.09, "triangle");
      playTone(ctx, now + 0.085, 659.25, 659.25, 0.14, 0.1, "triangle");
      playTone(ctx, now + 0.17, 783.99, 783.99, 0.24, 0.12, "triangle");
      break;
  }
}

export function classifyMoveSound(move: SoundMoveLike | null | undefined): ChessSoundType {
  if (!move) return "move";
  const san = move.san || "";
  if (san.includes("+") || san.includes("#")) return "check";
  if (move.promotion || san.includes("=")) return "promote";
  if (
    san.startsWith("O-O") ||
    move.flags?.includes("k") ||
    move.flags?.includes("q")
  ) {
    return "castle";
  }
  if (move.captured || san.includes("x")) return "capture";
  return "move";
}

export function playMoveSound(move: SoundMoveLike | null | undefined, enabled = true): void {
  playChessSound(classifyMoveSound(move), enabled);
}

export function loadSoundPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === null ? true : val === "true";
  } catch {
    return true;
  }
}

export function saveSoundPreference(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
}
