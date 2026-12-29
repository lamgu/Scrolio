import type { ChallengeAnswers } from "@/lib/challenge-config";

export const TUTORIAL_CHALLENGE_STATE_EVENT = "scrolio:tutorial-challenge-state";
export const TUTORIAL_SYNC_PHASE_EVENT = "scrolio:tutorial-sync-phase";
export const TUTORIAL_FEED_SWIPED_EVENT = "scrolio:tutorial-feed-swiped";
export const TUTORIAL_CARD_FLIPPED_EVENT = "scrolio:tutorial-card-flipped";

export type TutorialChallengePhase =
  | "ready"
  | "starting"
  | "stage1"
  | "stage2"
  | "stage3"
  | "submitting"
  | "completed";

export type TutorialRecorderState = "idle" | "recording" | "paused";

export interface TutorialChallengeSnapshot {
  tutorialMode: boolean;
  phase: TutorialChallengePhase;
  selectedLevel: string;
  levelChanged: boolean;
  stage1Question: 1 | 2;
  stage2Question: 1 | 2;
  answers: ChallengeAnswers;
  recorderState: TutorialRecorderState;
  hasRecording: boolean;
  micMenuOpen: boolean;
  previewInteracted: boolean;
  continueAttemptedInTutorial: boolean;
}

export interface TutorialSyncCommand {
  phase?: "ready" | "stage1" | "stage2" | "stage3";
  question?: 1 | 2;
  clearRecording?: boolean;
}

declare global {
  interface Window {
    __scrolioTutorialActive?: boolean;
  }
}

export function setTutorialOverlayActive(active: boolean): void {
  if (typeof window === "undefined") return;
  window.__scrolioTutorialActive = active;
}

export function isTutorialOverlayActive(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.__scrolioTutorialActive);
}

export function emitTutorialChallengeState(
  snapshot: TutorialChallengeSnapshot
): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<TutorialChallengeSnapshot>(TUTORIAL_CHALLENGE_STATE_EVENT, {
      detail: snapshot,
    })
  );
}

export function emitTutorialSyncPhase(command: TutorialSyncCommand): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<TutorialSyncCommand>(TUTORIAL_SYNC_PHASE_EVENT, {
      detail: command,
    })
  );
}

export function emitTutorialFeedSwiped(challengeId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ challengeId: string }>(TUTORIAL_FEED_SWIPED_EVENT, {
      detail: { challengeId },
    })
  );
}

export function emitTutorialCardFlipped(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(TUTORIAL_CARD_FLIPPED_EVENT));
}
