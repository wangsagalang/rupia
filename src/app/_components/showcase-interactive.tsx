import { ShowcaseControls } from "@/app/_components/showcase-controls";
import { ShowcaseOverlays } from "@/app/_components/showcase-overlays";

export function ShowcaseInteractive() {
  return (
    <div className="space-y-6">
      <ShowcaseControls />
      <ShowcaseOverlays />
    </div>
  );
}
