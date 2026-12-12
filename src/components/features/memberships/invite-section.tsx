"use client";

import { InviteForm } from "@/components/features/memberships/invite-form";
import { QrInvite } from "@/components/features/memberships/qr-invite";

/** Owner-only: invite by email, or share the trip's join code. */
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
    <section
      className="space-y-6 border-b pb-6 md:pb-7"
      aria-label="Invite someone"
    >
      <div className="space-y-3">
        <h3 className="leading-[22px] font-semibold">Invite by email</h3>
        <InviteForm id={id} onFailure={onFailure} />
      </div>
      <div className="space-y-2">
        <h3 className="leading-[22px] font-semibold">Share a join code</h3>
        <QrInvite
          id={id}
          tripName={trip?.name}
          startDate={trip?.start_date}
          endDate={trip?.end_date}
          travelers={travelers}
          onFailure={onFailure}
        />
      </div>
    </section>
  );
}
