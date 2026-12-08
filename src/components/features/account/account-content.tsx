"use client";

import type { useAuth0 } from "@auth0/auth0-react";
import type { QueryClient, UseQueryResult } from "@tanstack/react-query";
import { UserIcon } from "@phosphor-icons/react";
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
        <div className="flex min-w-0 items-center gap-3 break-words">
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
          <div className="min-w-0">
            <p className="font-semibold">{name}</p>
            <p className="text-sm text-muted-foreground">
              {user.data?.email || "No email provided"}
            </p>
          </div>
        </div>
      )}
      <Link
        href="/profile"
        className="inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        View profile
      </Link>
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      <Button
        variant="outline"
        className="h-10 w-full"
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
        Log out
      </Button>
    </>
  );
}
