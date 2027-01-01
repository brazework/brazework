"use client";
import { AnimatePresence, motion } from "motion/react";
import { Check, Eye, EyeOff, Hammer, KeyRound, Loader2, Mail, MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { confirmWithCode, logIn, logInWithCode, requestPasswordReset, resendConfirmation, sendLoginCode, signUp, updatePassword, type AuthState } from "./actions";
import { forgetLastSignIn, readLastSignIn, saveLastSignIn, type LastSignIn } from "@/lib/last-signin";
import { SignupSteps } from "@/components/signup-steps";
import { submitWithoutReset } from "@/lib/submit";
import { oauthMessage, type ProviderId } from "@/lib/oauth";
import { ProviderButtons } from "./provider-buttons";
import { readWayIn, rememberWayIn, type WayIn } from "@/lib/signup-path";
import { goalFromCookie, readGoalCookie } from "@/lib/way";
import { whoJustSigned } from "@/lib/signer-ease";
import { useWay } from "@/components/auth/way-panel";

function ErrorLine({ message }: { message: string }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.p role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

// How strong a new password is: 8+ characters is the rule; length and variety earn the rest.
function strength(pw: string) {
  if (pw.length < 8) return { score: pw ? 1 : 0, label: pw ? `${8 - pw.length} more character${8 - pw.length === 1 ? "" : "s"}` : "" };
  const score = 1 + (pw.length >= 12 ? 1 : 0) + (/[a-z]/.test(pw) && /[A-Z]/.test(pw) ? 1 : 0) + (/[\d\W_]/.test(pw) ? 1 : 0);
  return { score, label: ["", "Okay", "Good", "Strong", "Very strong"][score] };
}

function PasswordInput({ id, name, autoComplete, autoFocus, meter = false }: { id?: string; name: string; autoComplete: string; autoFocus?: boolean; meter?: boolean }) {
  const [show, setShow] = useState(false);
  const [value, setValue] = useState("");
  const [caps, setCaps] = useState(false);
  const s = strength(value);
  const watchCaps = (e: React.KeyboardEvent) => setCaps(e.getModifierState("CapsLock"));
  return (
    <div>
    <div className="relative">
      <input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} autoFocus={autoFocus} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={watchCaps} onKeyUp={watchCaps} onBlur={() => setCaps(false)} className={cn(inputCls, "pr-11")} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-faint transition hover:text-text"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
    {caps && <p role="status" className="mt-1.5 text-xs text-amber-500">Caps Lock is on</p>}
    {meter && value && (
      <div className="mt-2 flex items-center gap-2" aria-live="polite">
        <span className="flex flex-1 gap-1" aria-hidden="true">{[1, 2, 3, 4].map((i) => <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= s.score ? (value.length < 8 ? "bg-danger" : s.score >= 3 ? "bg-ok" : "bg-amber-500") : "bg-raised")} />)}</span>
        <span className={cn("w-28 text-right text-xs", value.length < 8 ? "text-danger" : "text-muted")}>{s.label}</span>
      </div>
    )}
    </div>
  );
}

function Notice({ tone, children }: { tone: "ok" | "danger"; children: React.ReactNode }) {
  return (
    <p className={cn("flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm", tone === "ok" ? "border-ok/30 bg-ok/10 text-ok" : "border-danger/30 bg-danger/10 text-danger")}>
      {children}
    </p>
  );
}

// Log in: Google / GitHub / LinkedIn when they're on, then email and password, or a 6-digit code by
// email instead of the password. The method used last on this device is marked and its email filled
// in (lib/last-signin.ts, this browser only).
export function LoginForm({ next, confirmed, resetExpired, linkExpired, providers = [], oauth }: { next?: string; confirmed?: boolean; resetExpired?: boolean; linkExpired?: boolean; providers?: ProviderId[]; oauth?: string }) {
  const [mode, setMode] = useState<"password" | "code">("password");
  const [email, setEmail] = useState("");
  const [remembered, setRemembered] = useState<LastSignIn | null>(null);
  useEffect(() => {
    const last = readLastSignIn();
    if (!last) return;
    /* eslint-disable react-hooks/set-state-in-effect -- localStorage exists only after hydration */
    setRemembered(last);
    if (last.email) setEmail(last.email);
    if (last.method === "code") setMode("code");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  const forget = () => { forgetLastSignIn(); setRemembered(null); setEmail(""); setMode("password"); };
  const joining = next?.startsWith("/join/");
  return (
    <div className="rise-in flex flex-col gap-5">
      <div>
        <h1 className="text-[2.25rem] leading-[1.05] font-[380] tracking-[-0.04em] text-balance">{joining ? "Log in to join the club" : "Welcome back"}</h1>
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted">{joining ? "Your invite is waiting. Log in and you'll land in the club." : next && next !== "/feed" ? "Log in to pick up where you left off." : "Your record is where you left it."}</p>
      </div>
      {confirmed && <Notice tone="ok"><MailCheck className="size-4 shrink-0" /> Your email is confirmed. Log in to continue.</Notice>}
      {linkExpired && <Notice tone="danger">That link was already used or has expired. Log in below, or have a new code emailed to you.</Notice>}
      {resetExpired && <Notice tone="danger">Open the reset link in the same browser where you asked for it, or <Link href="/forgot" className="underline">ask for a new one</Link>.</Notice>}
      {oauthMessage(oauth) && <Notice tone="danger">{oauthMessage(oauth)}</Notice>}
      <ProviderButtons providers={providers} from="login" next={next} />
      {mode === "password"
        ? <PasswordLogin next={next} email={email} setEmail={setEmail} providers={providers} lastUsed={remembered?.method === "password"} onCode={() => setMode("code")} />
        : <CodeLogin next={next} email={email} setEmail={setEmail} lastUsed={remembered?.method === "code"} onPassword={() => setMode("password")} />}
      <div className="flex flex-col gap-1.5 text-sm text-muted">
        {remembered?.email && <p>Not {remembered.email}? <button type="button" onClick={forget} className="text-accent hover:underline">Use a different account</button></p>}
        <p>New to Brazework? <Link href="/signup" className="text-accent hover:underline">Create an account</Link></p>
      </div>
    </div>
  );
}

function LastUsed() {
  return <span className="ml-2 rounded-md bg-accent/10 px-1.5 py-0.5 text-[11px] font-medium text-accent">Last used</span>;
}

function PasswordLogin({ next, email, setEmail, providers, lastUsed, onCode }: { next?: string; email: string; setEmail: (v: string) => void; providers: ProviderId[]; lastUsed: boolean; onCode: () => void }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(logIn, { message: "" });
  const [resent, setResent] = useState("");
  const [resending, resend] = useTransition();
  return (
    <form onSubmit={(e) => { saveLastSignIn({ method: "password", email }); submitWithoutReset(action)(e); }} className="flex flex-col gap-5">
      <input type="hidden" name="next" value={next ?? "/feed"} />
      <Field label="Email"><input name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} required autoFocus={!email} /></Field>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <label htmlFor="login-password" className="text-sm font-medium text-text-2">Password{lastUsed && <LastUsed />}</label>
          <Link href="/forgot" className="text-xs text-accent hover:underline">Forgot password?</Link>
        </div>
        <PasswordInput id="login-password" name="password" autoComplete="current-password" autoFocus={Boolean(email)} />
      </div>
      <ErrorLine message={state.message} />
      {/Confirm your email/.test(state.message) && (
        <div className="-mt-2 flex flex-wrap items-center gap-3 text-sm">
          <Button type="button" variant="outline" disabled={resending || !email} onClick={() => resend(async () => setResent((await resendConfirmation(email)).message))}>
            {resending && <Loader2 className="size-4 animate-spin" />} Send a new link
          </Button>
          {resent && <span role="status" className="text-muted">{resent}</span>}
        </div>
      )}
      {providers.length > 0 && /don't match/.test(state.message) && <p className="-mt-2 text-sm text-muted">Signed up with a button above? Use it again: that account has no password here unless you <Link href="/forgot" className="text-accent hover:underline">set one</Link>.</p>}
      <Button type="submit" size="lg" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Log in</Button>
      <Button type="button" variant="ghost" onClick={onCode} className="-mt-2"><Mail className="size-4" /> Email me a sign-in code instead</Button>
    </form>
  );
}

function CodeLogin({ next, email, setEmail, lastUsed, onPassword }: { next?: string; email: string; setEmail: (v: string) => void; lastUsed: boolean; onPassword: () => void }) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [sending, send] = useTransition();
  const [checking, check] = useTransition();
  const ask = () => send(async () => { const r = await sendLoginCode(email, next); setMessage(r.message); if (r.sent) { setSent(true); setCode(""); } });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!sent) return ask();
        saveLastSignIn({ method: "code", email });
        check(async () => setMessage((await logInWithCode(email, code, next)).message));
      }}
      className="flex flex-col gap-5"
    >
      <Field label="Email"><input name="email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setSent(false); }} className={inputCls} required autoFocus={!email} /></Field>
      {sent && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-code" className="text-sm font-medium text-text-2">6-digit code{lastUsed && <LastUsed />}</label>
          <input
            id="login-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(e) => { setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6)); setMessage(""); }}
            placeholder="123456"
            className={cn(inputCls, "font-mono text-lg tracking-[0.3em]")}
          />
          <span role="status" className="text-xs text-faint">If an account uses {email}, its code is on the way (check spam too). The email&apos;s link works as well.</span>
        </div>
      )}
      <ErrorLine message={message} />
      {sent
        ? <Button type="submit" size="lg" disabled={checking || code.length !== 6}>{checking && <Loader2 className="size-4 animate-spin" />} Log in</Button>
        : <Button type="submit" size="lg" disabled={sending || !email}>{sending && <Loader2 className="size-4 animate-spin" />} Email me a code{!sent && lastUsed && <LastUsed />}</Button>}
      <div className="-mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
        {sent && <button type="button" onClick={ask} disabled={sending} className="text-accent hover:underline disabled:opacity-50">Send a new code</button>}
        <button type="button" onClick={onPassword} className="text-muted hover:text-text"><KeyRound className="mr-1 inline size-3.5" />Use my password instead</button>
      </div>
    </form>
  );
}

const noSubscribe = () => () => {};

// `way`: someone hiring (?as=hiring) signs up with a work email and sets up their company next. `card`: a
// candidate keeping the card from a company's interview.
export function SignupForm({ invite, clubName, providers = [], oauth, build, card, way = "person", signer = false }: { /** They just signed someone's work, so their address is already here. */ signer?: boolean; card?: { title: string; email: string; company: string }; way?: WayIn; invite?: string; clubName?: string; providers?: ProviderId[]; oauth?: string; build?: string } = {}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, { message: "" });
  // The way in survives the confirmation email (lib/signup-path.ts).
  useEffect(() => { rememberWayIn(way); }, [way]);
  const hiring = way === "hiring";
  const signed = useSyncExternalStore(noSubscribe, whoJustSigned, () => ""), mine = signer ? signed : "";
  const goal = useMyGoal(!hiring && !card);
  useWay(goal ? { wake: 0.24, goal } : null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="rise-in flex flex-col gap-5">
      <SignupSteps at="account" path={hiring ? "hiring" : "build"} />
      <div>
        <h1 className="text-[2.25rem] leading-[1.05] font-[380] tracking-[-0.04em] text-balance">{card ? "Keep your card" : hiring ? "Set up your company" : "Create your account"}</h1>
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted">{card ? "Make a free account and it will be there, ready to send to the next company." : hiring ? "Start with your own account. Then name your company and say what you need." : "Free, and it takes a minute. Then add the first thing you built."}</p>
      </div>
      {invite && <input type="hidden" name="invite" value={invite} />}
      {clubName && <p className="rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm">You&apos;re joining <strong className="font-medium">{clubName}</strong>. Create your account and you&apos;ll land in the club once you&apos;re set up.</p>}
      {card && (
        <p className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm">
          <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <span><strong className="font-medium">{card.title}</strong><span className="block text-[max(12px,0.8125rem)] text-muted">Explained to Torch{card.company ? ` for ${card.company}` : ""}</span></span>
        </p>
      )}
      {build && (
        <p className="flex items-start gap-2.5 rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm">
          <Hammer className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <span><span className="text-muted">Starting with</span> <strong className="font-medium">{build}</strong><span className="block text-xs text-faint">It&apos;ll be waiting as your first build once you&apos;re in.</span></span>
        </p>
      )}
      {oauthMessage(oauth) && <Notice tone="danger">{oauthMessage(oauth)}</Notice>}
      {!hiring && <ProviderButtons providers={providers} from="signup" invite={invite} />}
      <Field label={hiring ? "Work email" : "Email"} hint={card ? "Where your invite came. A different one works too." : hiring ? "Your company address is how we verify your company. No paperwork." : "Use a personal, work, or school email."}>
        <input key={mine} name="email" type="email" autoComplete="email" defaultValue={card?.email ?? mine} className={inputCls} required />
      </Field>
      <Field label="Password" hint="At least 8 characters. Longer, with a mix of letters and numbers, is stronger."><PasswordInput name="password" autoComplete="new-password" meter /></Field>
      <ErrorLine message={state.message} />
      <Button type="submit" size="lg" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {pending ? "Creating your account…" : "Create account"}</Button>
      <p className="text-xs text-faint">Next: a confirmation email, then {hiring ? "your name and your company" : "a minute about you and your work"}. By creating an account you agree to the <Link href="/terms" prefetch={false} className="underline hover:text-text">Terms</Link>. <Link href="/privacy" prefetch={false} className="underline hover:text-text">How we handle your data</Link></p>
      <p className="text-sm text-muted">Already have an account? <Link href={card ? "/login?next=/work/receipts/keep" : hiring ? "/login?next=/employers/torch" : "/login"} className="text-accent underline underline-offset-4">Log in</Link></p>
      {!card && !invite && <p className="-mt-3 text-sm text-muted">{hiring ? <>Here for your own work? <Link href="/signup" className="text-accent hover:underline">Create a personal account</Link></> : <>Hiring? <Link href="/signup?as=hiring" className="text-accent hover:underline">Set up your company</Link></>}</p>}
    </form>
  );
}

/** The goal picked a step ago, from this browser's cookie. */
function useMyGoal(on = true) {
  const raw = useSyncExternalStore(noSubscribe, readGoalCookie, () => "");
  return on ? goalFromCookie(raw) : null;
}

export function VerifyPanel({ email }: { email: string }) {
  // The way in is in a cookie, read after hydration.
  const way = useSyncExternalStore(noSubscribe, readWayIn, () => "person" as WayIn);
  const goal = useMyGoal(way !== "hiring");
  useWay(goal ? { wake: 0.32, goal } : null);
  const [msg, setMsg] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const [checking, check] = useTransition();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    check(async () => setErr((await confirmWithCode(email, code)).message));
  };
  return (
    <div className="rise-in flex flex-col items-start gap-5">
      <SignupSteps at="account" path={way === "hiring" ? "hiring" : "build"} className="w-full" />
      <div className="relative grid size-14 place-items-center rounded-2xl bg-accent/10">
        <span className="absolute inset-0 animate-pulse-ring rounded-2xl bg-accent/20" />
        <MailCheck className="relative size-7 text-accent" />
      </div>
      <div>
        <h1 className="text-[2.25rem] leading-[1.05] font-[380] tracking-[-0.04em] text-balance">Check your inbox</h1>
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted">
          We sent a confirmation email to <span className="text-text">{email || "your email"}</span>. Open its link, on this device or any other, and you&apos;ll carry on from there.
        </p>
      </div>
      {email && (
        <form onSubmit={submit} className="flex w-full flex-col gap-2">
          <label htmlFor="verify-code" className="text-sm font-medium text-text-2">Or enter the 6-digit code from the email</label>
          <div className="flex gap-2">
            <input
              id="verify-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]*"
              maxLength={7}
              value={code}
              onChange={(e) => { setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6)); setErr(""); }}
              placeholder="123456"
              aria-invalid={err ? true : undefined}
              className={cn(inputCls, "font-mono text-lg tracking-[0.3em]")}
            />
            <Button type="submit" size="lg" className="h-auto" disabled={checking || code.length !== 6}>{checking && <Loader2 className="size-4 animate-spin" />} Confirm</Button>
          </div>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </form>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" disabled={pending || !email} onClick={() => start(async () => setMsg((await resendConfirmation(email)).message))}>
          {pending && <Loader2 className="size-4 animate-spin" />} Send it again
        </Button>
        {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
      </div>
      <p className="text-sm text-faint">Wrong address? <Link href={way === "hiring" ? "/signup?as=hiring" : "/signup"} className="text-accent hover:underline">Start over</Link></p>
    </div>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, { message: "" });
  if (state.sent)
    return (
      <div className="rise-in flex flex-col items-start gap-5">
        <div className="grid size-14 place-items-center rounded-2xl bg-accent/10"><MailCheck className="size-7 text-accent" /></div>
        <div>
          <h1 className="text-[2.25rem] leading-[1.05] font-[380] tracking-[-0.04em] text-balance">Check your inbox</h1>
          <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted">If an account uses that address, a reset link is on its way. Open it in this browser.</p>
        </div>
        <Link href="/login" className="text-sm text-accent hover:underline">Back to log in</Link>
      </div>
    );
  return (
    <form onSubmit={submitWithoutReset(action)} className="rise-in flex flex-col gap-5">
      <div className="grid size-14 place-items-center rounded-2xl bg-accent/10"><KeyRound className="size-7 text-accent" /></div>
      <div>
        <h1 className="text-[2.25rem] leading-[1.05] font-[380] tracking-[-0.04em] text-balance">Forgot your password?</h1>
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      </div>
      <Field label="Email"><input name="email" type="email" autoComplete="email" className={inputCls} autoFocus /></Field>
      <ErrorLine message={state.message} />
      <Button type="submit" size="lg" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Send reset link</Button>
      <p className="text-sm text-muted">Remembered it? <Link href="/login" className="text-accent hover:underline">Log in</Link></p>
    </form>
  );
}

export function ResetForm({ signedIn }: { signedIn: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(updatePassword, { message: "" });
  if (!signedIn)
    return (
      <div className="rise-in flex flex-col items-start gap-5">
        <h1 className="text-[2.25rem] leading-[1.05] font-[380] tracking-[-0.04em] text-balance">This link has expired</h1>
        <p className="text-muted">Reset links work once, in the browser where you asked for them.</p>
        <Button href="/forgot">Send a new link</Button>
      </div>
    );
  return (
    <form onSubmit={submitWithoutReset(action)} className="rise-in flex flex-col gap-5">
      <div>
        <h1 className="text-[2.25rem] leading-[1.05] font-[380] tracking-[-0.04em] text-balance">Choose a new password</h1>
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted">At least 8 characters. You&apos;ll stay signed in.</p>
      </div>
      <Field label="New password"><PasswordInput name="password" autoComplete="new-password" autoFocus /></Field>
      <Field label="Confirm new password"><PasswordInput name="confirm" autoComplete="new-password" /></Field>
      <ErrorLine message={state.message} />
      <Button type="submit" size="lg" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save password</Button>
    </form>
  );
}
