"use client";

import type { ReactNode } from "react";
import { UserIcon } from "@phosphor-icons/react";
import { TripDialog } from "@/components/shared/trip-dialog";

export function AccountSheet({
  accountContent,
  active = false,
}: {
  accountContent: ReactNode;
  active?: boolean;
}) {
  return (
    <TripDialog
      title="My account"
      description="Manage your traveler details."
      mobilePresentation="sheet"
      className="max-md:pt-0 md:max-w-[400px]"
      headerClassName="border-b-0 px-5 pt-5 pb-3 md:p-5 md:pb-3"
      bodyClassName="px-5 pt-2 pb-6 md:p-5 md:pt-2"
      trigger={
        <button
          type="button"
          aria-current={active ? "page" : undefined}
          className="mobile-nav-item group flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-[0.1875rem] text-center text-[0.625rem] leading-[1.3] font-medium text-[var(--ocean-text)] [overflow-wrap:anywhere] select-none [-webkit-touch-callout:none] aria-[current=page]:bg-[var(--aqua)] aria-[current=page]:font-semibold aria-[current=page]:text-[var(--ocean)] aria-expanded:bg-[var(--aqua)] aria-expanded:font-semibold aria-expanded:text-[var(--ocean)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aqua)] not-aria-[current=page]:not-aria-expanded:hover:bg-[#28585d] active:bg-[#28585d] active:transition-none aria-[current=page]:active:bg-[#d5efe8] aria-expanded:active:bg-[#d5efe8]"
        >
          <span className="mobile-nav-icon inline-flex size-5 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ease-out">
            <UserIcon
              aria-hidden="true"
              className="size-[1.125rem] group-aria-expanded:hidden"
            />
            <UserIcon
              aria-hidden="true"
              className="hidden size-[1.125rem] group-aria-expanded:block"
              weight="bold"
            />
          </span>
          <span>Account</span>
        </button>
      }
    >
      <div className="space-y-5">{accountContent}</div>
    </TripDialog>
  );
}
