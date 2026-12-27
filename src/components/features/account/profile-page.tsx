"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  CameraIcon,
  TrashIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { TripError } from "@/components/shared/trip-states";
import { type ApiUser, useApi } from "@/lib/api";
import { useUpdateProfile } from "@/lib/profile";

function ProfileFeedback({
  notice,
  error,
}: {
  notice?: string;
  error?: string;
}) {
  return (
    <div>
      <p
        role="status"
        aria-atomic="true"
        className="text-sm leading-6 text-primary not-empty:mt-3"
      >
        {notice}
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm leading-6 text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function ProfileEditor({ user }: { user: ApiUser }) {
  const profile = useUpdateProfile();
  const photoInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<"photo" | "name">(
    "name",
  );

  async function update(input: Parameters<typeof profile.mutateAsync>[0]) {
    if (profile.isPending) return;
    setFeedbackTarget(input.photo === undefined ? "name" : "photo");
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
    <div className="profile-editor min-w-0 border-t border-border">
      <section
        aria-labelledby="photo-heading"
        className="flex items-center gap-5 border-b border-border py-6 md:py-7"
      >
        <Popover open={photoMenuOpen} onOpenChange={setPhotoMenuOpen}>
          <PopoverTrigger
            render={
              <button
                type="button"
                disabled={profile.isPending}
                aria-label="Edit profile photo"
                className="group relative size-24 shrink-0 rounded-full outline-none transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60"
              />
            }
          >
            <span className="grid size-full place-items-center overflow-hidden rounded-full bg-secondary text-primary">
              {user.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- ImageKit serves optimized profile photos.
                <img
                  src={user.avatar_url}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <UserIcon aria-hidden="true" className="size-10" />
              )}
            </span>
            <span className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full border-[3px] border-background bg-primary text-primary-foreground">
              <CameraIcon aria-hidden="true" className="size-4" />
            </span>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={8}
            className="w-56 gap-1 p-2"
          >
            <PopoverTitle className="sr-only">Photo options</PopoverTitle>
            <Button
              variant="ghost"
              className="w-full justify-start rounded-lg"
              disabled={profile.isPending}
              onClick={() => {
                setPhotoMenuOpen(false);
                photoInput.current?.click();
              }}
            >
              <CameraIcon aria-hidden="true" />
              {user.avatar_url ? "Change photo" : "Upload photo"}
            </Button>
            {user.avatar_url && (
              <Button
                variant="ghost"
                className="w-full justify-start rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label="Remove photo"
                disabled={profile.isPending}
                onClick={() => {
                  setPhotoMenuOpen(false);
                  void update({ photo: null });
                }}
              >
                <TrashIcon aria-hidden="true" />
                Remove photo
              </Button>
            )}
          </PopoverContent>
        </Popover>
        <div className="min-w-0">
          <h2 id="photo-heading" className="text-sm leading-5 font-semibold">
            Profile photo
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Select your photo to edit.
          </p>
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
          <div className="[&_p:not(:empty)]:mt-2 [&_[role=status]]:text-xs [&_[role=status]]:text-muted-foreground">
            <ProfileFeedback
              notice={
                feedbackTarget === "photo"
                  ? profile.isPending
                    ? "Updating photo…"
                    : notice
                  : undefined
              }
              error={feedbackTarget === "photo" ? error : undefined}
            />
          </div>
        </div>
      </section>
      <form
        aria-labelledby="personal-heading"
        onSubmit={(event) => {
          event.preventDefault();
          const name = String(
            new FormData(event.currentTarget).get("display_name") ?? "",
          ).trim();
          if (!name) {
            setFeedbackTarget("name");
            setNotice(undefined);
            setError("Enter a display name.");
            return;
          }
          void update({ display_name: name });
        }}
      >
        <div className="py-6 md:py-8">
          <div>
            <h2 id="personal-heading" className="sr-only">
              Personal details
            </h2>
          </div>
          <div className="min-w-0 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Display name</Label>
              <Input
                id="profile-name"
                className="min-h-12 scroll-mt-24 scroll-mb-36"
                name="display_name"
                defaultValue={user.display_name}
                maxLength={200}
                autoComplete="name"
                onChange={() => {
                  if (feedbackTarget === "name") {
                    setNotice(undefined);
                    setError(undefined);
                  }
                }}
                required
                disabled={profile.isPending}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Email address</p>
              <p className="text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">
                {user.email || "No email provided"}
              </p>
              <p className="text-xs leading-5 text-muted-foreground">
                Managed by your sign-in provider.
              </p>
            </div>
          </div>
        </div>
        <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col-reverse border-t border-border bg-background pt-4 pr-[max(1.25rem,env(safe-area-inset-right,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] pl-[max(1.25rem,env(safe-area-inset-left,0px))] md:static md:flex-row-reverse md:items-start md:justify-between md:gap-6 md:px-0 md:pt-6 md:pb-0">
          <Button
            type="submit"
            size="lg"
            className="w-full md:w-auto md:min-w-36"
            disabled={profile.isPending}
            aria-busy={profile.isPending && feedbackTarget === "name"}
          >
            {profile.isPending && feedbackTarget === "name"
              ? "Saving…"
              : "Save changes"}
          </Button>
          <div className="min-w-0 has-[p:not(:empty)]:mb-3 md:mb-0 md:flex-1 md:[&_p]:mt-2.5">
            <ProfileFeedback
              notice={feedbackTarget === "name" ? notice : undefined}
              error={feedbackTarget === "name" ? error : undefined}
            />
          </div>
        </div>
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
      className="mx-auto w-full min-w-0 max-w-[36rem] space-y-5 md:space-y-7"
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
        <p className="text-sm leading-6 text-muted-foreground">
          Choose a photo and name your travel companions will recognize.
        </p>
      </header>
      {user.isPending ? (
        <div
          role="status"
          className="space-y-6 border-t border-border py-6 md:py-8"
        >
          <span className="sr-only">Loading your profile…</span>
          <div aria-hidden="true" className="flex items-center gap-5">
            <Skeleton className="size-16 shrink-0 rounded-full md:size-20" />
            <Skeleton className="h-10 w-32" />
          </div>
          <div
            aria-hidden="true"
            className="space-y-4 border-t border-border pt-6"
          >
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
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
