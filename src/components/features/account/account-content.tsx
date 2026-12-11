"use client";

import type { useAuth0 } from "@auth0/auth0-react";
import type { QueryClient, UseQueryResult } from "@tanstack/react-query";
import { CaretRightIcon, SignOutIcon, UserIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { ApiError, type ApiUser } from "@/lib/api";
import Link from "next/link";

export function AccountContent({
  user,
  name,
  actionError,
  setActionError,
  queryClient,
  logout,
}: {
  user: UseQueryResult<ApiUser | undefined>;
  name: string;
  actionError?: string;
  setActionError: (error: string | undefined) => void;
  queryClient: QueryClient;
  logout: ReturnType<typeof useAuth0>["logout"];
}) {
  return (
    <>
      {user.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading your profile…
        </p>
      ) : user.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            {user.error instanceof ApiError
              ? user.error.message
              : "Could not load your profile. Please try again."}
          </p>
          <Button
            variant="outline"
            disabled={user.isFetching}
            onClick={() => void user.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <Link
          href="/profile"
          className="block min-w-0 rounded-lg p-3 transition-colors hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-secondary"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="participant-avatar flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-semibold text-primary"
              aria-hidden="true"
            >
              {user.data?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- ImageKit already serves optimized images.
                <img
                  src={user.data.avatar_url}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <UserIcon aria-hidden="true" className="size-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-6 [overflow-wrap:anywhere]">
                {name === user.data?.email ? "Traveler" : name}
              </p>
              <p className="text-xs leading-5 text-primary">View profile</p>
            </div>
            <CaretRightIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          </div>
          <p
            className="mt-3 truncate text-sm leading-5 text-muted-foreground"
            title={user.data?.email || undefined}
          >
            {user.data?.email || "No email provided"}
          </p>
        </Link>
      )}
      {(user.isPending || user.isError) && (
        <Link
          href="/profile"
          className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-border px-4 py-3 text-foreground transition-colors hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-secondary"
        >
          <span className="min-w-0 flex-1 text-sm font-semibold">
            View profile
          </span>
          <CaretRightIcon aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      )}
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      <Button
        variant="outline"
        className="min-h-12 w-full"
        onClick={async () => {
          setActionError(undefined);
          try {
            queryClient.clear();
            await logout({
              logoutParams: { returnTo: window.location.origin },
            });
          } catch {
            setActionError("Unable to log out. Please try again.");
          }
        }}
      >
        <SignOutIcon aria-hidden="true" />
        Log out
      </Button>
    </>
  );
}
