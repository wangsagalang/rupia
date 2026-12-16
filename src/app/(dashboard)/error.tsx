"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { signOutAction } from "@/features/auth/actions";

export default function DashboardSectionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[rupia:dashboard-error]", error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="font-heading">Halaman gagal dimuat</CardTitle>
          <CardDescription>
            Data keuangan tidak sempat dimuat. Coba muat ulang. Kalau masih
            gagal, masuk ulang untuk memperbarui sesi.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button type="button" onClick={reset}>
            Muat ulang
          </Button>
          <form action={signOutAction}>
            <Button type="submit" variant="outline">
              Masuk ulang
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
