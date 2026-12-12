"use client";

import { useState, type FormEvent } from "react";
import type { AssignableRole } from "@/lib/memberships";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  InvitationError,
  useInvitationsApi,
} from "@/components/features/memberships/invitation-support";
import {
  RoleSelect,
  roleHelp,
} from "@/components/features/memberships/role-select";

export function InviteForm({
  id,
  onFailure,
}: {
  id: number;
  onFailure: (error: Error) => void | Promise<void>;
}) {
  const api = useInvitationsApi(id, onFailure);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AssignableRole>("member");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (api.pending) return;
    try {
      const invitation = await api.create(email, role);
      if (invitation) {
        setEmail("");
      }
    } catch {
      /* The hook exposes a safe error below. */
    }
  }
  return (
    <div className="space-y-2">
      <form
        onSubmit={(event) => void create(event)}
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 md:grid-cols-[minmax(0,1fr)_8.25rem_auto]"
      >
        <div className="col-span-2 space-y-2 md:col-span-1">
          <Label
            htmlFor="invite-email"
            className="text-[0.8125rem] font-normal text-muted-foreground"
          >
            Email they sign in with
          </Label>
          <Input
            id="invite-email"
            className="bg-card md:min-h-12"
            placeholder="name@example.com"
            type="email"
            required
            maxLength={320}
            disabled={api.pending}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="min-w-0 self-end">
          <RoleSelect
            id="invite-role"
            label="Role"
            value={role}
            disabled={api.pending}
            onChange={setRole}
          />
        </div>
        <Button
          className="h-12 self-end px-5 font-semibold"
          type="submit"
          disabled={api.pending}
        >
          {api.pending ? "Inviting…" : "Invite"}
        </Button>
      </form>
      <p className="text-[0.8125rem] leading-5 text-muted-foreground">
        <span className="font-semibold text-foreground capitalize">{role}</span>{" "}
        {roleHelp[role].replace(/^Can/, "can")}. No email is sent; they&apos;ll
        find it in their Invitations.
      </p>
      {api.error && <InvitationError error={api.error} />}
    </div>
  );
}
