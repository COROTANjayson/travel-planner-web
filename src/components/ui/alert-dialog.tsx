"use client";

import * as React from "react";
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { cn } from "cn";

import { Button } from "@/components/ui/button";

function AlertDialog({ ...props }: AlertDialogPrimitive.Root.Props) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

function AlertDialogTrigger({ ...props }: AlertDialogPrimitive.Trigger.Props) {
  return (
    <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
  );
}

function AlertDialogPortal({ ...props }: AlertDialogPrimitive.Portal.Props) {
  return (
    <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props} />
  );
}

function AlertDialogOverlay({
  className,
  ...props
}: AlertDialogPrimitive.Backdrop.Props) {
  return (
    <AlertDialogPrimitive.Backdrop
      data-slot="alert-dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/30 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogContent({
  className,
  size = "default",
  tripSheet = false,
  ...props
}: AlertDialogPrimitive.Popup.Props & {
  size?: "default" | "sm";
  tripSheet?: boolean;
}) {
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay
        forceRender
        className={tripSheet ? "bg-black/60" : undefined}
      />
      <AlertDialogPrimitive.Popup
        data-slot="alert-dialog-content"
        data-size={size}
        className={cn(
          "group/alert-dialog-content fixed md:top-1/2 md:left-1/2 z-50 grid w-full md:-translate-x-1/2 md:-translate-y-1/2 gap-4 rounded-2xl bg-popover p-6 max-md:pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-popover-foreground ring-1 ring-foreground/10 duration-200 outline-none data-[size=default]:max-w-xs data-[size=sm]:max-w-xs data-[size=default]:sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          tripSheet &&
            "max-h-dvh gap-0 overflow-y-auto rounded-2xl bg-background p-0 pb-[env(safe-area-inset-bottom)] max-md:pb-[env(safe-area-inset-bottom)] ring-0 md:data-[size=default]:max-w-[420px] md:w-[calc(100%-48px)] max-md:inset-x-0 max-md:bottom-0 max-md:rounded-b-none max-md:data-[size=default]:max-w-none [&_[data-slot=alert-dialog-header]]:place-items-start [&_[data-slot=alert-dialog-header]]:gap-1 [&_[data-slot=alert-dialog-header]]:px-4 md:[&_[data-slot=alert-dialog-header]]:px-6 [&_[data-slot=alert-dialog-header]]:py-5 [&_[data-slot=alert-dialog-header]]:text-left [&_[data-slot=alert-dialog-title]]:text-[22px] [&_[data-slot=alert-dialog-title]]:leading-7 max-md:[&_[data-slot=alert-dialog-title]]:text-xl [&_[data-slot=alert-dialog-description]]:leading-5 [&_[data-slot=alert-dialog-description]]:text-wrap [&_[data-slot=alert-dialog-footer]]:m-0 [&_[data-slot=alert-dialog-footer]]:flex-row [&_[data-slot=alert-dialog-footer]]:gap-3 [&_[data-slot=alert-dialog-footer]]:bg-background [&_[data-slot=alert-dialog-footer]]:px-4 md:[&_[data-slot=alert-dialog-footer]]:px-6 [&_[data-slot=alert-dialog-footer]]:py-4 max-md:[&_[data-slot=alert-dialog-footer]>button]:min-w-0 max-md:[&_[data-slot=alert-dialog-footer]>button]:flex-1",
          className,
        )}
        {...props}
      />
    </AlertDialogPortal>
  );
}

function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn(
        "grid grid-rows-[auto_1fr] place-items-center gap-1.5 text-center has-data-[slot=alert-dialog-media]:grid-rows-[auto_auto_1fr] has-data-[slot=alert-dialog-media]:gap-x-4 sm:group-data-[size=default]/alert-dialog-content:place-items-start sm:group-data-[size=default]/alert-dialog-content:text-left sm:group-data-[size=default]/alert-dialog-content:has-data-[slot=alert-dialog-media]:grid-rows-[auto_1fr]",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        "-mx-6 -mb-6 flex flex-col-reverse gap-2 rounded-b-[inherit] border-t bg-card p-6 max-md:m-0 max-md:px-0 max-md:pt-4 max-md:pb-0 group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogMedia({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-media"
      className={cn(
        "mb-2 inline-flex size-10 items-center justify-center rounded-md bg-muted sm:group-data-[size=default]/alert-dialog-content:row-span-2 *:[svg:not([class*='size-'])]:size-6",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn(
        "text-lg font-semibold sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn(
        "text-sm text-balance text-muted-foreground md:text-pretty *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogAction({
  className,
  size = "lg",
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="alert-dialog-action"
      size={size}
      className={cn(className)}
      {...props}
    />
  );
}

function AlertDialogCancel({
  className,
  variant = "ghost",
  size = "default",
  ...props
}: AlertDialogPrimitive.Close.Props &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <AlertDialogPrimitive.Close
      data-slot="alert-dialog-cancel"
      className={cn(className)}
      render={<Button variant={variant} size={size} />}
      {...props}
    />
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
