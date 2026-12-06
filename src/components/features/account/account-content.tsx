"use client";

import type { useAuth0 } from "@auth0/auth0-react";
import type { QueryClient, UseQueryResult } from "@tanstack/react-query";
import { UserIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, type ApiUser } from "@/lib/api";
import { useUpdateProfile } from "@/lib/profile";

function ProfileForm({
  user,
  setActionError,
}: {
  user: ApiUser;
  setActionError: (error: string | undefined) => void;
}) {
  const profile = useUpdateProfile();
  const update = (input: Parameters<typeof profile.mutate>[0]) => {
    setActionError(undefined);
    // A promise, not mutate's onError: that stops firing if the popover closes mid-upload,
    // while setActionError lives in AuthPanel, which stays mounted.
    profile
      .mutateAsync(input)
      .catch((error: unknown) =>
        setActionError(
          error instanceof Error
            ? error.message
            : "Could not save your profile. Please try again.",
        ),
      );
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const name = String(
          new FormData(event.currentTarget).get("display_name") ?? "",
        ).trim();
        if (!name) return setActionError("Enter a display name.");
        update({ display_name: name });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="profile-name">Display name</Label>
        <div className="flex gap-2">
          <Input
            id="profile-name"
            name="display_name"
            defaultValue={user.display_name}
            maxLength={200}
            autoComplete="name"
            required
          />
          <Button
            type="submit"
            variant="outline"
            className="h-auto"
            disabled={profile.isPending}
          >
            Save
          </Button>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-photo">Profile photo</Label>
        <Input
          id="profile-photo"
          type="file"
          accept="image/*"
          disabled={profile.isPending}
          onChange={(event) => {
            const photo = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (photo) update({ photo });
          }}
        />
        {user.avatar_url && (
          <Button
            type="button"
            variant="ghost"
            className="h-9 px-2 text-sm"
            disabled={profile.isPending}
            onClick={() => update({ photo: null })}
          >
            Remove photo
          </Button>
        )}
        {profile.isPending && (
          <p role="status" className="text-sm text-muted-foreground">
            Saving…
          </p>
        )}
      </div>
    </form>
  );
}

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
      {user.data && (
        <ProfileForm
          key={user.data.updated_at}
          user={user.data}
          setActionError={setActionError}
        />
      )}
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
