"use client";

import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowLeftIcon, XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import {
  readerFooterFade,
  tripDialogVariants,
  tripDialogMotion,
  tripDialogBackdropMotion,
  type TripDialogVariant,
} from "@/components/shared/trip-dialog-variants";

export function TripDialog({
  trigger,
  title,
  titleAccessory,
  titleAction,
  headerContent,
  description,
  children,
  footer,
  className,
  variant,
  navClassName,
  headerClassName,
  bodyClassName,
  footerClassName,
  readerClassName,
  backdropClassName,
  keepMounted = false,
  open,
  onOpenChange,
  onDismissRequest,
  busy = false,
  disablePointerDismissal = false,
  initialFocus,
  finalFocus,
  mobilePresentation = "fullscreen",
  itineraryStyle = false,
  presentation = "dialog",
  headerAction,
  backLabel = "Back to itinerary",
  onBack,
  backCloses = true,
  focusTitleOnChange = false,
}: {
  trigger?: ReactElement;
  title: string;
  titleAccessory?: ReactNode;
  titleAction?: ReactNode;
  headerContent?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Detail drawers only; defaults to "reference". */
  variant?: TripDialogVariant;
  /** Extra classes for the slots TripDialog renders (nav and reader only in the detail presentation). */
  navClassName?: string;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
  readerClassName?: string;
  backdropClassName?: string;
  keepMounted?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Return false to keep the dialog open and handle the dismissal request. */
  onDismissRequest?: () => boolean;
  busy?: boolean;
  disablePointerDismissal?: boolean;
  mobilePresentation?: "fullscreen" | "sheet" | "tall-sheet";
  itineraryStyle?: boolean;
  presentation?: "dialog" | "detail";
  headerAction?: ReactNode;
  backLabel?: string;
  onBack?: () => void;
  /** False when Back changes the view inside this drawer instead of dismissing it. */
  backCloses?: boolean;
  focusTitleOnChange?: boolean;
  initialFocus?: Dialog.Popup.Props["initialFocus"];
  finalFocus?: Dialog.Popup.Props["finalFocus"];
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const afterClose = useRef<(() => void) | null>(null);
  function dismiss(callback: () => void) {
    if (busy || afterClose.current) return;
    // A caller may unmount us, so notify it only after Base UI finishes the exit.
    afterClose.current = callback;
    setClosing(true);
  }
  function requestClose() {
    if (busy || onDismissRequest?.() === false) return false;
    dismiss(() => {
      setUncontrolledOpen(false);
      onOpenChange?.(false);
    });
    return true;
  }
  const popupRef = useRef<HTMLDivElement>(null);
  // start: touch-down y; y/t/v: last move's position, time and speed (px/ms).
  const drag = useRef<{
    start: number;
    y: number;
    t: number;
    v: number;
  } | null>(null);
  function endDrag(dy: number, velocity: number) {
    const popup = popupRef.current;
    drag.current = null;
    if (!popup) return;
    popup.style.transition = "";
    // A long pull or a quick flick dismisses; anything else springs back.
    if ((dy > 120 || (dy > 24 && velocity > 0.5)) && requestClose()) {
      popup.style.transform = "translateY(100%)";
      return;
    }
    popup.style.transform = "";
  }
  // Drags start on the handle or, on detail drawers, the empty part of the Back row.
  const sheetDrag: HTMLAttributes<HTMLDivElement> = {
    onPointerDown: (e) => {
      // Reduced motion pins the transform, so the sheet could not follow the finger.
      if (
        busy ||
        disablePointerDismissal ||
        !popupRef.current ||
        (e.target as Element).closest("button, a") ||
        matchMedia("(min-width: 768px), (prefers-reduced-motion: reduce)")
          .matches
      )
        return;
      drag.current = { start: e.clientY, y: e.clientY, t: e.timeStamp, v: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
      popupRef.current.style.transition = "none";
    },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d || !popupRef.current) return;
      d.v = (e.clientY - d.y) / Math.max(1, e.timeStamp - d.t);
      d.y = e.clientY;
      d.t = e.timeStamp;
      const dy = Math.max(0, e.clientY - d.start);
      popupRef.current.style.transform = `translateY(${dy}px)`;
    },
    onPointerUp: (e) => {
      const d = drag.current;
      if (!d) return;
      // A finger that paused before lifting is not flicking.
      endDrag(e.clientY - d.start, e.timeStamp - d.t > 100 ? 0 : d.v);
    },
    onPointerCancel: () => endDrag(0, 0),
  };
  const styles =
    presentation === "detail"
      ? tripDialogVariants[variant ?? "reference"]
      : undefined;
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open && focusTitleOnChange) titleRef.current?.focus();
  }, [open, title, focusTitleOnChange]);
  const readingContent = (
    <>
      <div
        data-slot="trip-dialog-header"
        className={cn(
          styles
            ? "flex items-start justify-between gap-4 shrink-0 px-4 md:px-6 [&>div]:w-full"
            : "flex items-start justify-between gap-4 shrink-0 border-b px-4 py-4 md:p-6",
          itineraryStyle &&
            "gap-3 border-b-0 pt-5 pr-4 pb-0 pl-4 md:pt-5 md:pr-4 md:pb-0 md:pl-6 [&>div]:space-y-1 [&>div]:pt-1 [&_h2]:text-[22px] [&_h2]:leading-7 max-md:[&_h2]:text-xl [&_p]:leading-5 [&_button_svg]:size-5 [&_button_svg]:text-muted-foreground",
          mobilePresentation === "tall-sheet" && "max-md:pt-3",
          styles?.header,
          headerClassName,
        )}
      >
        <div className="min-w-0 space-y-2">
          {!headerContent && titleAccessory}
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title
              ref={titleRef}
              tabIndex={-1}
              className={
                headerContent
                  ? "sr-only"
                  : "min-w-0 break-words text-xl leading-tight font-semibold tracking-tight"
              }
            >
              {title}
            </Dialog.Title>
            {titleAction}
          </div>
          {description && (
            <Dialog.Description
              data-slot="trip-dialog-description"
              className={
                headerContent
                  ? "sr-only"
                  : "break-words text-sm leading-6 text-muted-foreground"
              }
            >
              {description}
            </Dialog.Description>
          )}
          {headerContent}
        </div>
        {presentation !== "detail" && (
          <Dialog.Close
            disabled={busy}
            render={
              <Button variant="ghost" size="icon" aria-label="Close dialog" />
            }
          >
            <XIcon aria-hidden="true" />
          </Dialog.Close>
        )}
      </div>
      <div
        data-slot="trip-dialog-body"
        className={cn(
          // 16px on phones, 24px from md. In a variable so a caller's own p-*, pt-*
          // or pb-* replaces it at every width.
          "min-h-0 overflow-y-auto overscroll-contain p-(--body-p) [--body-p:--spacing(4)] md:[--body-p:--spacing(6)] has-[>.activity-form]:pb-0 has-[>.ledger-form]:pb-0",
          !footer && "rounded-b-[inherit]",
          itineraryStyle && "pt-4 md:pt-5",
          // Full-height phone layouts: the body fills, so the footer sits at the bottom.
          mobilePresentation !== "sheet" && "max-md:flex-1",
          styles?.body,
          bodyClassName,
        )}
      >
        {children}
      </div>
    </>
  );
  return (
    <Dialog.Root
      open={!closing && (open ?? uncontrolledOpen)}
      disablePointerDismissal={disablePointerDismissal}
      onOpenChange={(next, details) => {
        if (!next) {
          if (!requestClose()) details.cancel();
        } else {
          afterClose.current = null;
          setClosing(false);
          setUncontrolledOpen(true);
          onOpenChange?.(true);
        }
      }}
      onOpenChangeComplete={(next) => {
        // A drag-close leaves its slide-out offset; a kept-mounted sheet would reopen off-screen.
        if (!next) popupRef.current?.style.removeProperty("transform");
        if (next || !afterClose.current) return;
        const callback = afterClose.current;
        afterClose.current = null;
        callback();
        setClosing(false);
      }}
    >
      {trigger && <Dialog.Trigger render={trigger} />}
      <Dialog.Portal keepMounted={keepMounted}>
        <Dialog.Backdrop
          forceRender={!!backdropClassName}
          className={cn(
            "dialog-backdrop fixed inset-0 z-50 [&[hidden]]:hidden",
            tripDialogBackdropMotion,
            backdropClassName ??
              (itineraryStyle ? "bg-black/60" : "bg-black/30"),
          )}
        />
        <Dialog.Popup
          ref={popupRef}
          initialFocus={initialFocus}
          finalFocus={finalFocus}
          data-mobile-presentation={mobilePresentation}
          data-presentation={presentation}
          className={cn(
            "trip-dialog fixed inset-0 z-50 flex h-dvh flex-col bg-card pt-[env(safe-area-inset-top,0px)] pr-[env(safe-area-inset-right,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] shadow-xl outline-none [--form-surface:var(--card)] data-[mobile-presentation=sheet]:top-auto data-[mobile-presentation=sheet]:h-auto data-[mobile-presentation=sheet]:max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] data-[mobile-presentation=sheet]:rounded-t-2xl data-[mobile-presentation=sheet]:rounded-b-none [&[hidden]]:hidden max-md:[&_[data-slot='calendar']]:w-full max-md:[&_[data-slot='calendar']]:max-w-full max-md:[&_[data-slot='calendar']]:p-0 max-md:[&_[data-slot='calendar']]:[--cell-size:40px] max-md:[&_[data-slot='calendar']_.rdp-day]:min-w-0 max-md:[&_[data-slot='calendar']_.rdp-day]:flex-1 max-md:[&_[data-slot='calendar']_.rdp-day]:aspect-auto max-md:[&_[data-slot='calendar']_button[data-day]]:h-12 max-md:[&_[data-slot='calendar']_button[data-day]]:w-full max-md:[&_[data-slot='calendar']_button[data-day]]:min-w-0 max-md:[&_[data-slot='calendar']_button[data-day]]:aspect-auto max-md:[&_[data-slot='calendar']_.rdp-month_caption]:h-12 max-md:[&_[data-slot='calendar']_.rdp-dropdown_root]:flex max-md:[&_[data-slot='calendar']_.rdp-dropdown_root]:min-h-11 max-md:[&_[data-slot='calendar']_.rdp-dropdown_root]:items-center md:inset-auto md:top-1/2 md:left-1/2 md:h-auto md:max-h-[calc(100dvh-48px)] md:w-[calc(100%-48px)] md:max-w-[672px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:p-0 md:data-[mobile-presentation=sheet]:top-1/2 md:data-[mobile-presentation=sheet]:max-h-[calc(100dvh-48px)] md:data-[mobile-presentation=sheet]:rounded-2xl",
            tripDialogMotion,
            // Detail presentation is a right-hand drawer from md up.
            presentation === "detail" &&
              "bg-background md:inset-[0_0_0_auto] md:h-dvh md:max-h-dvh md:w-[min(680px,100%)] md:max-w-none md:translate-x-0 md:translate-y-0 md:rounded-[1.5rem_0_0_1.5rem]",
            itineraryStyle &&
              "bg-background [--form-surface:var(--background)]",
            mobilePresentation === "tall-sheet" &&
              "max-md:top-[max(24px,env(safe-area-inset-top))] max-md:h-auto max-md:rounded-t-2xl max-md:pt-0",
            className,
          )}
        >
          {mobilePresentation === "tall-sheet" && (
            <div
              aria-hidden="true"
              data-slot="trip-dialog-handle"
              // Extra bottom padding widens the touch target without moving the layout.
              className="relative z-10 -mb-2 flex shrink-0 cursor-grab touch-none justify-center pt-2 pb-2 active:cursor-grabbing md:hidden"
              {...sheetDrag}
            >
              <span className="h-1 w-10 rounded-full bg-border" />
            </div>
          )}
          {presentation === "detail" && (
            <div
              {...(mobilePresentation === "tall-sheet" ? sheetDrag : {})}
              className={cn(
                "activity-detail-navigation flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-4",
                mobilePresentation === "tall-sheet" && "max-md:touch-none",
                styles?.nav,
                navClassName,
              )}
            >
              {onBack ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => (backCloses ? dismiss(onBack) : onBack())}
                >
                  <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
                  {backLabel}
                </Button>
              ) : (
                <Dialog.Close
                  disabled={busy}
                  render={<Button variant="ghost" />}
                >
                  <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
                  {backLabel}
                </Dialog.Close>
              )}
              {headerAction}
            </div>
          )}
          {presentation === "detail" ? (
            <div
              data-slot="trip-dialog-reader"
              className={cn(
                "activity-detail-reader min-h-0 flex-1 overflow-y-auto overscroll-contain",
                styles?.reader,
                footer && variant !== "expense" && readerFooterFade,
                readerClassName,
              )}
            >
              {readingContent}
            </div>
          ) : (
            readingContent
          )}
          {footer && (
            <div
              data-slot="trip-dialog-footer"
              className={cn(
                "shrink-0 rounded-b-[inherit] border-t px-4 py-4 md:px-6",
                styles?.footer,
                footerClassName,
              )}
            >
              {footer}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
