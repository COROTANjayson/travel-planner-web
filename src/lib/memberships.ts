"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, useApi } from "@/lib/api";
import { toast } from "sonner";

export type TripRole = "owner" | "editor" | "member" | "viewer";
export type AssignableRole = Exclude<TripRole, "owner">;
export interface Participant {
  user_id: number;
  email: string | null;
  display_name: string;
  role: TripRole;
}
/** Someone who shares, or shared, a trip with the signed-in user. */
export interface Companion {
  user_id: number;
  email: string;
  display_name: string;
}
export interface Invitation {
  id: number;
  trip_id: number;
  email: string;
  role: AssignableRole;
  invited_by_user_id: number;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  declined_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface ReceivedInvitation {
  id: number;
  trip_id: number;
  trip_name: string;
  destination: string;
  start_date: string;
  end_date: string;
  role: AssignableRole;
  inviter_name: string;
  expires_at: string;
}
export interface JoinLink {
  role: AssignableRole;
  token: string;
  expires_at: string;
}
/** What a join code shows before sign-in; the API sends nothing else. */
export interface JoinPreview {
  trip_id: number;
  trip_name: string;
  destination: string;
  start_date: string;
  end_date: string;
  time_zone: string;
  inviter_name: string;
  traveler_count: number;
  role: AssignableRole;
  expires_at: string;
}
/** Public: the code goes in the body, never the URL, so it stays out of request logs. A dead code is `null`. */
export async function fetchJoinPreview(
  token: string,
  signal?: AbortSignal,
): Promise<JoinPreview | null> {
  const response = await fetch("/api/v1/join/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
    signal,
  });
  if (response.status === 404) return null;
  if (!response.ok)
    throw new ApiError(
      response.status,
      "Unable to load this trip. Please try again.",
    );
  return (await response.json()) as JoinPreview;
}
export const joinUrl = (token: string, origin: string) =>
  `${origin}/join/${token}`;
export const acceptanceError =
  "This invitation is no longer available. Refresh your invitations and try again.";
type NamedPerson = Pick<Participant, "display_name" | "email">;
export const participantName = (person: NamedPerson) =>
  person.display_name.trim() || "Traveler";
/**
 * A name for trip screens, where members already see each other's emails:
 * people without a name would all read "Traveler", so their email tells them apart.
 * Never use it outside a trip (shared templates show no emails).
 */
export const memberLabel = (person: NamedPerson) =>
  person.display_name.trim() ||
  (person.email ? `Traveler (${person.email})` : "Traveler");
export const participantInitials = (person: NamedPerson) => {
  const words = participantName(person).split(/\s+/);
  const first = Array.from(words[0])[0] ?? "";
  const last = words.length > 1 ? Array.from(words.at(-1)!)[0] : "";
  return `${first}${last}`.toUpperCase();
};
export function invitationStatus(invitation: Invitation, now = Date.now()) {
  return invitation.revoked_at
    ? "revoked"
    : invitation.accepted_at
      ? "accepted"
      : invitation.declined_at
        ? "declined"
        : Date.parse(invitation.expires_at) <= now
          ? "expired"
          : "pending";
}
const relativeTime = new Intl.RelativeTimeFormat("en");
export function invitationExpiry(
  invitation: Pick<Invitation, "expires_at">,
  now = Date.now(),
) {
  const hours = Math.ceil(
    (Date.parse(invitation.expires_at) - now) / 3_600_000,
  );
  return `Expires ${
    hours < 24
      ? relativeTime.format(hours, "hour")
      : relativeTime.format(Math.round(hours / 24), "day")
  }`;
}
export function permissions(role?: TripRole) {
  return {
    manage: role === "owner",
    edit: role === "owner" || role === "editor",
    leave: !!role && role !== "owner",
  };
}

export function useMembershipsApi(
  tripID?: number,
  onFailure?: (error: Error) => void | Promise<void>,
) {
  const api = useApi();
  const client = useQueryClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const base = `/api/v1/trips/${tripID}`;
  const membersKey = ["trip", tripID, "members"];
  const invitationsKey = ["trip", tripID, "invitations"];
  const joinLinkKey = ["trip", tripID, "join-link"];
  async function read<T>(path: string, signal?: AbortSignal) {
    const data = await api<T>(path, { signal });
    if (data === undefined)
      throw new ApiError(500, "Unable to load data. Please try again.");
    return data;
  }
  async function mutate<T>(
    path: string,
    method: string,
    body: object | undefined,
    kind:
      | "members"
      | "invitations"
      | "joinLink"
      | "join"
      | "leave"
      | "accept"
      | "decline",
    successMessage?: string,
  ): Promise<T | undefined> {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await api<T>(path, {
        method,
        ...(body
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (kind === "leave") {
        await client.cancelQueries({ queryKey: ["trip", tripID] });
        client.removeQueries({ queryKey: ["trip", tripID] });
      }
      await Promise.all(
        kind === "invitations"
          ? [client.invalidateQueries({ queryKey: invitationsKey })]
          : kind === "joinLink"
            ? [client.invalidateQueries({ queryKey: joinLinkKey })]
            : [
                ...(kind === "accept" || kind === "decline"
                  ? [client.invalidateQueries({ queryKey: ["invitations"] })]
                  : []),
                ...(kind !== "decline"
                  ? [client.invalidateQueries({ queryKey: ["trips"] })]
                  : []),
                ...(kind === "members"
                  ? [
                      client.invalidateQueries({ queryKey: membersKey }),
                      client.invalidateQueries({
                        queryKey: ["trip", tripID],
                        exact: true,
                      }),
                      client.invalidateQueries({
                        queryKey: ["trip", tripID, "prep"],
                      }),
                    ]
                  : []),
              ],
      );
      if (successMessage) toast.success(successMessage);
      return result;
    } catch (cause) {
      const failure =
        kind === "accept" || kind === "decline"
          ? new ApiError(
              cause instanceof ApiError ? cause.status : 500,
              cause instanceof ApiError && [400, 404].includes(cause.status)
                ? acceptanceError
                : `Unable to ${kind === "accept" ? "accept" : "decline"} this invitation. Please try again.`,
            )
          : cause instanceof ApiError
            ? cause
            : new Error("Something went wrong. Please try again.");
      setError(failure);
      await onFailure?.(failure);
      if (
        (kind === "accept" || kind === "decline") &&
        failure instanceof ApiError &&
        [400, 403, 404, 409].includes(failure.status)
      ) {
        await client.invalidateQueries({ queryKey: ["invitations"] });
      }
      if (
        failure instanceof ApiError &&
        [403, 404, 409].includes(failure.status) &&
        tripID !== undefined
      ) {
        await client.invalidateQueries({ queryKey: membersKey });
        if (kind === "invitations" && failure.status !== 403)
          await client.invalidateQueries({ queryKey: invitationsKey });
      }
      throw failure;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return {
    pending,
    error,
    reset: () => setError(null),
    members: (signal?: AbortSignal) =>
      read<Participant[]>(`${base}/members`, signal),
    invitations: async (signal?: AbortSignal) => {
      const result: Invitation[] = [];
      for (let offset = 0; ; offset += 100) {
        const page = await read<Invitation[]>(
          `${base}/invitations?status=pending&limit=100&offset=${offset}`,
          signal,
        );
        result.push(...page);
        if (page.length < 100) return result;
      }
    },
    create: (email: string, role: AssignableRole, notify = true) =>
      mutate<Invitation>(
        `${base}/invitations`,
        "POST",
        { email: email.trim(), role },
        "invitations",
        notify ? "Invitation created." : undefined,
      ),
    revoke: (id: number) =>
      mutate<void>(
        `${base}/invitations/${id}`,
        "DELETE",
        undefined,
        "invitations",
      ),
    updateRole: (id: number, role: AssignableRole) =>
      mutate<Participant>(
        `${base}/members/${id}`,
        "PUT",
        { role },
        "members",
        "Participant role updated.",
      ),
    remove: (id: number, leave = false) =>
      mutate<void>(
        `${base}/members/${id}`,
        "DELETE",
        undefined,
        leave ? "leave" : "members",
        leave ? undefined : "Participant removed.",
      ),
    transfer: (id: number) =>
      mutate<void>(
        `${base}/transfer-ownership`,
        "POST",
        { user_id: id },
        "members",
        "Ownership transferred.",
      ),
    receivedInvitations: (signal?: AbortSignal) =>
      read<ReceivedInvitation[]>("/api/v1/invitations", signal),
    decline: (id: number) =>
      mutate<void>(
        `/api/v1/invitations/${id}/decline`,
        "POST",
        undefined,
        "decline",
        "Invitation declined.",
      ),
    accept: (id: number) =>
      mutate<Participant>(
        `/api/v1/invitations/${id}/accept`,
        "POST",
        undefined,
        "accept",
        "Invitation accepted.",
      ),
    /** The trip's active join code; makes a member code when there is none or it expired. */
    joinLink: async (signal?: AbortSignal) => {
      try {
        return await read<JoinLink>(`${base}/join-link`, signal);
      } catch (cause) {
        if (!(cause instanceof ApiError && cause.status === 404)) throw cause;
      }
      const made = await api<JoinLink>(`${base}/join-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "member" }),
        signal,
      });
      if (!made)
        throw new ApiError(500, "Unable to load data. Please try again.");
      return made;
    },
    /** Also the reset: the API revokes the previous code. */
    createJoinLink: (role: AssignableRole, successMessage?: string) =>
      mutate<JoinLink>(
        `${base}/join-link`,
        "POST",
        { role },
        "joinLink",
        successMessage,
      ),
    join: (token: string) =>
      mutate<Participant>("/api/v1/join", "POST", { token }, "join"),
  };
}
