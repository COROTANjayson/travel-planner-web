"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { invitationStatus } from "@/lib/memberships";
import { CompanionPicker } from "@/components/features/memberships/companion-picker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  InvitationError,
  useInvitationsApi,
} from "@/components/features/memberships/invitation-support";

/** Splits on commas, semicolons, spaces and new lines; keeps order, drops repeats. */
export function parseEmails(text: string) {
  const seen = new Set<string>();
  return text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .filter((email) => {
      const key = email.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Sends one at a time (the API takes one invitation per call) and stops at the
 * first failure. Returns how many went out, so the rest can stay in the box. */
export async function inviteEach(
  emails: string[],
  create: (email: string) => Promise<unknown>,
) {
  let sent = 0;
  try {
    for (const email of emails) {
      await create(email);
      sent++;
    }
  } catch {
    /* The caller shows the hook's safe error. */
  }
  return sent;
}

const looksLikeEmail = (email: string) =>
  email.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/**
 * Adds what is typed to a list of addresses. A bad address stays as text to
 * fix; one already on the trip or invited is left out. Both say why.
 */
export function addEmails(
  list: string[],
  text: string,
  taken: (string | null | undefined)[],
) {
  const skip = new Set(
    [...list, ...taken].map((email) => email?.toLowerCase()),
  );
  const next = [...list];
  const rest: string[] = [];
  const problems: string[] = [];
  for (const email of parseEmails(text)) {
    const key = email.toLowerCase();
    if (!looksLikeEmail(email)) {
      rest.push(email);
      problems.push(`Check ${email}.`);
    } else if (skip.has(key)) {
      if (!list.some((e) => e.toLowerCase() === key))
        problems.push(`${email} is already on the trip or invited.`);
    } else {
      skip.add(key);
      next.push(email);
    }
  }
  return { list: next, rest: rest.join(", "), problem: problems.join(" ") };
}

/** Owner invites one or many people at once; everyone joins as Member. */
export function InviteForm({
  id,
  onFailure,
}: {
  id: number;
  onFailure: (error: Error) => void | Promise<void>;
}) {
  const api = useInvitationsApi(id, onFailure);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string>();
  const [sending, setSending] = useState(false);
  // Same keys as the People dialog's lists, so these read the shared cache.
  const members = useQuery({
    queryKey: ["trip", id, "members"],
    queryFn: ({ signal }) => api.members(signal),
    retry: false,
  });
  const invitations = useQuery({
    queryKey: ["trip", id, "invitations"],
    queryFn: ({ signal }) => api.invitations(signal),
    retry: false,
  });
  const taken = [
    ...(members.data ?? []).map((person) => person.email),
    ...(invitations.data ?? [])
      .filter((invitation) => invitationStatus(invitation) === "pending")
      .map((invitation) => invitation.email),
  ];
  const typed = parseEmails(text);
  // Suggestions follow the address being typed, not the ones already entered.
  const last = /[\s,;]$/.test(text) ? "" : (typed.at(-1) ?? "");
  const busy = sending || api.pending;
  const ready = typed.filter(looksLikeEmail).length;

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const takenSet = new Set(taken.map((email) => email?.toLowerCase()));
    const emails = typed.filter((email) => !takenSet.has(email.toLowerCase()));
    const invalid = emails.filter((email) => !looksLikeEmail(email));
    if (invalid.length) {
      setProblem(`Check ${invalid.join(", ")}.`);
      return;
    }
    if (!emails.length) {
      setProblem(
        typed.length
          ? "Everyone listed is already on the trip or invited."
          : "Enter at least one email.",
      );
      return;
    }
    setProblem(undefined);
    setSending(true);
    const sent = await inviteEach(emails, (email) =>
      api.create(email, "member", false),
    );
    setSending(false);
    // Keep whatever failed or wasn't sent, so nothing typed is lost.
    setText(emails.slice(sent).join(", "));
    if (sent)
      toast.success(
        sent === 1 ? "Invitation created." : `${sent} invitations created.`,
      );
  }

  return (
    <div className="space-y-2">
      <form
        onSubmit={(event) => void create(event)}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
      >
        {/* The label doubles as the section title: one name for one field. */}
        <div className="min-w-0 space-y-2.5">
          <Label
            htmlFor="invite-email"
            className="text-[0.9375rem] leading-[22px] font-semibold"
          >
            Invite by email
          </Label>
          {/* Grows with its content so every address stays visible on phones. */}
          <textarea
            id="invite-email"
            rows={1}
            className="block max-h-36 min-h-12 w-full min-w-0 resize-none rounded-lg border border-input bg-card px-3 py-2.5 text-base leading-6 [field-sizing:content] outline-none placeholder:text-muted-foreground/90 focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
            placeholder="Emails, separated by commas"
            // An address list, not prose: keep grammar extensions out.
            data-gramm="false"
            data-gramm_editor="false"
            data-enable-grammarly="false"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            required
            aria-describedby="invite-help"
            aria-invalid={problem ? true : undefined}
            disabled={busy}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setProblem(undefined);
            }}
            onKeyDown={(event) => {
              // Enter sends, like a one-line field; Shift+Enter adds a line.
              if (event.key !== "Enter" || event.shiftKey) return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
          />
        </div>
        <Button
          size="lg"
          className="px-5 font-semibold"
          type="submit"
          disabled={busy}
        >
          {busy ? "Inviting…" : ready > 1 ? `Invite ${ready}` : "Invite"}
        </Button>
      </form>
      <p
        id="invite-help"
        className="text-[0.8125rem] leading-5 text-muted-foreground"
      >
        Use the email they sign in with. They join as Member. No email is sent.
      </p>
      {problem && (
        <p role="alert" className="text-[0.8125rem] leading-5 text-destructive">
          {problem}
        </p>
      )}
      <CompanionPicker
        query={last}
        exclude={[...taken, ...typed]}
        onPick={(email) =>
          setText(
            [...(last ? typed.slice(0, -1) : typed), email].join(", ") + ", ",
          )
        }
      />
      {api.error && <InvitationError error={api.error} />}
    </div>
  );
}
