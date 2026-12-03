"use client";

import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const PERIODS = ["Bulan ini", "Bulan lalu", "3 bulan terakhir"] as const;
const SORTS = ["Terbaru", "Terlama", "Nominal terbesar"] as const;

export function ShowcaseOverlays() {
  const [period, setPeriod] = useState<string>(PERIODS[0]);
  const [sort, setSort] = useState<string>(SORTS[0]);

  return (
    <TooltipProvider>
      <div className="space-y-2">
        <p className="text-sm font-medium">Dialog, Select, Dropdown, Tooltip</p>
        <div className="flex flex-wrap items-center gap-3">
          <Dialog>
            <DialogTrigger className={buttonVariants({ variant: "outline" })}>
              Buka dialog
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Contoh dialog</DialogTitle>
                <DialogDescription>
                  Dialog memakai token warna dan tipografi RUPIA.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose className={buttonVariants({ variant: "outline" })}>
                  Tutup
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Select
            value={period}
            onValueChange={(value) => setPeriod(value ?? PERIODS[0])}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Pilih periode" />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <DropdownMenu>
            <DropdownMenuTrigger
              className={buttonVariants({ variant: "outline" })}
            >
              Urutan: {sort}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuRadioGroup value={sort} onValueChange={setSort}>
                {SORTS.map((item) => (
                  <DropdownMenuRadioItem key={item} value={item}>
                    {item}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Tooltip>
            <TooltipTrigger
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Arahkan kursor
            </TooltipTrigger>
            <TooltipContent>Nominal memakai angka tabular</TooltipContent>
          </Tooltip>
        </div>
        <p className="text-sm text-muted-foreground">
          Periode terpilih: {period}
        </p>
      </div>
    </TooltipProvider>
  );
}
