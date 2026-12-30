"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTripsApi } from "@/lib/trips";
import { Button } from "@/components/ui/button";
import { TripForm } from "@/components/features/trips/trip-form";
import { TripLoading } from "@/components/shared/trip-states";
import { TemplateNotFound } from "@/components/features/templates/template-detail";
import {
  NewTripCard,
  NewTripFromTemplate,
  StartFromTemplate,
} from "@/components/features/templates/template-new-trip";
import { StepTrack } from "@/components/features/trips/setup/step-track";
import { setupHref } from "@/lib/trip-setup";
import { validTemplateID } from "@/lib/templates";
import { XIcon } from "@phosphor-icons/react";

export default function NewTripPage() {
  return (
    <Suspense fallback={<TripLoading />}>
      <NewTrip />
    </Suspense>
  );
}

/** "?template=ID&start=YYYY-MM-DD" fills New trip from a template. */
function NewTrip() {
  const params = useSearchParams();
  const template = params.get("template");
  if (template === null) return <PlainNewTrip />;
  const id = validTemplateID(template);
  return id === null ? (
    <TemplateNotFound />
  ) : (
    <NewTripFromTemplate key={id} id={id} start={params.get("start")} />
  );
}

function PlainNewTrip() {
  const api = useTripsApi();
  const queryClient = useQueryClient();
  const router = useRouter();
  const create = useMutation({
    mutationFn: api.create,
    onSuccess: async (trip) => {
      await queryClient.invalidateQueries({ queryKey: ["trips"] });
      // Replaces the filled form, so Back can't return to it and create the trip twice.
      router.replace(setupHref(trip.id, "people"));
    },
  });

  return (
    <>
      <NewTripCard
        top={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close new trip"
            render={<Link href="/trips" />}
            nativeButton={false}
            disabled={create.isPending}
          >
            <XIcon aria-hidden="true" />
          </Button>
        }
        nav={<StepTrack at={0} />}
        title="Where to next?"
        lead="Pick a place and your dates. We’ll set up your days."
      >
        <TripForm
          creating
          onSubmit={(input) => create.mutate(input)}
          pending={create.isPending || create.isSuccess}
          error={create.error}
          submitLabel="Create trip"
          cancel={
            <Button
              variant="ghost"
              disabled={create.isPending}
              render={<Link href="/trips" />}
              nativeButton={false}
            >
              Cancel
            </Button>
          }
        />
      </NewTripCard>
      <StartFromTemplate />
    </>
  );
}
