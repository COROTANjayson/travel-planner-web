"use client";

import { UsersIcon } from "@phosphor-icons/react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Tabs } from "@base-ui/react/tabs";
import { InviteSection } from "@/components/features/memberships/invite-section";
import { Participants } from "@/components/features/memberships/participants";
import { PendingInvitations } from "@/components/features/memberships/pending-invitations";
import { TripDialog } from "@/components/shared/trip-dialog";
import { TripError } from "@/components/shared/trip-states";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import type { ApiUser } from "@/lib/api";
import { participantInitials, type Participant } from "@/lib/memberships";
import type { Trip } from "@/lib/trips";

const tab =
  "flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-sm";

// Both panels share one grid cell and the inactive one is only invisible (Base UI
// already makes it inert), so the dialog keeps the taller tab's height. The
// `hidden` attribute is turned off because preflight's display:none !important
// can't be overridden from the utilities layer.
const panel = ({ hidden }: { hidden: boolean }) =>
  cn("col-start-1 row-start-2 min-w-0", hidden && "invisible");

export function TripPeopleDialog({
  id,
  trip,
  members,
  me,
  current,
  canManage,
  peopleOpen,
  setPeopleOpen,
  setPermissionBlocked,
  handleFailure,
}: {
  id: number;
  trip?: Pick<Trip, "name" | "start_date" | "end_date">;
  members: UseQueryResult<Participant[]>;
  me: UseQueryResult<ApiUser | undefined>;
  current?: Participant;
  canManage: boolean;
  peopleOpen: boolean;
  setPeopleOpen: (open: boolean) => void;
  setPermissionBlocked: (blocked: boolean) => void;
  handleFailure: (error: Error) => void | Promise<void>;
}) {
  const participants = members.isPending ? (
    <p role="status">Loading participants...</p>
  ) : members.isError ? (
    <TripError
      error={members.error}
      retry={() =>
        void members.refetch().then((result) => {
          if (result.isSuccess) setPermissionBlocked(false);
        })
      }
      pending={members.isFetching}
    />
  ) : (
    <Participants
      id={id}
      participants={members.data}
      current={current}
      onFailure={handleFailure}
    />
  );
  return (
    <TripDialog
      title="People"
      className="data-[nested-dialog-open]:opacity-0 md:max-w-[560px]"
      mobilePresentation="tall-sheet"
      // The header is already as tall as the close button; skip the extra gap.
      bodyClassName="pt-2 md:pt-2"
      itineraryStyle
      focusTitleOnChange
      initialFocus={false}
      keepMounted
      open={peopleOpen}
      onOpenChange={setPeopleOpen}
      trigger={
        <Button
          variant="ghost"
          className="trip-people min-h-11 [&[data-slot='button']]:[border-radius:9999px] [&[data-slot='button']]:[padding-inline:0.375rem]"
          aria-label={
            members.data ? `People, ${members.data.length}` : "People"
          }
        >
          {members.data?.length ? (
            <span
              aria-hidden="true"
              className="trip-people-avatars [display:flex] [&>span]:[display:grid] [&>span]:[min-width:2rem] [&>span]:[min-height:2rem] [&>span]:[place-items:center] [&>span]:[border:2px_solid_var(--background)] [&>span]:[border-radius:9999px] [&>span]:[background:var(--trip-sea)] [&>span]:[color:var(--foreground)] [&>span]:[padding-inline:0.125rem] [&>span]:[font-size:0.6875rem] [&>span]:[font-weight:600] [&_>_span_+_span]:[margin-left:-0.5rem]"
            >
              {members.data.slice(0, 3).map((person) => (
                <span key={person.user_id}>{participantInitials(person)}</span>
              ))}
              {members.data.length > 3 && (
                <span>+{members.data.length - 3}</span>
              )}
            </span>
          ) : (
            <>
              <UsersIcon aria-hidden="true" />
              People
            </>
          )}
        </Button>
      }
    >
      <div className="space-y-4 md:space-y-5">
        {/* Without the signed-in user the role is unknown; say so instead of
            silently hiding the owner's tools. */}
        {!me.data && me.isError && (
          <TripError
            title="Your account couldn't load."
            error={me.error}
            retry={() => void me.refetch()}
            pending={me.isFetching}
          />
        )}
        {canManage ? (
          // Separate tabs so a long member list never buries the invite tools.
          <Tabs.Root defaultValue="members" className="grid grid-cols-1 gap-5">
            <Tabs.List
              aria-label="People"
              className="row-start-1 flex gap-1 rounded-full bg-muted p-1"
            >
              <Tabs.Tab className={tab} value="members">
                Members
                {members.data && (
                  <span className="text-xs text-muted-foreground">
                    {members.data.length}
                  </span>
                )}
              </Tabs.Tab>
              <Tabs.Tab className={tab} value="invite">
                Invite
              </Tabs.Tab>
            </Tabs.List>
            {/* keepMounted keeps a typed email when switching tabs. */}
            <Tabs.Panel
              value="members"
              keepMounted
              hidden={false}
              className={panel}
            >
              <div className="space-y-8">
                {participants}
                <PendingInvitations id={id} onFailure={handleFailure} />
              </div>
            </Tabs.Panel>
            <Tabs.Panel
              value="invite"
              keepMounted
              hidden={false}
              className={panel}
            >
              <InviteSection
                id={id}
                trip={trip}
                travelers={members.data?.length}
                onFailure={handleFailure}
              />
            </Tabs.Panel>
          </Tabs.Root>
        ) : (
          participants
        )}
      </div>
    </TripDialog>
  );
}
