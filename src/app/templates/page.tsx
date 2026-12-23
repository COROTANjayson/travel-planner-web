"use client";

import { Suspense } from "react";
import { TemplateBrowse } from "@/components/features/templates/template-browse";
import { TripLoading } from "@/components/shared/trip-states";

export default function TemplatesPage() {
  return (
    <Suspense fallback={<TripLoading />}>
      <TemplateBrowse />
    </Suspense>
  );
}
