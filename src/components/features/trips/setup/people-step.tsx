"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { XIcon } from "@phosphor-icons/react";
import { CompanionPicker } from "@/components/features/memberships/companion-picker";
import {
  InvitationError,
  useInvitationsApi,
} from "@/components/features/memberships/invitation-support";
import {
  addEmails,
  inviteEach,
} from "@/components/features/memberships/invite-form";
import { PendingInvitations } from "@/components/features/memberships/pending-invitations";
import {
  StepFooter,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { invitationStatus } from "@/lib/memberships";

const separator = /[\s,;]/;

/** Emails become chips as they are typed; Continue confirms, then invites them. */
export function PeopleStep({ trip, onFailure, next }: SetupStepProps) {
  const api = useInvitationsApi(trip.id, onFailure);
  // Same keys as the People dialog's lists, so these read the shared cache.
  const members = useQuery({
    queryKey: ["trip", trip.id, "members"],
    queryFn: ({ signal }) => api.members(signal),
    retry: false,
  });
  const invitations = useQuery({
    queryKey: ["trip", trip.id, "invitations"],
    queryFn: ({ signal }) => api.invitations(signal),
    retry: false,
  });
  const waiting = (invitations.data ?? []).filter(
    (invitation) => invitationStatus(invitation) === "pending",
  );
  const taken = [
    ...(members.data ?? []).map((person) => person.email),
    ...waiting.map((invitation) => invitation.email),
  ];
  const [emails, setEmails] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const busy = sending || api.pending;

  /** Turns `text` into chips. Null when an address needs fixing first. */
  function commit(text: string, tail = "") {
    const result = addEmails(emails, text, taken);
    setEmails(result.list);
    setDraft([result.rest, tail].filter(Boolean).join(" "));
    setProblem(result.problem);
    return result.rest ? null : result.list;
  }

  async function send() {
    if (busy) return;
    setSending(true);
    const sent = await inviteEach(emails, (email) =>
      api.create(email, "member", false),
    );
    setSending(false);
    // Whatever failed stays, in the dialog and as chips, with the error shown.
    const rest = emails.slice(sent);
    setEmails(rest);
    if (rest.length) return;
    setConfirming(false);
    next();
  }

  return (
    <div className="space-y-7">
      <div
        className="space-y-2.5"
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          // Typed text stays as it is: Continue adds it.
          setSuggesting(false);
        }}
      >
        <Label
          htmlFor="invite-email"
          className="text-[0.9375rem] leading-[22px] font-semibold"
        >
          Invite by email
        </Label>
        <div className="relative">
          <div
            className="flex min-h-12 cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card px-2 py-1.5 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring/30 has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20 has-disabled:cursor-not-allowed has-disabled:bg-muted has-disabled:opacity-50"
            onClick={() => input.current?.focus()}
          >
            {emails.length > 0 && (
              <ul
                aria-label="People to invite"
                className="flex max-w-full min-w-0 flex-wrap gap-1.5"
              >
                {emails.map((email) => (
                  <li
                    key={email}
                    className="flex max-w-full min-w-0 items-center gap-0.5 rounded-full bg-secondary py-1 pr-1 pl-3 text-sm leading-5 text-secondary-foreground"
                  >
                    <span className="min-w-0 truncate">{email}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${email}`}
                      disabled={busy}
                      // The box around a chip is small; the tap area isn't.
                      className="relative grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground outline-none after:absolute after:-inset-2.5 hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={(event) => {
                        event.stopPropagation();
                        setEmails(emails.filter((e) => e !== email));
                        setProblem("");
                        input.current?.focus();
                      }}
                    >
                      <XIcon aria-hidden="true" className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <input
              ref={input}
              id="invite-email"
              className="min-w-[12ch] flex-1 bg-transparent px-1.5 py-1 text-base leading-6 outline-none placeholder:text-muted-foreground/90"
              placeholder={emails.length ? "" : "Emails, separated by commas"}
              // An address list, not prose: keep grammar extensions out.
              data-gramm="false"
              data-gramm_editor="false"
              data-enable-grammarly="false"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={problem && draft ? true : undefined}
              aria-describedby={problem ? "invite-problem" : undefined}
              disabled={busy}
              value={draft}
              onFocus={() => setSuggesting(true)}
              onChange={(event) => {
                const value = event.target.value;
                setSuggesting(true);
                if (!separator.test(value)) {
                  setDraft(value);
                  setProblem("");
                  return;
                }
                // Space, comma or a paste: everything before the last separator becomes chips.
                const cut = value.search(/[^\s,;]*$/);
                commit(value.slice(0, cut), value.slice(cut));
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (draft.trim()) commit(draft);
                } else if (
                  event.key === "Backspace" &&
                  !draft &&
                  emails.length
                ) {
                  setEmails(emails.slice(0, -1));
                  setProblem("");
                } else if (event.key === "Escape") setSuggesting(false);
              }}
            />
          </div>
          {suggesting && !busy && (
            // Floats over what is below; hidden when there is nobody to suggest.
            <div className="absolute inset-x-0 top-full z-30 mt-1.5 rounded-2xl border bg-popover p-2 shadow-lg empty:hidden">
              <CompanionPicker
                query={draft}
                exclude={[...taken, ...emails]}
                onPick={(email) => {
                  setEmails(addEmails(emails, email, taken).list);
                  setDraft("");
                  setProblem("");
                  input.current?.focus();
                }}
              />
            </div>
          )}
        </div>
        {problem && (
          <p
            id="invite-problem"
            role="alert"
            className="text-[0.8125rem] leading-5 text-destructive"
          >
            {problem}
          </p>
        )}
        {api.error && !confirming && <InvitationError error={api.error} />}
      </div>
      <PendingInvitations id={trip.id} onFailure={onFailure} />
      <StepFooter
        step="people"
        tripID={trip.id}
        filled={emails.length > 0 || !!draft.trim() || waiting.length > 0}
        busy={busy}
        typed={false}
        add={async () => true}
        next={() => {
          const list = draft.trim() ? commit(draft) : emails;
          if (!list) return input.current?.focus();
          if (!list.length) return next();
          api.reset();
          setConfirming(true);
        }}
      />
      {confirming && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) setConfirming(false);
          }}
        >
          <AlertDialogContent tripSheet>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {emails.length === 1
                  ? "Invite 1 person?"
                  : `Invite ${emails.length} people?`}
              </AlertDialogTitle>
              <AlertDialogDescription>
                They join as Members. No email is sent; they’ll find the invite
                in the app.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ul
              aria-label="People to invite"
              className="space-y-1 px-4 pb-4 text-sm leading-5 md:px-6"
            >
              {emails.map((email) => (
                <li key={email} className="[overflow-wrap:anywhere]">
                  {email}
                </li>
              ))}
            </ul>
            {api.error && (
              <div className="px-4 pb-4 md:px-6">
                <InvitationError error={api.error} />
              </div>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel className="min-h-11" disabled={busy}>
                Cancel
              </AlertDialogCancel>
              <Button
                className="min-h-11"
                disabled={busy}
                onClick={() => void send()}
              >
                {busy ? "Inviting…" : api.error ? "Try again" : "Invite"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
