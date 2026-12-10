"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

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
          <Link
            href="/login"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Masuk ulang
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
