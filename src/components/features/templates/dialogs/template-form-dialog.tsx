"use client";

import { useRef, useState, type ReactElement } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { FormField } from "@/components/shared/form-field";
import { LengthHint } from "@/components/shared/length-hint";
import { TripDialog } from "@/components/shared/trip-dialog";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ApiError } from "@/lib/api";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ShareReview } from "@/components/features/templates/dialogs/share-review";
import {
  TemplateScene,
  coverSky,
} from "@/components/features/templates/template-cover";
import {
  keptItems,
  nothingLeftOut,
  templateCovers,
  templateDescriptionMax,
  templateNameMax,
  type TemplateCover,
  type TemplateInput,
  useTemplatesApi,
} from "@/lib/templates";
import { cn } from "@/lib/utils";

const coverLabel = (kind: TemplateCover) =>
  templateCovers.find(([key]) => key === kind)?.[1] ?? kind;
const visibilityChoices = [
  ["private", "Only me", "Nobody else can find it."],
  [
    "public",
    "Everyone",
    "Anyone signed in can find it and use it. Your name and photo are shown.",
  ],
] as const;
// Defined once: an inline ref runs again on every render and would scroll back up on each tick.
const reveal = (el: HTMLDivElement | null) =>
  el?.scrollIntoView({ block: "nearest" });
const actionsRow =
  "flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end [&>button]:rounded-full [&>button]:px-6";

/**
 * Cover, name, description and who can see it: saves a trip as a template, and
 * edits one. Sharing a trip goes through "Check what people will see" first.
 */
export function TemplateFormDialog({
  title,
  description,
  submitLabel,
  pendingLabel,
  initialValue,
  suggested,
  onlyYou = false,
  canShare = false,
  reviewTripID,
  open,
  setOpen,
  trigger,
  pending,
  error,
  onSubmit,
  reset,
}: {
  title: string;
  description: string;
  submitLabel: string;
  pendingLabel: string;
  initialValue: TemplateInput;
  /** The cover the app suggests from the plans. */
  suggested: TemplateCover;
  /** Shows "Only you will see this template." */
  onlyYou?: boolean;
  /** Shows "Who can see it?"; otherwise the template stays as it is. */
  canShare?: boolean;
  /** The trip being saved: choosing Everyone then asks to check what people will see. */
  reviewTripID?: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  trigger?: ReactElement;
  pending: boolean;
  error: Error | null;
  onSubmit: (input: TemplateInput) => void;
  reset: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  // Set while "Choose a cover" shows: the cover picked there, not yet used.
  const [picking, setPicking] = useState<TemplateCover | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [exclude, setExclude] = useState(nothingLeftOut);
  const [stopping, setStopping] = useState(false);
  const change = useRef<HTMLButtonElement>(null);
  const blank = !value.name.trim();
  const needsReview =
    reviewTripID !== undefined && value.visibility === "public";
  const api = useTemplatesApi();
  const queryClient = useQueryClient();
  const previewKey = ["trip", reviewTripID, "template-preview"];
  const preview = useQuery({
    queryKey: previewKey,
    queryFn: ({ signal }) => api.preview(reviewTripID!, signal),
    enabled: reviewing && reviewTripID !== undefined,
  });
  // Each opening starts from the current values, however it was opened.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setValue(initialValue);
      setPicking(null);
      setReviewing(false);
      setExclude(nothingLeftOut());
      setStopping(false);
    }
  }

  function closePicker(cover?: TemplateCover) {
    if (cover) setValue({ ...value, cover });
    setPicking(null);
    // Two frames: the dialog refocuses itself one frame after the clicked button goes away.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => change.current?.focus()),
    );
  }

  function submit() {
    if (pending || blank) return;
    if (needsReview && !reviewing) {
      // Never show an earlier list: the trip may have changed since.
      queryClient.removeQueries({ queryKey: previewKey, exact: true });
      return setReviewing(true);
    }
    // Share only what the owner saw: the API leaves out anything not named.
    if (reviewing) {
      if (preview.data && !preview.isFetching)
        onSubmit({
          ...value,
          keep: keptItems(exclude, preview.data.content),
          fingerprint: preview.data.fingerprint,
        });
      return;
    }
    // Going back to "Only me" hides it from everyone: ask first.
    if (initialValue.visibility === "public" && value.visibility === "private")
      return setStopping(true);
    onSubmit(value);
  }

  return (
    <TripDialog
      title={
        picking
          ? "Choose a cover"
          : reviewing
            ? "Check what people will see"
            : title
      }
      description={
        picking
          ? "Pick the one that feels most like your trip."
          : reviewing
            ? "Untick anything you’d rather keep to yourself. Your own trip won’t change."
            : description
      }
      className={
        picking
          ? "md:max-w-[760px]"
          : reviewing
            ? "md:max-w-[568px]"
            : "md:max-w-[520px]"
      }
      mobilePresentation={reviewing ? "fullscreen" : "sheet"}
      open={open}
      busy={pending}
      trigger={trigger}
      onOpenChange={(next) => {
        if (pending) return;
        // Escape on "Choose a cover" or the check goes back to the form.
        if (!next && picking) return closePicker();
        if (!next && reviewing) return setReviewing(false);
        reset();
        setOpen(next);
      }}
      footer={
        // Keyed apart: reusing "Use this cover" as the submit button would submit mid-click.
        picking ? (
          <div key="picker" className={actionsRow}>
            <Button type="button" variant="ghost" onClick={() => closePicker()}>
              Back
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => closePicker(picking)}
            >
              Use this cover
            </Button>
          </div>
        ) : reviewing ? (
          <div key="review" className={actionsRow}>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setReviewing(false)}
            >
              Back
            </Button>
            <Button
              type="button"
              size="lg"
              // Shares only the list on screen, not one still loading.
              disabled={pending || !preview.isSuccess || preview.isFetching}
              onClick={submit}
            >
              {pending ? "Sharing…" : "Share with everyone"}
            </Button>
          </div>
        ) : (
          <div key="form" className={actionsRow}>
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                reset();
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="lg"
              form="template-form"
              disabled={pending || blank}
            >
              {pending ? pendingLabel : needsReview ? "Next" : submitLabel}
            </Button>
          </div>
        )
      }
    >
      {reviewing ? (
        <div className="space-y-5">
          {error &&
            (error instanceof ApiError && error.status === 409 ? (
              // The list reloads (see SaveTemplateDialog); ticks carry over, new items start ticked.
              <Alert ref={reveal}>
                <AlertDescription>
                  The trip changed while you were checking. Check the updated
                  list.
                </AlertDescription>
              </Alert>
            ) : (
              <TripError error={error} />
            ))}
          <ShareReview
            preview={preview.data}
            error={preview.error}
            exclude={exclude}
            setExclude={setExclude}
          />
        </div>
      ) : picking ? (
        <fieldset>
          <legend className="sr-only">Cover</legend>
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4 md:gap-x-4 md:gap-y-5">
            {templateCovers.map(([kind, label]) => {
              const on = kind === picking;
              return (
                <label
                  key={kind}
                  className="group block cursor-pointer space-y-2"
                >
                  <input
                    type="radio"
                    name="template-cover"
                    value={kind}
                    checked={on}
                    // The chosen cover takes focus when the picker opens.
                    autoFocus={on}
                    onChange={() => setPicking(kind)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      "relative block h-28 overflow-hidden rounded-[14px] outline-offset-2 group-has-[:focus-visible]:outline-2 group-has-[:focus-visible]:outline-ring",
                      on && "ring-3 ring-primary",
                    )}
                    style={{ background: coverSky(kind) }}
                  >
                    <TemplateScene kind={kind} scale={0.48} />
                  </span>
                  <span
                    className={cn(
                      "flex items-center gap-1.5 text-[15px] leading-[22px] font-medium",
                      on && "font-semibold text-primary",
                    )}
                  >
                    {on && <CheckIcon aria-hidden="true" className="size-4" />}
                    {label}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <form
          id="template-form"
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="space-y-2.5">
            <div
              aria-hidden="true"
              className="relative h-[190px] overflow-hidden rounded-2xl"
              style={{ background: coverSky(value.cover) }}
            >
              <TemplateScene kind={value.cover} scale={0.74} />
            </div>
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p id="template-cover-name" className="font-semibold">
                  {coverLabel(value.cover)}
                </p>
                <p className="text-[15px] leading-[22px] text-muted-foreground">
                  {value.cover === suggested
                    ? "Suggested from your plans"
                    : "Chosen by you"}
                </p>
              </div>
              <Button
                ref={change}
                type="button"
                variant="outline"
                className="min-h-11 rounded-full px-6"
                aria-describedby="template-cover-name"
                aria-label="Change cover"
                disabled={pending}
                onClick={() => setPicking(value.cover)}
              >
                Change
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <FormField
              id="template-name"
              label="Template name"
              required
              maxLength={templateNameMax}
              value={value.name}
              onChange={(event) =>
                setValue({ ...value, name: event.target.value })
              }
            />
            <LengthHint
              value={value.name}
              max={templateNameMax}
              label="Template name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="template-description">Description (optional)</Label>
            <textarea
              id="template-description"
              rows={3}
              maxLength={templateDescriptionMax}
              value={value.description}
              placeholder="Who is it for, what makes it good?"
              onChange={(event) =>
                setValue({ ...value, description: event.target.value })
              }
              className="w-full min-w-0 rounded-lg border border-input bg-card px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/30 disabled:opacity-50"
            />
            <LengthHint
              value={value.description}
              max={templateDescriptionMax}
              label="Description"
            />
          </div>
          {canShare ? (
            <fieldset className="space-y-3">
              <legend className="mb-3 text-[15px] font-semibold">
                Who can see it?
              </legend>
              {visibilityChoices.map(([key, label, hint]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 has-checked:border-2 has-checked:border-primary has-checked:bg-primary/5 has-checked:px-[15px] has-checked:py-[13px] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio"
                    name="template-visibility"
                    value={key}
                    checked={value.visibility === key}
                    disabled={pending}
                    onChange={() => setValue({ ...value, visibility: key })}
                    className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-[15px] leading-[22px] text-muted-foreground">
                      {hint}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          ) : (
            onlyYou && (
              <p className="flex items-center gap-2.5 text-[15px] font-medium">
                <LockSimpleIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-muted-foreground"
                />
                Only you will see this template.
              </p>
            )
          )}
          {error && <TripError error={error} />}
        </form>
      )}
      <AlertDialog
        open={stopping}
        onOpenChange={(next) => {
          if (!pending) setStopping(next);
        }}
      >
        <AlertDialogContent tripSheet>
          <AlertDialogHeader>
            <AlertDialogTitle>Stop sharing this template?</AlertDialogTitle>
            <AlertDialogDescription>
              Other people won’t find it anymore. Trips they already made stay
              theirs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">
              Keep sharing
            </AlertDialogCancel>
            <Button
              size="lg"
              variant="destructive"
              onClick={() => {
                setStopping(false);
                onSubmit(value);
              }}
            >
              Stop sharing
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TripDialog>
  );
}
