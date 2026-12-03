"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const;

export function ShowcaseControls() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-medium">
          Tombol (klik untuk memunculkan toast)
        </p>
        <div className="flex flex-wrap gap-2">
          {VARIANTS.map((variant) => (
            <Button
              key={variant}
              type="button"
              variant={variant}
              onClick={() => toast(`Varian tombol: ${variant}`)}
            >
              {variant}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Toast</p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => toast.success("Contoh notifikasi berhasil")}
          >
            Sukses
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => toast.error("Contoh notifikasi galat")}
          >
            Galat
          </Button>
        </div>
      </div>
    </div>
  );
}
