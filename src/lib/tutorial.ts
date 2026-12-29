export type SimpleTutorialStepId =
  | "scroll-feed"
  | "swipe-feed"
  | "press-enter"
  | "flip-card";

export interface TutorialStepConfig {
  id: SimpleTutorialStepId;
  route: "/" | "/challenge";
  targetSelector?: string;
  commandId: string;
  commandEn: string;
  doneId: string;
  doneEn: string;
}

/**
 * Simplified 4-action hands-on onboarding tutorial (automatically returns to Discover after Step 4):
 * 1. Scroll down briefly on Discover Feed
 * 2. Hold & drag a feed card to the right to enter Challenge
 * 3. Press Enter to start Challenge
 * 4. Swipe/flip the question card to peek at the post & comments -> Done -> Return to Discover
 */
export const INTERACTIVE_TUTORIAL_STEPS: readonly TutorialStepConfig[] = [
  {
    id: "scroll-feed",
    route: "/",
    commandId: "Scroll ke bawah sebentar",
    commandEn: "Scroll down briefly",
    doneId: "Sip!",
    doneEn: "Nice!",
  },
  {
    id: "swipe-feed",
    route: "/",
    targetSelector: '[data-tour="discover-feed"]',
    commandId: "Tahan & geser feed ke kanan",
    commandEn: "Hold & swipe feed to the right",
    doneId: "Masuk tantangan!",
    doneEn: "Entering challenge!",
  },
  {
    id: "press-enter",
    route: "/challenge",
    targetSelector: '[data-tour="challenge-start-btn"]',
    commandId: "Tekan Enter untuk mulai",
    commandEn: "Press Enter to start",
    doneId: "Mulai!",
    doneEn: "Started!",
  },
  {
    id: "flip-card",
    route: "/challenge",
    targetSelector: '[data-tour="card-deck-switcher"]',
    commandId: "Geser kartu untuk melihat postingan",
    commandEn: "Swipe the card to view the post",
    doneId: "Selesai!",
    doneEn: "All done!",
  },
] as const;
