import { JupiLoader } from "@/components/shared/JupiLoader";

export default function GlobalLoading() {
  return (
    <div data-scrolio-route-loading="true">
      <JupiLoader fullScreen size="lg" />
    </div>
  );
}
