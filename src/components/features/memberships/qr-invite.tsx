"use client";

import { useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CopyIcon,
  DownloadSimpleIcon,
  QrCodeIcon,
  ShareNetworkIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Confirmation } from "@/components/features/memberships/confirmation-dialog";
import {
  InvitationError,
  useInvitationsApi,
} from "@/components/features/memberships/invitation-support";
import { TripError } from "@/components/shared/trip-states";
import { ApiError } from "@/lib/api";
import { joinUrl, type JoinLink } from "@/lib/memberships";
import { qrPng, qrSvg } from "@/lib/qr";
import { formatTripDates } from "@/lib/trips";

const expiryDate = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
});

/** The trip's one join code. Opening it the first time makes a member code. */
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

  if (query.isPending) return <p role="status">Loading join code…</p>;
  if (query.isError)
    return query.error instanceof ApiError && query.error.status === 503 ? (
      // Join codes are off on this server; email invites still work.
      <p className="text-[0.8125rem] leading-5 text-muted-foreground">
        QR codes aren&apos;t set up on this server yet. Invite by email instead.
      </p>
    ) : (
      <TripError
        error={query.error}
        retry={() => void query.refetch()}
        pending={query.isFetching}
      />
    );

  return (
    <Ready
      link={query.data}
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
  const [showQr, setShowQr] = useState(false);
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
    <div className="space-y-2">
      <div className="flex min-h-12 items-center gap-2 rounded-xl border bg-muted/50 py-1 pr-1 pl-3.5">
        <input
          readOnly
          aria-label="Join link"
          // The protocol only costs width; Copy and Share use the full URL.
          value={url.replace(/^https?:\/\//, "")}
          onFocus={(event) => event.currentTarget.select()}
          className="min-w-0 flex-1 truncate bg-transparent text-sm text-muted-foreground outline-none"
        />
        <Button
          variant="outline"
          className="min-h-11 shrink-0 bg-card px-3 text-[0.8125rem] font-semibold"
          onClick={() => void copy()}
        >
          <CopyIcon aria-hidden="true" />
          Copy
        </Button>
      </div>
      {/* Secondary actions stay quiet so Invite is the one filled button. */}
      <div className="-ml-3 flex flex-wrap items-center">
        {canShare && (
          <Button
            variant="ghost"
            className={
              "min-h-11 gap-2 px-3 text-sm font-medium text-muted-foreground hover:text-foreground [&_svg]:size-[18px]!"
            }
            onClick={() => void share()}
          >
            <ShareNetworkIcon aria-hidden="true" />
            Share
          </Button>
        )}
        <Button
          variant="ghost"
          className={
            "min-h-11 gap-2 px-3 text-sm font-medium text-muted-foreground hover:text-foreground [&_svg]:size-[18px]!"
          }
          aria-expanded={showQr}
          aria-controls="join-qr"
          onClick={() => setShowQr(!showQr)}
        >
          <QrCodeIcon aria-hidden="true" />
          {showQr ? "Hide QR code" : "QR code"}
        </Button>
      </div>
      {showQr && (
        <div id="join-qr" className="flex flex-col items-center gap-1 pb-2">
          <figure className="relative w-61 overflow-hidden rounded-[20px] border bg-card shadow-[0_8px_24px_rgba(18,60,64,0.08)]">
            <figcaption className="bg-[var(--ocean)] px-4 py-3 text-white">
              <p
                className="line-clamp-2 leading-[22px] font-semibold text-balance"
                title={tripName}
              >
                {tripName ?? "Your trip"}
              </p>
              {(dates || people) && (
                <p className="mt-0.5 text-xs leading-[18px] text-[var(--ocean-text)]">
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
              className="mx-auto my-3.5 size-41 [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qrSvg(url) }}
            />
          </figure>
          <Button
            variant="ghost"
            className={
              "min-h-11 gap-2 px-3 text-sm font-medium text-muted-foreground hover:text-foreground [&_svg]:size-[18px]!"
            }
            onClick={() => void save()}
          >
            <DownloadSimpleIcon aria-hidden="true" />
            Save image
          </Button>
        </div>
      )}
      <p className="text-[0.8125rem] leading-5 text-muted-foreground">
        Anyone with it joins as <span className="capitalize">{link.role}</span>.
        Works until {expiryDate.format(new Date(link.expires_at))}.{" "}
        <button
          type="button"
          className="inline-flex min-h-11 items-center font-medium text-foreground underline decoration-border underline-offset-[3px] hover:decoration-current disabled:opacity-50"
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
