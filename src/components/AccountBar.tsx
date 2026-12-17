"use client";

import { useEffect, useState } from "react";

export function AccountBar({ onAuth }: { onAuth?: () => void }) {
  const [email, setEmail] = useState<string | null>(null);
  const [draftEmail, setDraftEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    void fetch("/api/account")
      .then((response) => response.json())
      .then((body: { email?: string | null }) => setEmail(body.email ?? null))
      .catch(() => setEmail(null));
  };

  useEffect(() => {
    load();
  }, []);

  const submit = (action: "login" | "register" | "logout") => {
    setBusy(true);
    setError(null);
    void fetch("/api/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        email: draftEmail,
        password,
      }),
    })
      .then(async (response) => {
        const body = (await response.json()) as { email?: string | null; error?: string };
        if (!response.ok) {
          throw new Error(body.error || "Could not do that.");
        }
        setEmail(body.email ?? null);
        setPassword("");
        onAuth?.();
      })
      .catch((caught: Error) => setError(caught.message))
      .finally(() => setBusy(false));
  };

  if (email) {
    return (
      <div className="account-bar">
        <p className="account-bar__status">Signed in as {email}</p>
        <a className="account-bar__link" href="/api/account/export">
          Download mine
        </a>
        <button type="button" disabled={busy} onClick={() => submit("logout")}>
          Log out
        </button>
      </div>
    );
  }

  return (
    <form
      className="account-bar"
      onSubmit={(event) => {
        event.preventDefault();
        submit("login");
      }}
    >
      <p className="account-bar__status">
        Optional account. The map stays public; this keeps a year of your clips together.
      </p>
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          value={draftEmail}
          onChange={(event) => setDraftEmail(event.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <button type="submit" disabled={busy}>
        Log in
      </button>
      <button type="button" disabled={busy} onClick={() => submit("register")}>
        Create account
      </button>
      {error ? <p className="archive__error">{error}</p> : null}
    </form>
  );
}
