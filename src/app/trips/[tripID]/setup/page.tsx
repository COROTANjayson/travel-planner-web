"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { validTripID } from "@/lib/trips";
import { TripSetup } from "@/components/features/trips/setup/trip-setup";
import { TripLoading, TripNotFound } from "@/components/shared/trip-states";

export default function TripSetupPage() {
  const { tripID } = useParams<{ tripID: string }>();
  const id = validTripID(tripID);
  return id === null ? (
    <TripNotFound />
  ) : (
    <Suspense fallback={<TripLoading />}>
      <TripSetup key={id} id={id} />
    </Suspense>
  );
}
