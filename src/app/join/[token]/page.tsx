"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth0 } from "@auth0/auth0-react";
import { useQuery } from "@tanstack/react-query";
import { Temporal } from "@js-temporal/polyfill";
import { CheckIcon, CompassIcon, QrCodeIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { roleHelp } from "@/components/features/memberships/role-select";
import { TripBadge, tripTones } from "@/components/features/trips/trip-phase";
import { TripScene } from "@/components/features/trips/trip-scene";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { type ApiUser, useApi } from "@/lib/api";
import {
  fetchJoinPreview,
  type JoinPreview,
  useMembershipsApi,
} from "@/lib/memberships";
import { formatTripDates, tripPhase } from "@/lib/trips";
import { cn } from "cn";

/** Where a scanned join code lands. Works signed out: the preview is public. */
export default function JoinPage() {
  const { token } = useParams<{ token: string }>();
  const preview = useQuery({
    queryKey: ["join-preview", token],
    queryFn: ({ signal }) => fetchJoinPreview(token, signal),
    retry: false,
  });
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[26rem] flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] md:justify-center">
      <Link
        href="/"
        aria-label="Travel Planner home"
        className="inline-flex min-h-11 items-center gap-2 self-start font-semibold tracking-tight text-primary"
      >
        <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[var(--ocean)] text-white">
          <CompassIcon aria-hidden="true" className="size-[18px]" />
        </span>
        Travel Planner
      </Link>
      {preview.isPending ? (
        <p role="status" className="text-muted-foreground">
          Opening invitation…
        </p>
      ) : preview.isError ? (
        <TripError
          error={preview.error}
          retry={() => void preview.refetch()}
          pending={preview.isFetching}
        />
      ) : preview.data === null ? (
        <Expired />
      ) : (
        <Invite token={token} preview={preview.data} />
      )}
    </main>
  );
}

function Expired() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center md:flex-none">
      <span className="grid size-22 place-items-center rounded-full bg-muted text-muted-foreground">
        <QrCodeIcon aria-hidden="true" className="size-10" />
      </span>
      <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold tracking-[-0.025em] text-balance">
        This code doesn&apos;t work anymore
      </h1>
      <p className="max-w-[30ch] text-[0.9375rem] leading-6 text-muted-foreground">
        It expired or the trip owner made a new one. Ask whoever shared it for a
        fresh code or link.
      </p>
      <Button
        size="lg"
        className="mt-2 w-full text-base font-semibold"
        render={<Link href="/trips" />}
        nativeButton={false}
      >
        Go to my trips
      </Button>
    </div>
  );
}

function Invite({ token, preview }: { token: string; preview: JoinPreview }) {
  const { isAuthenticated, isLoading, loginWithRedirect } = useAuth0();
  const request = useApi();
  const router = useRouter();
  const api = useMembershipsApi();
  const returnTo = `/join/${token}`;
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => request<ApiUser>("/api/v1/me"),
    enabled: isAuthenticated,
    retry: false,
  });
  const verified = me.isSuccess && !!me.data?.email && me.data.email_verified;
  // 404 means "not on this trip"; success means they already are. Its own key: the
  // trip page reads ["trip", id, "members"] and shows "not found" for a cached 404.
  const membership = useQuery({
    queryKey: ["join-membership", preview.trip_id],
    queryFn: () => request(`/api/v1/trips/${preview.trip_id}/members`),
    enabled: verified,
    retry: false,
  });
  const already = membership.isSuccess;
  const checking = verified && membership.isPending;

  const { phase, label } = tripPhase(
    preview.start_date,
    preview.end_date,
    Temporal.Now.plainDateISO(preview.time_zone).toString(),
  );
  const others = preview.traveler_count - 1;
  const goes =
    others > 0
      ? `and ${others} ${others === 1 ? "other is" : "others are"} going`
      : "is planning this trip";

  const signIn = (extra: Record<string, string> = {}) =>
    void loginWithRedirect({
      appState: { returnTo },
      authorizationParams: extra,
    });
  async function join() {
    if (api.pending || !verified) return;
    try {
      await api.join(token);
      toast.success(`You joined ${preview.trip_name}.`);
      router.replace(`/trips/${preview.trip_id}`);
    } catch {
      /* The hook exposes a safe error below. */
    }
  }

  return (
    <>
      <h1 className="mt-2 text-[1.75rem] leading-[2.125rem] font-semibold tracking-[-0.025em] text-balance">
        {preview.inviter_name} invited you to a trip
      </h1>
      <div
        className={cn(
          "relative isolate min-h-60 overflow-hidden rounded-3xl p-4",
          tripTones[phase].card,
        )}
      >
        <TripScene
          phase={phase}
          className="absolute right-0 bottom-0 -z-10 h-auto w-[130.5%]"
        />
        <TripBadge phase={phase} label={label} />
        <p className="mt-2.5 text-2xl leading-8 font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">
          {preview.trip_name}
        </p>
        <p
          className={cn("text-sm leading-5 font-medium", tripTones[phase].meta)}
        >
          {formatTripDates(preview.start_date, preview.end_date)} ·{" "}
          {preview.destination}
        </p>
      </div>
      <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[0.8125rem] font-semibold text-primary"
        >
          {Array.from(preview.inviter_name)[0]?.toLocaleUpperCase()}
        </span>
        <p>
          <span className="font-semibold text-foreground">
            {preview.inviter_name}
          </span>{" "}
          {goes}
        </p>
      </div>
      <div className="rounded-2xl border bg-card px-4 py-3.5">
        <p>
          You&apos;ll join as{" "}
          <span className="font-semibold text-primary capitalize">
            {preview.role}
          </span>
        </p>
        <p className="text-[0.8125rem] leading-5 text-muted-foreground">
          {roleHelp[preview.role]}.
        </p>
      </div>
      <div className="mt-auto flex flex-col gap-2.5 pt-4">
        {isLoading || (isAuthenticated && me.isPending) ? (
          <p role="status" className="text-center text-muted-foreground">
            Checking your account…
          </p>
        ) : !isAuthenticated ? (
          <>
            <Button
              size="lg"
              className="text-base font-semibold"
              onClick={() => signIn({ screen_hint: "signup" })}
            >
              Create account and join
            </Button>
            <Button
              variant="outline"
              className="text-base font-semibold"
              onClick={() => signIn()}
            >
              I have an account · Sign in
            </Button>
            <p className="text-center text-[0.8125rem] leading-5 text-muted-foreground">
              You&apos;ll come straight back here to finish joining.
            </p>
          </>
        ) : me.isError ? (
          <TripError
            error={me.error}
            retry={() => void me.refetch()}
            pending={me.isFetching}
          />
        ) : !verified ? (
          <div role="status" className="space-y-2 text-sm leading-6">
            <p className="font-semibold">Verify your email to join.</p>
            <p className="break-words text-muted-foreground">
              {me.data?.email
                ? `Verify ${me.data.email} using the email from sign-up, then sign out and sign in again and come back to this link.`
                : "Your account has no email address. Sign in with an account that has a verified email address."}
            </p>
          </div>
        ) : (
          <>
            {api.error && <TripError error={api.error} />}
            {already ? (
              <Button
                size="lg"
                className="text-base font-semibold"
                render={<Link href={`/trips/${preview.trip_id}`} />}
                nativeButton={false}
              >
                Open {preview.trip_name}
              </Button>
            ) : (
              <Button
                size="lg"
                className="text-base font-semibold"
                disabled={api.pending || checking}
                onClick={() => void join()}
              >
                <CheckIcon aria-hidden="true" />
                {api.pending ? "Joining…" : `Join ${preview.trip_name}`}
              </Button>
            )}
            <p className="text-center text-sm text-muted-foreground">
              Signed in as{" "}
              <span className="font-semibold text-foreground">
                {me.data?.email}
              </span>
              .{" "}
              <button
                type="button"
                className="min-h-11 font-semibold text-primary underline underline-offset-[3px]"
                onClick={() => signIn({ prompt: "login" })}
              >
                Not you? Switch account
              </button>
            </p>
          </>
        )}
      </div>
    </>
  );
}
