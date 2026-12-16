"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";

import { cn } from "@/lib/utils";

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function project(initialVelocity: number, decelerationRate = 0.998) {
  return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

function SheetDragHandle({
  popupRef,
  onDismiss,
}: {
  popupRef: React.RefObject<HTMLDivElement | null>;
  onDismiss: () => void;
}) {
  const drag = React.useRef<{
    pointerId: number;
    startY: number;
    startOffset: number;
    lastY: number;
    lastT: number;
    velocity: number;
    offset: number;
  } | null>(null);

  const settle = (offset: number, velocity: number) => {
    const popup = popupRef.current;
    if (!popup) return;

    if (offset > 96 || offset + project(velocity) > 140) {
      popup.style.transition = "translate 180ms var(--ease-out-quart)";
      popup.style.translate = "0 100%";
      window.setTimeout(onDismiss, 160);
      return;
    }

    popup.style.transition = "translate 220ms var(--ease-out-quart)";
    popup.style.translate = "0 0";
    window.setTimeout(() => {
      if (popupRef.current !== popup) return;
      popup.style.transition = "";
      popup.style.translate = "";
    }, 240);
  };

  return (
    <div
      data-slot="sheet-drag-handle"
      aria-hidden="true"
      className="-mx-5 -mt-5 mb-1 flex h-8 cursor-grab touch-none items-center justify-center select-none active:cursor-grabbing"
      onPointerDown={(event) => {
        const popup = popupRef.current;
        if (!popup) return;

        const computedTranslate = getComputedStyle(popup).translate;
        const parts = computedTranslate.split(/\s+/);
        const currentOffset =
          Number.parseFloat(parts[1] ?? parts[0] ?? "0") || 0;

        popup.style.transition = "none";
        drag.current = {
          pointerId: event.pointerId,
          startY: event.clientY,
          startOffset: currentOffset,
          lastY: event.clientY,
          lastT: performance.now(),
          velocity: 0,
          offset: currentOffset,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const state = drag.current;
        const popup = popupRef.current;
        if (!state || !popup || state.pointerId !== event.pointerId) return;

        const now = performance.now();
        const raw = state.startOffset + (event.clientY - state.startY);
        const offset =
          raw <= 0 ? 0 : raw <= 160 ? raw : 160 + (raw - 160) * 0.35;
        const elapsed = Math.max(1, now - state.lastT);

        state.velocity = ((event.clientY - state.lastY) / elapsed) * 1000;
        state.lastY = event.clientY;
        state.lastT = now;
        state.offset = offset;
        popup.style.translate = `0 ${offset}px`;
      }}
      onPointerUp={(event) => {
        const state = drag.current;
        if (!state || state.pointerId !== event.pointerId) return;
        event.currentTarget.releasePointerCapture(event.pointerId);
        drag.current = null;
        settle(state.offset, state.velocity);
      }}
      onPointerCancel={() => {
        const state = drag.current;
        drag.current = null;
        if (state) settle(0, 0);
      }}
    >
      <span className="h-1 w-10 rounded-full bg-border" />
    </div>
  );
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/60 backdrop-blur-md transition-opacity duration-[var(--duration-surface)] ease-[var(--ease-out-quart)] data-ending-style:opacity-0 data-starting-style:opacity-0",
        className,
      )}
      {...props}
    />
  );
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  onDismiss,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: "top" | "right" | "bottom" | "left";
  showCloseButton?: boolean;
  onDismiss?: () => void;
}) {
  const popupRef = React.useRef<HTMLDivElement>(null);
  const sideClasses =
    side === "bottom"
      ? "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[2rem] border-t pb-[calc(1.5rem+env(safe-area-inset-bottom))] data-ending-style:translate-y-6 data-starting-style:translate-y-6"
      : side === "top"
        ? "inset-x-0 top-0 max-h-[88dvh] rounded-b-[2rem] border-b pt-[calc(1.5rem+env(safe-area-inset-top))] data-ending-style:-translate-y-6 data-starting-style:-translate-y-6"
        : side === "left"
          ? "inset-y-0 left-0 h-full w-[22rem] max-w-[calc(100vw-3rem)] rounded-r-[2rem] border-r data-ending-style:-translate-x-6 data-starting-style:-translate-x-6"
          : "inset-y-0 right-0 h-full w-[22rem] max-w-[calc(100vw-3rem)] rounded-l-[2rem] border-l data-ending-style:translate-x-6 data-starting-style:translate-x-6";

  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        ref={popupRef}
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          "fixed z-50 flex flex-col gap-4 overflow-y-auto overscroll-contain border-border/60 bg-card/95 p-5 text-card-foreground shadow-[var(--shadow-float)] backdrop-blur-2xl transition-[opacity,translate] duration-[var(--duration-surface)] ease-[var(--ease-out-quart)] data-ending-style:opacity-0 data-starting-style:opacity-0",
          sideClasses,
          className,
        )}
        {...props}
      >
        {side === "bottom" && onDismiss ? (
          <SheetDragHandle popupRef={popupRef} onDismiss={onDismiss} />
        ) : null}
        {children}
        {showCloseButton ? (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            aria-label="Tutup"
            className="absolute top-4 right-4 inline-flex size-11 items-center justify-center rounded-full bg-muted/70 text-muted-foreground transition-[color,background-color,transform] duration-[var(--duration-press)] ease-[var(--ease-press)] hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:scale-95"
          >
            <XIcon className="h-4 w-4" />
            <span className="sr-only">Tutup</span>
          </SheetPrimitive.Close>
        ) : null}
      </SheetPrimitive.Popup>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 pr-8 text-left", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        "mt-auto flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn(
        "text-[17px] leading-snug font-semibold tracking-[-0.02em] text-foreground",
        className,
      )}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-xs leading-relaxed text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
};
