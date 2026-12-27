import { JupiLoader } from "@/components/shared/JupiLoader";

export default function ChallengePageLoading() {
  return (
    <div data-scrolio-route-loading="true">
      <JupiLoader fullScreen size="lg" />
    </div>
  );
}
