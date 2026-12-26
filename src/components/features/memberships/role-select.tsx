"use client";

import type { AssignableRole } from "@/lib/memberships";

export const roleHelp: Record<AssignableRole, string> = {
  editor: "Can change the trip, activities, prep tasks, and all expenses",
  member: "Can view plans, take prep tasks, and record expenses and payments",
  viewer: "Can view the trip but can't change anything",
};
