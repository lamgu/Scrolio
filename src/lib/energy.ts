import { z } from "zod";

export interface EnergySystemConfig {
  maxEnergy: number;
  challengeCost: number;
  recoveryIntervalMinutes: number;
}

export const DEFAULT_ENERGY_CONFIG: EnergySystemConfig = {
  maxEnergy: 5,
  challengeCost: 1,
  recoveryIntervalMinutes: 180, // 3 hours per energy
};

export const energyConfigSchema = z.object({
  maxEnergy: z.coerce.number().int().min(1).max(20),
  challengeCost: z.coerce.number().int().min(1).max(10),
  recoveryIntervalMinutes: z.coerce.number().int().min(1).max(1440),
});

export type EnergyTransactionType =
  | "challenge_consumption"
  | "recovery"
  | "refund"
  | "admin_adjustment";

export interface UserEnergyState {
  userId: string;
  currentEnergy: number;
  maxEnergy: number;
  challengeCost: number;
  recoveryIntervalMinutes: number;
  lastRecoveryAt: string;
  nextRecoveryAt: string | null;
  secondsUntilNextRecovery: number;
  serverTime: string;
}

export interface EnergyTransactionRecord {
  id: string;
  userId: string;
  challengeSessionId: string | null;
  transactionType: EnergyTransactionType;
  energyAmount: number;
  reason: string;
  createdAt: string;
}

/**
 * Pure server-time energy recovery calculator.
 * Never exceeds maxEnergy; stops regeneration cleanly when full; preserves remainder time.
 */
export function calculateEnergyRecovery(input: {
  currentEnergy: number;
  maxEnergy: number;
  lastRecoveryAt: string;
  recoveryIntervalMinutes: number;
  nowMs?: number;
}): {
  nextEnergy: number;
  recoveredUnits: number;
  nextLastRecoveryAt: string;
  nextRecoveryAt: string | null;
  secondsUntilNextRecovery: number;
} {
  const nowMs = input.nowMs ?? Date.now();
  const maxEnergy = Math.max(1, Math.round(input.maxEnergy));
  const clampedCurrent = Math.max(0, Math.min(maxEnergy, Math.round(input.currentEnergy)));
  const intervalMs = Math.max(60_000, Math.round(input.recoveryIntervalMinutes) * 60_000);

  if (clampedCurrent >= maxEnergy) {
    return {
      nextEnergy: maxEnergy,
      recoveredUnits: 0,
      nextLastRecoveryAt: new Date(nowMs).toISOString(),
      nextRecoveryAt: null,
      secondsUntilNextRecovery: 0,
    };
  }

  const parsedLast = Date.parse(input.lastRecoveryAt);
  const lastMs = Number.isFinite(parsedLast) ? Math.min(parsedLast, nowMs) : nowMs;
  const elapsedMs = Math.max(0, nowMs - lastMs);
  const possibleUnits = Math.floor(elapsedMs / intervalMs);
  const missingUnits = maxEnergy - clampedCurrent;
  const recoveredUnits = Math.min(possibleUnits, missingUnits);
  const nextEnergy = clampedCurrent + recoveredUnits;

  if (nextEnergy >= maxEnergy) {
    return {
      nextEnergy: maxEnergy,
      recoveredUnits,
      nextLastRecoveryAt: new Date(nowMs).toISOString(),
      nextRecoveryAt: null,
      secondsUntilNextRecovery: 0,
    };
  }

  const advancedLastMs = lastMs + recoveredUnits * intervalMs;
  const nextRecoveryMs = advancedLastMs + intervalMs;
  const secondsUntilNextRecovery = Math.max(
    1,
    Math.ceil((nextRecoveryMs - nowMs) / 1000)
  );

  return {
    nextEnergy,
    recoveredUnits,
    nextLastRecoveryAt: new Date(advancedLastMs).toISOString(),
    nextRecoveryAt: new Date(nextRecoveryMs).toISOString(),
    secondsUntilNextRecovery,
  };
}

export function formatCountdownHHMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
