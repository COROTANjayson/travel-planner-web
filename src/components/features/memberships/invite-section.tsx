"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { EnvelopeSimpleIcon, QrCodeIcon } from "@phosphor-icons/react";
import { InviteForm } from "@/components/features/memberships/invite-form";
import { QrInvite } from "@/components/features/memberships/qr-invite";
import { cn } from "cn";

const tabs = [
  { key: "email", label: "Invite by email", Icon: EnvelopeSimpleIcon },
  { key: "qr", label: "QR code & link", Icon: QrCodeIcon },
] as const;

/** Owner-only: the two ways to bring someone onto the trip. */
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
  const [active, setActive] = useState<(typeof tabs)[number]["key"]>("email");
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  function move(event: KeyboardEvent, index: number) {
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : event.key === "ArrowLeft"
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : -1;
    if (next < 0) return;
    event.preventDefault();
    setActive(tabs[next].key);
    refs.current[next]?.focus();
  }
  return (
    <section className="space-y-4" aria-label="Invite someone">
      <div
        role="tablist"
        aria-label="How to invite"
        className="grid grid-cols-2 gap-1 rounded-[14px] bg-muted p-1"
      >
        {tabs.map(({ key, label, Icon }, index) => (
          <button
            key={key}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`${base}-${key}-tab`}
            aria-selected={active === key}
            aria-controls={`${base}-${key}-panel`}
            tabIndex={active === key ? 0 : -1}
            onClick={() => setActive(key)}
            onKeyDown={(event) => move(event, index)}
            className={cn(
              "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] px-2 text-sm font-semibold text-muted-foreground transition-[background-color,color,box-shadow] duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:gap-2 md:text-[0.9375rem]",
              active === key &&
                "bg-card text-primary shadow-[0_1px_2px_rgba(18,60,64,0.08),0_2px_8px_rgba(18,60,64,0.06)]",
            )}
          >
            <Icon aria-hidden="true" className="size-[18px]" />
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${base}-${active}-panel`}
        aria-labelledby={`${base}-${active}-tab`}
      >
        {active === "email" ? (
          <InviteForm id={id} onFailure={onFailure} />
        ) : (
          <QrInvite
            id={id}
            tripName={trip?.name}
            startDate={trip?.start_date}
            endDate={trip?.end_date}
            travelers={travelers}
            onFailure={onFailure}
          />
        )}
      </div>
    </section>
  );
}
