"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  UploadSimpleIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TripError } from "@/components/shared/trip-states";
import { type ApiUser, useApi } from "@/lib/api";
import { useUpdateProfile } from "@/lib/profile";

function ProfileEditor({ user }: { user: ApiUser }) {
  const profile = useUpdateProfile();
  const photoInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  async function update(input: Parameters<typeof profile.mutateAsync>[0]) {
    if (profile.isPending) return;
    setError(undefined);
    setNotice(undefined);
    try {
      await profile.mutateAsync(input);
      setNotice(
        input.photo === undefined
          ? "Display name saved."
          : input.photo === null
            ? "Profile photo removed."
            : "Profile photo updated.",
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not save your profile. Please try again.",
      );
    }
  }

  return (
    <div className="divide-y divide-border rounded-xl border border-border bg-card px-5 md:px-8">
      <section aria-labelledby="photo-heading" className="py-6 md:py-8">
        <h2 id="photo-heading" className="text-lg font-semibold">
          Profile photo
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          A familiar face for your travel companions.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-5">
          <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-primary">
            {user.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- ImageKit serves optimized profile photos.
              <img
                src={user.avatar_url}
                alt="Your profile photo"
                className="size-full object-cover"
              />
            ) : (
              <UserIcon aria-hidden="true" className="size-10" />
            )}
          </div>
          <div className="min-w-0 space-y-3">
            <input
              ref={photoInput}
              type="file"
              className="hidden"
              aria-label="Choose profile photo"
              accept="image/jpeg,image/png,image/gif,image/webp"
              disabled={profile.isPending}
              onChange={(event) => {
                const photo = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (photo) void update({ photo });
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={profile.isPending}
                onClick={() => photoInput.current?.click()}
              >
                <UploadSimpleIcon aria-hidden="true" />
                {user.avatar_url ? "Change photo" : "Upload photo"}
              </Button>
              {user.avatar_url && (
                <Button
                  variant="ghost"
                  disabled={profile.isPending}
                  onClick={() => void update({ photo: null })}
                >
                  Remove photo
                </Button>
              )}
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              JPEG, PNG, GIF or WebP. Photos save automatically.
            </p>
          </div>
        </div>
      </section>
      <form
        className="space-y-6 py-6 md:py-8"
        onSubmit={(event) => {
          event.preventDefault();
          const name = String(
            new FormData(event.currentTarget).get("display_name") ?? "",
          ).trim();
          if (!name) {
            setNotice(undefined);
            setError("Enter a display name.");
            return;
          }
          void update({ display_name: name });
        }}
      >
        <div>
          <h2 className="text-lg font-semibold">Personal details</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            How you appear in shared trips and invitations.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-name">Display name</Label>
          <Input
            id="profile-name"
            className="min-h-12"
            name="display_name"
            defaultValue={user.display_name}
            maxLength={200}
            autoComplete="name"
            required
            disabled={profile.isPending}
          />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Email address</p>
          <p className="break-words [overflow-wrap:anywhere]">
            {user.email || "No email provided"}
          </p>
          <p className="text-sm leading-6 text-muted-foreground">
            Your email is managed by your sign-in provider.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={profile.isPending}>
            Save changes
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {profile.isPending ? "Saving…" : notice}
          </p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

export function ProfilePage() {
  const api = useApi();
  const user = useQuery({
    queryKey: ["me"],
    queryFn: () => api<ApiUser>("/api/v1/me"),
    retry: false,
  });
  return (
    <section
      className="mx-auto w-full max-w-[44rem] space-y-6"
      aria-labelledby="profile-heading"
    >
      <Link
        href="/trips"
        className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        Back to trips
      </Link>
      <header className="space-y-2">
        <h1
          id="profile-heading"
          className="text-3xl font-[650] leading-tight tracking-[-0.03em] md:text-4xl"
        >
          Your profile
        </h1>
        <p className="text-muted-foreground">
          Make yourself at home. Update your photo and traveler details.
        </p>
      </header>
      {user.isPending ? (
        <p role="status" className="text-muted-foreground">
          Loading your profile…
        </p>
      ) : user.isError ? (
        <TripError
          error={user.error}
          retry={() => void user.refetch()}
          pending={user.isFetching}
        />
      ) : user.data ? (
        <ProfileEditor user={user.data} />
      ) : (
        <p role="alert">
          Could not load your profile. Refresh the page to try again.
        </p>
      )}
    </section>
  );
}
