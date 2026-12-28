"use client";

import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/api";
import {
  participantInitials,
  participantName,
  type Companion,
} from "@/lib/memberships";
import { Button } from "@/components/ui/button";

/** People from your other trips, filtered by what's typed in the email box. */
export function CompanionPicker({
  query,
  exclude,
  onPick,
}: {
  query: string;
  exclude: (string | null | undefined)[];
  onPick: (email: string) => void;
}) {
  const api = useApi();
  const companions = useQuery({
    queryKey: ["travel-companions"],
    queryFn: ({ signal }) =>
      api<Companion[]>("/api/v1/me/travel-companions", { signal }),
    retry: false,
  });
  const skip = new Set(exclude.map((email) => email?.trim().toLowerCase()));
  const typed = query.trim().toLowerCase();
  const shown = (companions.data ?? [])
    .filter(
      (person) =>
        !skip.has(person.email.toLowerCase()) &&
        (person.email.toLowerCase().includes(typed) ||
          person.display_name.toLowerCase().includes(typed)),
    )
    // Typing narrows the list; three keeps the email panel short.
    .slice(0, 3);
  // A convenience only: when it fails or is empty, the email box still works.
  if (!shown.length) return null;
  return (
    <div className="space-y-1">
      <p id="companions-heading" className="text-[13px] text-muted-foreground">
        People you’ve travelled with
      </p>
      <ul aria-labelledby="companions-heading" className="space-y-1">
        {shown.map((person) => (
          <li key={person.user_id}>
            <Button
              type="button"
              variant="ghost"
              className="group/companion h-auto min-h-11 w-full justify-start gap-3 rounded-lg px-2 py-1.5 text-left font-normal"
              onClick={() => onPick(person.email)}
            >
              <span
                aria-hidden="true"
                // The row hover shares the avatar's tint; the avatar turns light so it stays visible.
                className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-primary group-hover/companion:bg-card group-focus-visible/companion:bg-card"
              >
                {participantInitials(person)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {participantName(person)}
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {person.email}
                </span>
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
