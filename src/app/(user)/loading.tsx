import { JupiLoader } from "@/components/shared/JupiLoader";

export default function UserPagesLoading() {
  return (
    <div
      data-scrolio-route-loading="true"
      className="min-h-[65vh] w-full flex items-center justify-center px-4"
    >
      <JupiLoader size="lg" />
    </div>
  );
}
