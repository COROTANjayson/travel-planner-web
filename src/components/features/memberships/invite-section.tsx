"use client";

import { InviteForm } from "@/components/features/memberships/invite-form";
import { QrInvite } from "@/components/features/memberships/qr-invite";

/** Owner-only Invite tab: email, then the join link. */
export function InviteSection({
  id,
  trip,
  travelers,
  onFailure,
}: {
  id: number;
  trip?: { name: string; start_date: string; end_date: string };
  travelers?: number;
  onFailure: (error: Error) => void | Promise<void>;
}) {
  return (
    <div className="space-y-8">
      <InviteForm id={id} onFailure={onFailure} />
      <section className="space-y-2.5" aria-labelledby="invite-link-heading">
        <h3
          id="invite-link-heading"
          className="text-[0.9375rem] leading-[22px] font-semibold"
        >
          Share a link
        </h3>
        <QrInvite
          id={id}
          tripName={trip?.name}
          startDate={trip?.start_date}
          endDate={trip?.end_date}
          travelers={travelers}
          onFailure={onFailure}
        />
      </section>
    </div>
  );
}
