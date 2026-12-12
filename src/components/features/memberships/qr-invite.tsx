"use client";

import { useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ClockIcon,
  CopyIcon,
  DownloadSimpleIcon,
  ShareNetworkIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Confirmation } from "@/components/features/memberships/confirmation-dialog";
import {
  InvitationError,
  useInvitationsApi,
} from "@/components/features/memberships/invitation-support";
import {
  RoleSelect,
  roleHelp,
} from "@/components/features/memberships/role-select";
import { TripError } from "@/components/shared/trip-states";
import { ApiError } from "@/lib/api";
import { joinUrl, type AssignableRole, type JoinLink } from "@/lib/memberships";
import { qrPng, qrSvg } from "@/lib/qr";
import { formatTripDates } from "@/lib/trips";

const expiryDate = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
});

export function QrInvite({
  id,
  tripName,
  startDate,
  endDate,
  travelers,
  onFailure,
}: {
  id: number;
  tripName?: string;
  startDate?: string;
  endDate?: string;
  travelers?: number;
  onFailure: (error: Error) => void | Promise<void>;
}) {
  const api = useInvitationsApi(id, onFailure);
  const [role, setRole] = useState<AssignableRole>("member");
  const [resetting, setResetting] = useState(false);
  // Server and first client render say no, then the browser's answer.
  const canShare = useSyncExternalStore(
    () => () => {},
    () => typeof navigator.share === "function",
    () => false,
  );
  const query = useQuery({
    queryKey: ["trip", id, "join-link"],
    queryFn: ({ signal }) => api.joinLink(signal),
    retry: false,
  });
  const link = query.data ?? undefined;

  if (query.isPending) return <p role="status">Loading join code…</p>;
  if (query.isError)
    return (
      <TripError
        error={query.error}
        // 503 means join codes are off on this server; retrying cannot help.
        retry={
          query.error instanceof ApiError && query.error.status === 503
            ? undefined
            : () => void query.refetch()
        }
        pending={query.isFetching}
      />
    );

  if (!link)
    return (
      <div className="space-y-3">
        <p className="text-[0.8125rem] leading-5 text-muted-foreground">
          Make a code anyone can scan or open to join this trip. They sign in or
          create an account first.
        </p>
        <div className="flex flex-col gap-2">
          <Label htmlFor="join-role">Joins as</Label>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <RoleSelect
              id="join-role"
              value={role}
              disabled={api.pending}
              onChange={setRole}
            />
            <Button
              className="h-12 px-5 font-semibold"
              disabled={api.pending}
              onClick={() =>
                void api
                  .createJoinLink(role, "Join code ready.")
                  .catch(() => {})
              }
            >
              {api.pending ? "Making…" : "Make a join code"}
            </Button>
          </div>
          <p className="text-[0.8125rem] leading-5 text-muted-foreground">
            {roleHelp[role]}.
          </p>
        </div>
        {api.error && <InvitationError error={api.error} />}
      </div>
    );

  return (
    <Ready
      link={link}
      api={api}
      tripName={tripName}
      startDate={startDate}
      endDate={endDate}
      travelers={travelers}
      canShare={canShare}
      resetting={resetting}
      setResetting={setResetting}
    />
  );
}

type Api = ReturnType<typeof useInvitationsApi>;

function Ready({
  link,
  api,
  tripName,
  startDate,
  endDate,
  travelers,
  canShare,
  resetting,
  setResetting,
}: {
  link: JoinLink;
  api: Api;
  tripName?: string;
  startDate?: string;
  endDate?: string;
  travelers?: number;
  canShare: boolean;
  resetting: boolean;
  setResetting: (open: boolean) => void;
}) {
  const url = joinUrl(link.token, window.location.origin);
  const [note, setNote] = useState<string>();
  const dates =
    startDate && endDate ? formatTripDates(startDate, endDate) : undefined;
  const people =
    travelers === undefined
      ? undefined
      : `${travelers} ${travelers === 1 ? "traveler" : "travelers"}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNote(undefined);
      toast.success("Link copied.");
    } catch {
      setNote("Couldn't copy. Select the link and copy it instead.");
    }
  }
  async function share() {
    try {
      await navigator.share({ title: tripName, url });
    } catch (cause) {
      // Closing the share sheet rejects with AbortError; that is not a failure.
      if (!(cause instanceof DOMException && cause.name === "AbortError"))
        setNote("Couldn't open sharing. Copy the link instead.");
    }
  }
  async function save() {
    try {
      const blob = await qrPng(url);
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(blob);
      anchor.download = `${(tripName ?? "trip").replace(/[^\w-]+/g, "-")}-join-code.png`;
      anchor.click();
      // Revoking right away can cancel the download in some browsers.
      setTimeout(() => URL.revokeObjectURL(anchor.href), 10_000);
      setNote(undefined);
    } catch {
      setNote("Couldn't save the image. Try Copy instead.");
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-4 md:grid-cols-[15.25rem_minmax(0,1fr)] md:gap-6">
        <figure className="relative mx-auto w-61 shrink-0 self-start overflow-hidden rounded-[20px] border bg-card shadow-[0_8px_24px_rgba(18,60,64,0.08)] md:mx-0">
          <figcaption className="bg-[var(--ocean)] px-[18px] py-3 text-white md:py-4">
            <p className="truncate text-lg leading-6 font-semibold">
              {tripName ?? "Your trip"}
            </p>
            {(dates || people) && (
              <p className="truncate text-[0.8125rem] leading-5 text-[var(--ocean-text)]">
                {[dates, people].filter(Boolean).join(" · ")}
              </p>
            )}
          </figcaption>
          <div
            aria-hidden="true"
            className="relative mx-3.5 border-t-2 border-dashed border-[var(--trip-divider,#c9dbd0)]"
          >
            <span className="absolute -top-[11px] -left-[25px] size-5 rounded-full border bg-background" />
            <span className="absolute -top-[11px] -right-[25px] size-5 rounded-full border bg-background" />
          </div>
          <div
            role="img"
            aria-label={`QR code that opens the join page for ${tripName ?? "this trip"}`}
            className="mx-auto my-3.5 size-41 md:size-49 [&>svg]:size-full"
            dangerouslySetInnerHTML={{ __html: qrSvg(url) }}
          />
        </figure>
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="hidden md:block">
            <p className="text-lg leading-[26px] font-semibold">Scan to join</p>
            <p className="text-[0.8125rem] leading-5 text-muted-foreground">
              Anyone who scans this joins once they sign in or create an
              account. Show it on your screen or send the link.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="join-role">Joins as</Label>
            <RoleSelect
              id="join-role"
              value={link.role}
              disabled={api.pending}
              onChange={(next) =>
                void api.updateJoinLinkRole(next).catch(() => {})
              }
            />
            <p className="hidden text-[0.8125rem] leading-5 text-muted-foreground md:block">
              {roleHelp[link.role]}.
            </p>
          </div>
          <div className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-muted py-1 pr-1.5 pl-3.5">
            <input
              readOnly
              aria-label="Join link"
              value={url}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 truncate bg-transparent text-sm outline-none"
            />
            <Button
              variant="outline"
              className="min-h-9 shrink-0 px-3 text-[0.8125rem] font-semibold"
              onClick={() => void copy()}
            >
              <CopyIcon aria-hidden="true" />
              Copy
            </Button>
          </div>
          <div className="flex gap-2">
            {canShare && (
              <Button
                className="h-12 flex-1 font-semibold"
                onClick={() => void share()}
              >
                <ShareNetworkIcon aria-hidden="true" />
                Share
              </Button>
            )}
            <Button
              variant={canShare ? "outline" : "default"}
              className="h-12 flex-1 font-semibold"
              onClick={() => void save()}
            >
              <DownloadSimpleIcon aria-hidden="true" />
              Save image
            </Button>
          </div>
          <p className="flex flex-wrap items-center gap-x-1.5 text-[0.8125rem] leading-5 text-muted-foreground">
            <ClockIcon aria-hidden="true" className="size-4" />
            Works until {expiryDate.format(new Date(link.expires_at))} ·
            <button
              type="button"
              className="min-h-6 font-semibold text-primary underline underline-offset-[3px] disabled:opacity-50"
              disabled={api.pending}
              onClick={() => {
                api.reset();
                setResetting(true);
              }}
            >
              Reset code
            </button>
          </p>
          {note && (
            <p role="status" className="text-[0.8125rem] leading-5">
              {note}
            </p>
          )}
        </div>
      </div>
      {api.error && <InvitationError error={api.error} />}
      {resetting && (
        <Confirmation
          title="Make a new code?"
          destructiveLabel="Reset code"
          description="The current code stops working, including any QR code or link you've already shared. People already on the trip stay."
          pending={api.pending}
          onCancel={() => setResetting(false)}
          onConfirm={async () => {
            if (api.pending) return;
            try {
              await api.createJoinLink(link.role, "New join code ready.");
            } catch {
              /* Safe error is shown below. */
            }
            setResetting(false);
          }}
        />
      )}
    </div>
  );
}
