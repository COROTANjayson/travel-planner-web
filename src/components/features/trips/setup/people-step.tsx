"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  InvitationError,
  useInvitationsApi,
} from "@/components/features/memberships/invitation-support";
import {
  addEmails,
  inviteEach,
} from "@/components/features/memberships/invite-form";
import {
  AddStep,
  AddedHead,
  AddedList,
  AddedRow,
  QuickAdds,
  StepFooter,
  noteClass,
  useDrawer,
  useNewRows,
  type SetupStepProps,
} from "@/components/features/trips/setup/setup-parts";
import { FormField } from "@/components/shared/form-field";
import { listMetaClass } from "@/components/shared/list-row";
import { Button } from "@/components/ui/button";
import { useApi } from "@/lib/api";
import {
  invitationStatus,
  joinUrl,
  memberLabel,
  participantName,
  type Companion,
} from "@/lib/memberships";

const roleLabel = (role: string) => role[0].toUpperCase() + role.slice(1);
const roleClass =
  "shrink-0 text-[13px] leading-5 font-medium text-muted-foreground";
type Draft = { email: string; name?: string };

/** Who's coming: people are listed here, then invited as Members on Continue. */
export function PeopleStep({
  trip,
  current,
  onFailure,
  next,
  back,
}: SetupStepProps) {
  const read = useApi();
  const api = useInvitationsApi(trip.id, onFailure);
  const drawer = useDrawer();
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
  const companions = useQuery({
    queryKey: ["travel-companions"],
    queryFn: ({ signal }) =>
      read<Companion[]>("/api/v1/me/travel-companions", { signal }),
    retry: false,
  });
  const waiting = (invitations.data ?? []).filter(
    (invitation) => invitationStatus(invitation) === "pending",
  );
  const others = (members.data ?? []).filter(
    (person) => person.user_id !== current.user_id,
  );
  const [drafts, setDraftState] = useState<Draft[]>([]);
  // Continue lists a typed address and sends in one go, before the next render.
  const latest = useRef<Draft[]>([]);
  const setDrafts = (all: Draft[]) => {
    latest.current = all;
    setDraftState(all);
  };
  const [email, setEmail] = useState("");
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const [copying, setCopying] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const busy = sending || api.pending;
  const taken = [
    ...(members.data ?? []).map((person) => person.email),
    ...waiting.map((invitation) => invitation.email),
  ];
  // By email, so a person keeps their row's id once the invite is sent.
  const fresh = useNewRows(
    members.data && invitations.data
      ? [...taken, ...drafts.map((draft) => draft.email)].filter(
          (address) => address !== null,
        )
      : undefined,
  );
  const listed = 1 + others.length + waiting.length + drafts.length;

  function list(text: string, name?: string) {
    const result = addEmails(
      drafts.map((draft) => draft.email),
      text,
      taken,
    );
    const known = new Set(drafts.map((draft) => draft.email));
    const added = result.list.filter((address) => !known.has(address));
    // One address typed in full reads as a sentence, not "Check paolo@example."
    setProblem(
      result.rest && !result.rest.includes(",")
        ? "Enter a full email, like name@example.com."
        : result.problem,
    );
    if (!added.length) return false;
    const all = [
      ...drafts,
      ...added.map((address) => ({ email: address, name })),
    ];
    setDrafts(all);
    setEmail(result.rest);
    if (result.rest) return false;
    drawer.setOpen(false);
    return true;
  }

  /** Invites everyone listed. False when someone is left, with the error shown. */
  async function send() {
    if (busy) return false;
    setSending(true);
    const all = latest.current;
    const sent = await inviteEach(
      all.map((draft) => draft.email),
      (address) => api.create(address, "member", false),
    );
    setSending(false);
    const rest = all.slice(sent);
    setDrafts(rest);
    return !rest.length;
  }

  async function copyLink() {
    setCopying(true);
    try {
      const link = await api.joinLink();
      await navigator.clipboard.writeText(
        joinUrl(link.token, window.location.origin),
      );
      toast.success("Link copied.");
    } catch {
      toast.error("Couldn’t copy the link. Please try again.");
    } finally {
      setCopying(false);
    }
  }

  const suggestions = (companions.data ?? [])
    .filter(
      (person) =>
        ![...taken, ...drafts.map((draft) => draft.email)].some(
          (address) => address?.toLowerCase() === person.email.toLowerCase(),
        ),
    )
    .slice(0, 3);
  const typed = !drawer.phone && !!email.trim();
  const form = (
    <>
      <div className="space-y-2">
        <FormField
          ref={input}
          id="invite-email"
          label="Invite by email"
          placeholder="name@example.com"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={!!problem}
          aria-describedby={problem ? "invite-problem" : "invite-help"}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setProblem("");
          }}
        />
        {problem ? (
          <p
            id="invite-problem"
            role="alert"
            className="text-[13px] leading-5 text-destructive"
          >
            {problem}
          </p>
        ) : (
          <p id="invite-help" className={listMetaClass}>
            They’ll see the invite when they sign in with this email.
          </p>
        )}
      </div>
      <QuickAdds
        title="Traveled with before"
        items={suggestions.map((person) => ({
          value: person.email,
          label: memberLabel(person),
        }))}
        onPick={(address) =>
          list(
            address,
            suggestions
              .find((person) => person.email === address)
              ?.display_name.trim() || undefined,
          )
        }
      />
    </>
  );
  const added = (
    <>
      <AddedHead
        title="On this trip"
        detail={listed > 1 ? `${listed} people` : undefined}
      />
      <AddedList label="People on this trip">
        <AddedRow
          title="You"
          sub={current.email ?? undefined}
          end={<span className={roleClass}>Owner</span>}
        />
        {others.map((person) => (
          <AddedRow
            key={person.user_id}
            title={participantName(person)}
            sub={person.email ?? undefined}
            end={<span className={roleClass}>{roleLabel(person.role)}</span>}
          />
        ))}
        {waiting.map((invitation) => (
          <AddedRow
            key={invitation.id}
            title={invitation.email}
            sub="Invited"
            disabled={busy}
            end={
              <span className={roleClass}>{roleLabel(invitation.role)}</span>
            }
            onRemove={() => void api.revoke(invitation.id).catch(() => {})}
          />
        ))}
        {drafts.map((draft) => (
          <AddedRow
            key={draft.email}
            fresh={fresh.includes(draft.email)}
            title={draft.name ?? draft.email}
            sub={draft.name ? draft.email : undefined}
            disabled={busy}
            end={<span className={roleClass}>Member</span>}
            onRemove={() => {
              setDrafts(drafts.filter((d) => d.email !== draft.email));
              api.reset();
            }}
          />
        ))}
      </AddedList>
      {trip.source_template_id && listed === 1 && (
        <p className={noteClass}>
          A template doesn’t bring people. Invite them now or later.
        </p>
      )}
    </>
  );
  const share = (
    <div className="flex items-center gap-3 md:py-3">
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-[15px] leading-5 font-medium">Share a link</p>
        <p className={listMetaClass}>
          Anyone with it joins as Member. Works for 7 days.
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={copying}
        onClick={() => void copyLink()}
      >
        Copy link
      </Button>
    </div>
  );
  return (
    <div className="space-y-7 laptop:space-y-4">
      <AddStep
        noun="person"
        filled={listed > 1}
        typed={typed}
        drawer={drawer}
        busy={busy}
        error={api.error && <InvitationError error={api.error} />}
        status=""
        onAdd={() => {
          if (list(email)) input.current?.focus();
        }}
        extra={share}
        added={added}
      >
        {form}
      </AddStep>
      <StepFooter
        step="people"
        filled={listed > 1 || typed}
        busy={busy}
        // A typed address is listed first; a bad one keeps the step open.
        typed={typed}
        add={async () => list(email)}
        label={
          drafts.length || typed
            ? `Invite ${drafts.length + (typed ? 1 : 0)} and continue`
            : undefined
        }
        next={async () => {
          if (!latest.current.length || (await send())) next();
        }}
        back={back}
      />
    </div>
  );
}
