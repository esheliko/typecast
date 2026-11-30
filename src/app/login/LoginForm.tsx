"use client";
import { useRef, useState, useTransition } from "react";
import { signIn } from "./actions";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const pw = useRef<HTMLInputElement>(null);
  const em = useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    start(async () => {
      const r = await signIn(email, password);
      if (!r?.error) return;
      setError(r.error);
      // Put the cursor where the fix is: the password when an email was typed, else the email.
      const el = email.trim() ? pw.current : em.current;
      el?.focus(); el?.select();
    });
  }
  return (
    <form onSubmit={submit}>
      <p className="muted" style={{ margin: 0 }}>Sign in to your Typecast library.</p>
      <label className="l" htmlFor="email" style={{ margin: 0 }}>Email</label>
      <input ref={em} id="email" type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-invalid={error ? true : undefined} aria-describedby={error ? "login-err" : undefined} />
      <label className="l" htmlFor="password" style={{ margin: 0 }}>Password</label>
      <div className="pw-wrap">
        <input ref={pw} id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? "login-err" : undefined} />
        <button type="button" className="pw-toggle" aria-controls="password" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
      </div>
      <p id="login-err" className="err login-err" role="alert" aria-live="assertive">{error}</p>
      <button className="btn gold login-go" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <p className="small muted login-invite">Accounts are invite-only. No account yet? Ask the person who shared Typecast with you to add you.</p>
    </form>
  );
}
