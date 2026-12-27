"use client";

import { useAuth0 } from "@auth0/auth0-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function LandingLogin() {
  const { isAuthenticated, isLoading, loginWithRedirect, error } = useAuth0();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  async function signIn() {
    setFailed(false);
    setPending(true);
    try {
      await loginWithRedirect({ appState: { returnTo: "/trips" } });
    } catch {
      setFailed(true);
      setPending(false);
    }
  }
  return (
    <div className="relative shrink-0 text-[15px] font-bold lg:text-[1.04167cqw]">
      {isAuthenticated ? (
        <Link
          href="/trips"
          className="inline-flex min-h-11 items-center rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          My trips
        </Link>
      ) : (
        <Button
          variant="ghost"
          disabled={isLoading || pending}
          onClick={() => void signIn()}
          className="min-h-11 min-w-0 px-0 text-inherit font-bold hover:bg-transparent hover:text-white hover:underline focus-visible:ring-white"
        >
          {pending ? "Logging in…" : "Log in"}
        </Button>
      )}
      {(failed || error) && (
        <p
          role="alert"
          className="absolute top-full right-0 z-20 w-64 rounded-xl bg-card p-3 text-sm font-normal text-destructive"
        >
          Unable to log in. Please try again.
        </p>
      )}
    </div>
  );
}
