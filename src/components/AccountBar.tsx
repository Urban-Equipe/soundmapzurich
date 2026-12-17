"use client";

import { useEffect, useState } from "react";

export function AccountBar({ onAuth }: { onAuth?: () => void }) {
  const [email, setEmail] = useState<string | null>(null);
  const [draftEmail, setDraftEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/account")
      .then((response) => response.json())
      .then((body: { email?: string | null }) => setEmail(body.email ?? null))
      .catch(() => setEmail(null));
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
        <p className="account-bar__status">{email}</p>
        <a className="account-bar__link" href="/api/account/export">
          Download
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
      <input
        type="email"
        autoComplete="email"
        aria-label="Email"
        placeholder="Email"
        value={draftEmail}
        onChange={(event) => setDraftEmail(event.target.value)}
      />
      <input
        type="password"
        autoComplete="current-password"
        aria-label="Password"
        placeholder="Password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <button type="submit" disabled={busy}>
        Log in
      </button>
      <button type="button" disabled={busy} onClick={() => submit("register")}>
        Create
      </button>
      {error ? <p className="archive__error">{error}</p> : null}
    </form>
  );
}
