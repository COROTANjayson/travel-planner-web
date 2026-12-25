"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Temporal } from "@js-temporal/polyfill";
import {
  ArrowLeftIcon,
  DotsThreeIcon,
  GlobeHemisphereWestIcon,
  LockSimpleIcon,
  MapPinIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { TemplateFormDialog } from "@/components/features/templates/dialogs/template-form-dialog";
import { TemplateFacts } from "@/components/features/templates/template-card";
import {
  AuthorPhoto,
  TemplateScene,
  authorName,
  coverSky,
} from "@/components/features/templates/template-cover";
import {
  ClosingBanner,
  startFromTemplateHref,
} from "@/components/features/templates/template-dates";
import { DayView, Glance } from "@/components/features/templates/template-day";
import {
  CostPanel,
  PrepPanel,
} from "@/components/features/templates/template-panels";
import { TripDialog } from "@/components/shared/trip-dialog";
import { TripError, TripLoading } from "@/components/shared/trip-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ApiError } from "@/lib/api";
import {
  mainPlan,
  suggestCover,
  templateCover,
  templateDays,
  templateKey,
  templatesKey,
  todayIn,
  useTemplatesApi,
  type TemplateInput,
  type TripTemplate,
} from "@/lib/templates";

const TripMap = dynamic(
  () => import("@/components/features/itinerary/trip-map"),
  { ssr: false, loading: () => <p role="status">Loading map…</p> },
);

export function TemplateNotFound() {
  return (
    <div className="surface space-y-4 rounded-xl border border-border bg-card p-6">
      <h1 className="page-title text-3xl font-[650] leading-[1.2] tracking-[-0.03em]">
        Template not found
      </h1>
      <p className="text-muted-foreground">This template is unavailable.</p>
      <Button
        className="min-h-11"
        variant="outline"
        render={<Link href="/templates" />}
        nativeButton={false}
      >
        Back to templates
      </Button>
    </div>
  );
}

export function TemplateDetail({ id }: { id: number }) {
  const api = useTemplatesApi();
  const template = useQuery({
    queryKey: templateKey(id),
    queryFn: ({ signal }) => api.get(id, signal),
    retry: false,
  });
  if (template.error instanceof ApiError && template.error.status === 404)
    return <TemplateNotFound />;
  if (!template.data)
    return template.isError ? (
      <TripError
        error={template.error}
        retry={() => void template.refetch()}
        pending={template.isFetching}
      />
    ) : (
      <TripLoading />
    );
  return <Loaded template={template.data} />;
}

function Loaded({ template: t }: { template: TripTemplate }) {
  const today = todayIn(t.time_zone);
  const [day, setDay] = useState(0);
  const [leave, setLeave] = useState(() =>
    Temporal.PlainDate.from(today).add({ days: 14 }).toString(),
  );
  const [mapOpen, setMapOpen] = useState(false);
  const days = useMemo(() => templateDays(t), [t]);
  const kind = templateCover(t);
  const href = startFromTemplateHref(t.id, leave);

  const select = (next: number) => {
    setDay(next);
    document
      .getElementById("template-day-heading")
      ?.focus({ preventScroll: true });
  };
  // Each day's main plan, numbered by its day: choosing a pin shows that day.
  const stops = useMemo(
    () =>
      days.flatMap((plans, i) => {
        const main = mainPlan(plans);
        return main?.place
          ? [
              {
                id: main.ref,
                title: main.title,
                place: main.place,
                number: i + 1,
                onPick: () => {
                  setDay(i);
                  setMapOpen(false);
                },
              },
            ]
          : [];
      }),
    [days],
  );

  return (
    <article className="template-detail mx-auto w-full max-w-[1108px] space-y-[72px] md:space-y-10">
      <div className="space-y-2">
        <div
          className="sticky top-0 z-30 -mx-5 flex items-center gap-1 pt-[env(safe-area-inset-top,0px)] pr-3 pl-2 md:hidden"
          style={{ background: coverSky(kind) }}
        >
          <Button
            variant="ghost"
            className="size-12 hover:bg-black/5"
            aria-label="Back to templates"
            render={<Link href="/templates" />}
            nativeButton={false}
          >
            <ArrowLeftIcon aria-hidden="true" className="size-5" />
          </Button>
          <span className="flex-1 text-[15px] leading-[22px] font-semibold">
            Templates
          </span>
          {t.is_mine && <OwnerMenu template={t} />}
        </div>
        <Button
          variant="ghost"
          className="-ml-3 h-11 text-muted-foreground max-md:hidden"
          render={<Link href="/templates" />}
          nativeButton={false}
        >
          <ArrowLeftIcon aria-hidden="true" />
          Back to templates
        </Button>
        <header
          className="relative -mx-5 -mt-2 overflow-hidden px-5 pt-4 pb-[184px] md:mx-0 md:mt-0 md:rounded-3xl md:px-8 md:pt-7 md:pb-8"
          style={{ background: coverSky(kind) }}
        >
          <TemplateScene
            kind={kind}
            scale={0.92}
            className="md:max-xl:hidden"
          />
          {/* Smaller on narrow desktops, so the drawing stays clear of the text. */}
          <TemplateScene
            kind={kind}
            scale={0.6}
            className="max-md:hidden xl:hidden"
          />
          {t.is_mine && (
            <span className="absolute top-5 right-5 max-md:hidden">
              <OwnerMenu template={t} />
            </span>
          )}
          <div className="relative flex max-w-[560px] flex-col gap-5 md:max-w-[600px] md:gap-3">
            <div className="flex items-center justify-between gap-3">
              {t.is_mine ? (
                <p className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-[13px] leading-[18px] font-semibold">
                  {t.visibility === "public" ? (
                    <GlobeHemisphereWestIcon
                      aria-hidden="true"
                      className="size-4"
                    />
                  ) : (
                    <LockSimpleIcon aria-hidden="true" className="size-4" />
                  )}
                  {t.visibility === "public"
                    ? "Public template"
                    : "Private template · only you can see it"}
                </p>
              ) : (
                <p className="flex items-center gap-3 text-[15px] leading-[22px]">
                  <AuthorPhoto
                    author={t.author}
                    className="size-9 md:size-10"
                  />
                  <span className="[overflow-wrap:anywhere]">
                    Shared by{" "}
                    <span className="font-semibold">{authorName(t)}</span>
                  </span>
                </p>
              )}
            </div>
            <h1 className="max-w-[310px] text-[34px] leading-10 font-semibold tracking-[-0.03em] text-balance [overflow-wrap:anywhere] md:max-w-[560px] md:text-4xl md:leading-[42px]">
              {t.name}
            </h1>
            {t.description && (
              <p className="text-base leading-[25px] whitespace-pre-line [overflow-wrap:anywhere]">
                {t.description}
              </p>
            )}
            <TemplateFacts
              template={t}
              withCost
              planned
              className="text-[15px] leading-6"
            />
            <div className="flex items-center gap-[18px] pt-2 max-md:hidden">
              <Button
                className="h-[52px] rounded-full px-[26px] text-base font-semibold"
                render={<Link href={href} />}
                nativeButton={false}
              >
                Use this template
              </Button>
              <p className="text-sm leading-5 font-medium">
                You pick the dates.
                <br />
                Change anything after.
              </p>
            </div>
          </div>
        </header>
      </div>
      <section
        aria-labelledby="template-glance"
        className="space-y-7 md:space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="template-glance"
            className="text-[23px] leading-[30px] font-semibold tracking-[-0.02em] md:text-[22px]"
          >
            The trip at a glance
          </h2>
          {stops.length > 0 && (
            <Button
              variant="outline"
              className="h-11 shrink-0 rounded-full border-[#c9dbd0] bg-white pr-5 pl-4 text-base font-semibold"
              onClick={() => setMapOpen(true)}
            >
              <MapPinIcon
                aria-hidden="true"
                className="size-[18px] text-primary"
              />
              View map
            </Button>
          )}
        </div>
        <Glance days={days} selected={day} select={select} />
      </section>
      <div className="space-y-[72px] md:space-y-10">
        <DayView template={t} days={days} selected={day} select={select} />
        <CostPanel template={t} />
        <PrepPanel template={t} />
      </div>
      <ClosingBanner
        templateID={t.id}
        dayCount={t.day_count}
        leave={leave}
        today={today}
        setLeave={setLeave}
      />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background px-4 pt-3 pb-[calc(var(--app-bottom)_-_4px)] md:hidden">
        <Button
          className="h-[52px] w-full rounded-full text-base font-semibold"
          render={<Link href={href} />}
          nativeButton={false}
        >
          Use this template
        </Button>
      </div>
      <TripDialog
        title="Where you'll be"
        description="Choose a number to see that day."
        mobilePresentation="sheet"
        className="md:max-w-[454px]"
        open={mapOpen}
        onOpenChange={setMapOpen}
      >
        {mapOpen && (
          <TripMap activities={stops} label="Map of each day's main plan" />
        )}
      </TripDialog>
    </article>
  );
}

/** Edit and delete, for the template's author only. */
function OwnerMenu({ template: t }: { template: TripTemplate }) {
  const api = useTemplatesApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const rename = useMutation({
    mutationFn: (input: TemplateInput) => api.update(t.id, input),
    onSuccess: async (saved) => {
      const stopped =
        t.visibility === "public" && saved.visibility === "private";
      queryClient.setQueryData(templateKey(t.id), saved);
      await queryClient.invalidateQueries({
        queryKey: templatesKey,
        predicate: (query) => query.queryKey[1] !== t.id,
      });
      setRenaming(false);
      toast.success(
        stopped ? "Stopped sharing. Only you can see it." : "Template updated.",
      );
    },
  });
  const remove = useMutation({
    mutationFn: () => api.remove(t.id),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: templateKey(t.id) });
      await queryClient.invalidateQueries({ queryKey: templatesKey });
      toast.success("Template deleted.");
      router.replace("/templates?scope=mine");
    },
  });
  return (
    <>
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              className="size-11 min-h-11 shrink-0 rounded-full bg-card [padding:0]"
              aria-label="More template actions"
            />
          }
        >
          <DotsThreeIcon aria-hidden="true" className="size-5" />
        </PopoverTrigger>
        <PopoverContent align="end" className="w-48 gap-1 p-1.5">
          <Button
            variant="ghost"
            className="min-h-11 justify-start"
            onClick={() => {
              setMenuOpen(false);
              setRenaming(true);
            }}
          >
            Edit details
          </Button>
          <Button
            variant="ghost"
            className="min-h-11 justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => {
              setMenuOpen(false);
              setConfirming(true);
            }}
          >
            Delete template
          </Button>
        </PopoverContent>
      </Popover>
      <TemplateFormDialog
        title="Edit template"
        description="Change its cover, name or description."
        submitLabel="Save changes"
        pendingLabel="Saving…"
        initialValue={{
          name: t.name,
          description: t.description,
          cover: templateCover(t),
          visibility: t.visibility,
        }}
        suggested={suggestCover(t)}
        onlyYou={t.visibility === "private"}
        // A private template is shared by saving it again from its trip, after checking it.
        canShare={t.visibility === "public"}
        open={renaming}
        setOpen={setRenaming}
        pending={rename.isPending}
        error={rename.error}
        reset={rename.reset}
        onSubmit={(input) => rename.mutate(input)}
      />
      <AlertDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!remove.isPending) {
            setConfirming(open);
            remove.reset();
          }
        }}
      >
        <AlertDialogContent tripSheet>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this template?</AlertDialogTitle>
            <AlertDialogDescription>
              Trips you already started from it stay as they are. This cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {remove.error && (
            <div className="px-6 pb-4">
              <TripError error={remove.error} />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" disabled={remove.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11"
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => {
                if (!remove.isPending) remove.mutate();
              }}
            >
              {remove.isPending ? "Deleting…" : "Delete template"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
