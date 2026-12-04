"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { AuthSession, loginAccount, registerAccount } from "@/lib/roadscan-api";

type Mode = "login" | "register";
type FieldProps = {
  mode: Mode; email: string; username: string; password: string; showPassword: boolean;
  setEmail: (value: string) => void; setUsername: (value: string) => void;
  setPassword: (value: string) => void; setShowPassword: (value: boolean) => void;
};

/** Own credential entry and call the cookie-backed authentication API. */
export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const session: AuthSession = mode === "register"
        ? await registerAccount(email.trim(), username.trim(), password)
        : await loginAccount(email.trim(), password);
      toast.success(mode === "register" ? "Account created successfully" : "Signed in successfully", { description: `Welcome, ${session.user.username}!` });
      router.push(session.user.role === "admin" ? "/admin" : "/");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Account request failed.";
      setError(message); toast.error("Authentication failed", { description: message });
    } finally { setBusy(false); }
  }

  return (
    <section className="rs-account-card" aria-labelledby="account-heading">
      <AuthHeading mode={mode} />
      <AuthTabs mode={mode} onChange={(next) => { setMode(next); setError(""); }} />
      <form className="rs-form" onSubmit={submit}>
        <AuthFields {...{ mode, email, username, password, showPassword, setEmail, setUsername, setPassword, setShowPassword }} />
        {error && <AuthError message={error} />}
        <AuthSubmit mode={mode} busy={busy} />
      </form>
      <div className="rs-account-footer-note"><ShieldCheck size={15} /><span>Your account is used to attach and verify submitted road reports.</span></div>
    </section>
  );
}

function AuthHeading({ mode }: { mode: Mode }) {
  return (
    <div className="rs-account-header">
      <h1 id="account-heading">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p>Sign in to report road defects and help improve road safety across Algeria.</p>
    </div>
  );
}

function AuthTabs({ mode, onChange }: { mode: Mode; onChange: (value: Mode) => void }) {
  return (
    <div className="rs-account-tabs" role="tablist" aria-label="Account options">
      {(["login", "register"] as const).map((value) => (
        <button key={value} type="button" role="tab" aria-selected={mode === value} className={`rs-account-tab ${mode === value ? "active" : ""}`} onClick={() => onChange(value)}>
          {value === "login" ? "Sign in" : "Create account"}
        </button>
      ))}
    </div>
  );
}

function AuthFields(props: FieldProps) {
  return (
    <>
      {props.mode === "register" && <DisplayNameField value={props.username} onChange={props.setUsername} />}
      <EmailField value={props.email} onChange={props.setEmail} />
      <PasswordField password={props.password} showPassword={props.showPassword} setPassword={props.setPassword} setShowPassword={props.setShowPassword} />
    </>
  );
}

function DisplayNameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="rs-field">
      <span className="rs-field-label">Display name</span>
      <div className="rs-input-wrap"><User size={16} className="rs-input-icon" /><input className="rs-input" required minLength={2} maxLength={60} autoComplete="nickname" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Your name" /></div>
    </label>
  );
}

function EmailField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="rs-field">
      <span className="rs-field-label">Email address</span>
      <div className="rs-input-wrap"><Mail size={16} className="rs-input-icon" /><input className="rs-input" required type="email" autoComplete="email" value={value} onChange={(event) => onChange(event.target.value)} placeholder="you@example.com" /></div>
    </label>
  );
}

function PasswordField({ password, showPassword, setPassword, setShowPassword }: Pick<FieldProps, "password" | "showPassword" | "setPassword" | "setShowPassword">) {
  return (
    <label className="rs-field">
      <span className="rs-field-label">Password</span>
      <div className="rs-input-wrap">
        <Lock size={16} className="rs-input-icon" />
        <input className="rs-input rs-input-has-toggle" required type={showPassword ? "text" : "password"} minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
        <button type="button" className="rs-pw-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </label>
  );
}

function AuthError({ message }: { message: string }) {
  return <div className="rs-msg rs-msg-error" role="alert"><CircleAlert size={16} /><span>{message}</span></div>;
}

function AuthSubmit({ mode, busy }: { mode: Mode; busy: boolean }) {
  return (
    <button className="rs-primary rs-account-submit" type="submit" disabled={busy}>
      {busy ? <><span className="rs-spinner" /><span>Please wait…</span></> : <><span>{mode === "login" ? "Sign in" : "Create account"}</span><ArrowRight size={18} /> </>}
    </button>
  );
}
