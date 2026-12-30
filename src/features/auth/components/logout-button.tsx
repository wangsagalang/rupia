"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";
import { callAction } from "@/lib/call-action";

export function LogoutButton() {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label="Keluar"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          await callAction(signOutAction);
        })
      }
    >
      <LogOut className="size-4" aria-hidden />
      <span className="hidden sm:inline">Keluar</span>
    </Button>
  );
}
