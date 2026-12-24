"use client";

import { useEffect, useState } from "react";

export type SoundEffectId =
  | "challengeStart"
  | "stageComplete"
  | "wellDone"
  | "levelUp"
  | "buttonTap";

export interface SoundPreferences {
  enabled: boolean;
  /** Master volume from 0.0 to 1.0 (default 0.45 — soft & pleasant) */
  volume: number;
}

const STORAGE_KEY = "scrolio_sound_prefs_v1";
const PREFS_EVENT = "scrolio:sound-prefs-changed";

const DEFAULT_PREFS: SoundPreferences = {
  enabled: true,
  volume: 0.45,
};

const COOLDOWN_MS: Record<SoundEffectId, number> = {
  challengeStart: 500,
  stageComplete: 450,
  wellDone: 1100,
  levelUp: 1200,
  buttonTap: 120,
};

function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_PREFS.volume;
  return Math.max(0, Math.min(1, Math.round(v * 100) / 100));
}

function readStoredPrefs(): SoundPreferences {
  if (typeof window === "undefined") return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<SoundPreferences>;
    return {
      enabled:
        typeof parsed.enabled === "boolean"
          ? parsed.enabled
          : DEFAULT_PREFS.enabled,
      volume:
        typeof parsed.volume === "number"
          ? clampVolume(parsed.volume)
          : DEFAULT_PREFS.volume,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function writeStoredPrefs(prefs: SoundPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: prefs }));
  } catch {
    // Ignore storage quota / privacy mode errors gracefully
  }
}

interface ToneNote {
  freq: number;
  startOffsetSec: number;
  durationSec: number;
  gain: number;
  type?: OscillatorType;
  harmonicFreq?: number;
  harmonicGain?: number;
}

/**
 * Original, warm, minimalist procedural Web Audio chimes crafted for Scrolio:
 * - Zero copyrighted samples
 * - Zero network failures
 * - Soft low-pass envelope so sounds are warm, modern, and never harsh
 */
const SOUND_RECIPES: Record<SoundEffectId, ToneNote[]> = {
  // Subtle tactile tap (~65ms) for key CTAs only
  buttonTap: [
    {
      freq: 520,
      startOffsetSec: 0,
      durationSec: 0.065,
      gain: 0.22,
      type: "sine",
    },
  ],

  // Soft digital activation chime (~280ms): E5 -> A5
  challengeStart: [
    {
      freq: 659.25,
      startOffsetSec: 0,
      durationSec: 0.16,
      gain: 0.34,
      type: "sine",
      harmonicFreq: 1318.5,
      harmonicGain: 0.06,
    },
    {
      freq: 880.0,
      startOffsetSec: 0.085,
      durationSec: 0.22,
      gain: 0.38,
      type: "sine",
      harmonicFreq: 1760.0,
      harmonicGain: 0.05,
    },
  ],

  // Pleasant subtle stage completion chime (~340ms): G5 -> B5
  stageComplete: [
    {
      freq: 783.99,
      startOffsetSec: 0,
      durationSec: 0.17,
      gain: 0.32,
      type: "sine",
      harmonicFreq: 1567.98,
      harmonicGain: 0.05,
    },
    {
      freq: 987.77,
      startOffsetSec: 0.095,
      durationSec: 0.26,
      gain: 0.36,
      type: "triangle",
    },
  ],

  // Memorable, calm 3-4 note Well Done celebration (~780ms): C5 -> E5 -> G5 -> C6
  wellDone: [
    {
      freq: 523.25,
      startOffsetSec: 0,
      durationSec: 0.22,
      gain: 0.32,
      type: "sine",
      harmonicFreq: 1046.5,
      harmonicGain: 0.06,
    },
    {
      freq: 659.25,
      startOffsetSec: 0.12,
      durationSec: 0.24,
      gain: 0.35,
      type: "sine",
      harmonicFreq: 1318.5,
      harmonicGain: 0.06,
    },
    {
      freq: 783.99,
      startOffsetSec: 0.24,
      durationSec: 0.28,
      gain: 0.36,
      type: "sine",
      harmonicFreq: 1567.98,
      harmonicGain: 0.07,
    },
    {
      freq: 1046.5,
      startOffsetSec: 0.36,
      durationSec: 0.44,
      gain: 0.4,
      type: "sine",
      harmonicFreq: 2093.0,
      harmonicGain: 0.06,
    },
  ],

  // Elegant ascending Level Up chime (~940ms): D5 -> F#5 -> A5 -> D6
  levelUp: [
    {
      freq: 587.33,
      startOffsetSec: 0,
      durationSec: 0.24,
      gain: 0.32,
      type: "sine",
      harmonicFreq: 1174.66,
      harmonicGain: 0.07,
    },
    {
      freq: 739.99,
      startOffsetSec: 0.13,
      durationSec: 0.26,
      gain: 0.35,
      type: "sine",
      harmonicFreq: 1479.98,
      harmonicGain: 0.07,
    },
    {
      freq: 880.0,
      startOffsetSec: 0.26,
      durationSec: 0.3,
      gain: 0.38,
      type: "sine",
      harmonicFreq: 1760.0,
      harmonicGain: 0.08,
    },
    {
      freq: 1174.66,
      startOffsetSec: 0.4,
      durationSec: 0.56,
      gain: 0.42,
      type: "sine",
      harmonicFreq: 2349.32,
      harmonicGain: 0.09,
    },
  ],
};

class ScrolioSoundManager {
  private ctx: AudioContext | null = null;
  private activeBusGain: GainNode | null = null;
  private lastPlayedAt = new Map<SoundEffectId, number>();
  private unlocked = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlockFromGesture(): void {
    if (this.unlocked) return;
    this.ensureContext();
  }

  public getPrefs(): SoundPreferences {
    return readStoredPrefs();
  }

  public setEnabled(enabled: boolean): SoundPreferences {
    const next = { ...readStoredPrefs(), enabled };
    writeStoredPrefs(next);
    return next;
  }

  public setVolume(volume: number): SoundPreferences {
    const next = { ...readStoredPrefs(), volume: clampVolume(volume) };
    writeStoredPrefs(next);
    return next;
  }

  public play(id: SoundEffectId, options?: { force?: boolean }): void {
    if (typeof window === "undefined") return;

    const prefs = readStoredPrefs();
    if (!prefs.enabled && !options?.force) return;
    if (prefs.volume <= 0.001) return;

    const nowMs = Date.now();
    const last = this.lastPlayedAt.get(id) ?? 0;
    if (!options?.force && nowMs - last < COOLDOWN_MS[id]) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running") {
      // Respect browser autoplay policy silently if context hasn't been unlocked yet
      return;
    }

    this.lastPlayedAt.set(id, nowMs);

    try {
      const now = ctx.currentTime;

      // Gently fade any previous non-tap chime to prevent harsh overlapping audio
      if (id !== "buttonTap" && this.activeBusGain) {
        try {
          this.activeBusGain.gain.cancelScheduledValues(now);
          this.activeBusGain.gain.setTargetAtTime(0.0001, now, 0.02);
        } catch {}
      }

      const busGain = ctx.createGain();
      const masterScale = prefs.volume * 0.55; // Calibrated soft maximum so never jarring
      busGain.gain.setValueAtTime(masterScale, now);

      // Gentle lowpass filter rounds off sharp upper harmonics for warm modern timbre
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(3400, now);

      busGain.connect(filter);
      filter.connect(ctx.destination);

      if (id !== "buttonTap") {
        this.activeBusGain = busGain;
      }

      const notes = SOUND_RECIPES[id];
      for (const note of notes) {
        const start = now + note.startOffsetSec;
        const end = start + note.durationSec;

        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = note.type || "sine";
        osc.frequency.setValueAtTime(note.freq, start);

        // Soft attack (10ms) + smooth exponential release
        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(note.gain, start + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, end);

        osc.connect(env);
        env.connect(busGain);
        osc.start(start);
        osc.stop(end + 0.02);

        if (note.harmonicFreq && note.harmonicGain) {
          const harm = ctx.createOscillator();
          const harmEnv = ctx.createGain();
          harm.type = "sine";
          harm.frequency.setValueAtTime(note.harmonicFreq, start);
          harmEnv.gain.setValueAtTime(0.0001, start);
          harmEnv.gain.linearRampToValueAtTime(note.harmonicGain, start + 0.014);
          harmEnv.gain.exponentialRampToValueAtTime(0.0001, end);
          harm.connect(harmEnv);
          harmEnv.connect(busGain);
          harm.start(start);
          harm.stop(end + 0.02);
        }
      }
    } catch {
      // Never throw UI errors if audio node scheduling fails
    }
  }
}

export const soundManager = new ScrolioSoundManager();

export function useSoundSettings() {
  const [prefs, setPrefs] = useState<SoundPreferences>(DEFAULT_PREFS);

  useEffect(() => {
    setPrefs(soundManager.getPrefs());

    function onPrefsChange(e: Event) {
      const detail = (e as CustomEvent<SoundPreferences>).detail;
      if (detail) setPrefs(detail);
    }

    function onStorage(e: StorageEvent) {
      if (e.key === STORAGE_KEY) {
        setPrefs(soundManager.getPrefs());
      }
    }

    window.addEventListener(PREFS_EVENT, onPrefsChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PREFS_EVENT, onPrefsChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return {
    enabled: prefs.enabled,
    volume: prefs.volume,
    setEnabled: (enabled: boolean) => setPrefs(soundManager.setEnabled(enabled)),
    setVolume: (volume: number) => setPrefs(soundManager.setVolume(volume)),
    playPreview: () => {
      soundManager.unlockFromGesture();
      soundManager.play("stageComplete", { force: true });
    },
  };
}
