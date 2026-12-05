"use client";

import { useAuth0 } from "@auth0/auth0-react";

export function AuthMessage() {
  const { isAuthenticated, isLoading } = useAuth0();
  if (isLoading) return null;

  return (
    <p className="mt-4 text-sm text-muted-foreground">
      {isAuthenticated
        ? "Create a trip to save your plans and invite your people."
        : "Sign in to save your plans and invite your people."}
    </p>
  );
}
