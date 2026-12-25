import { useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { CaretDownIcon, CaretLeftIcon, SpinnerGapIcon, XCircleIcon, XIcon } from "@phosphor-icons/react";
import { countries, Countries } from "./Countries";
import type { Credential, Provider } from "./demo";
import { appConfig } from "../app.config";
import { providerChoice } from "./device";
import { providerName, type Method } from "./identities";
import { useHub } from "../hub/Hub";
import { Reader } from "../hub/Reader";
import "./login.css";

type LoginProps = {
  backStep?: Ref<() => boolean>;
  link?: Method;
  close: () => void;
  complete: (credential: Credential) => void;
};
type Step = "phone" | "country" | "code" | Provider;
type Challenge = { phone: string; sentAt: number; expired: boolean };
export const providers: Record<Provider, string> = {
  Facebook: "./auth/facebook.svg", Google: "./auth/google-icon.svg", Apple: "./auth/apple.svg",
};
const params = new URLSearchParams(location.search);
const sms = params.get("sms");
const { codeLength: length, resendSeconds, validSeconds, defaultDialCode } = appConfig.account;
const code = appConfig.account.code.slice(0, length).padEnd(length, "0");

// Cancel pending mock responses if the user backs out or closes the sheet.
function useMockResponse(busy: boolean, respond: () => void) {
  const finish = useEffectEvent(respond);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(finish, 500);
    return () => clearTimeout(timer);
  }, [busy]);
}

function Authorization({ provider, linking, cancel, complete }: {
  provider: Provider; linking: boolean; cancel: () => void; complete: LoginProps["complete"];
}) {
  const [choice] = useState(() => providerChoice(provider, linking));
  const [alternate, setAlternate] = useState(choice.alternate);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useMockResponse(busy, () => {
    if (!failed && params.get("auth") === "fail") {
      setFailed(true);
      setBusy(false);
    } else complete({ provider, alternate });
  });
  return (
    <div className="login-authorization">
      <div className="provider-logo"><img src={providers[provider]} alt="" /></div>
      <h2 id="login-title">{linking ? "Link" : "Continue with"} {provider}?</h2>
      {choice.canSwitch && <p>Continue as <strong>{providerName(provider, alternate)}</strong></p>}
      {failed && !busy
        ? <p role="alert">Couldn’t {linking ? "link" : "log in with"} {provider}. Please try again.</p>
        : !choice.canSwitch && <p>Allow ShortDrama to use your {provider} account.</p>}
      {choice.canSwitch && <button className="switch-provider" disabled={busy}
        onClick={() => setAlternate(!alternate)}>Switch account</button>}
      <button className="login-primary" disabled={busy} onClick={() => setBusy(true)}>
        {busy ? <SpinnerGapIcon aria-label={linking ? "Linking" : "Logging in"} size={23} /> : failed ? "Retry" : "Continue"}
      </button>
      <button className="login-cancel" onClick={cancel}>Cancel</button>
    </div>
  );
}

function CodeEntry({ challenge, resend, complete }: {
  challenge: Challenge; resend: () => boolean; complete: LoginProps["complete"];
}) {
  const { sentAt, phone } = challenge;
  const fields = useRef<Array<HTMLInputElement | null>>([]);
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(""));
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const elapsed = Math.floor((now - sentAt) / 1000);
  const expired = challenge.expired || elapsed >= validSeconds;
  const remaining = expired ? 0 : Math.max(0, resendSeconds - elapsed);
  useEffect(() => {
    if (expired) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expired]);

  useMockResponse(busy, () => {
    if (expired || Date.now() - sentAt >= validSeconds * 1000) {
      setError("Code expired. Request a new code.");
    } else if (digits.join("") !== code) {
      setError("Incorrect code. Please try again.");
    } else {
      complete({ phone });
      return;
    }
    setBusy(false);
    setDigits(Array(length).fill(""));
    fields.current[0]?.focus();
  });

  function enter(index: number, text: string) {
    if (busy) return;
    setError("");
    const input = text.replace(/\D/g, "").slice(0, length);
    // A complete pasted or autofilled code replaces the whole row.
    const start = input.length === length ? 0 : index;
    const next = [...digits];
    next.splice(start, input.length || 1, ...(input ? Array.from(input) : [""]));
    next.length = length;
    setDigits(next);
    fields.current[Math.min(start + input.length, length - 1)]?.focus();
    if (next.every(Boolean)) setBusy(true);
  }

  function keyDown(event: KeyboardEvent, index: number) {
    if (busy) return;
    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      enter(event.key === "Backspace" && !digits[index] ? Math.max(0, index - 1) : index, "");
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      fields.current[index + (event.key === "ArrowLeft" ? -1 : 1)]?.focus();
    }
  }

  const message = error || (expired ? "Code expired. Request a new code." : "");
  return (
    <div className="login-code">
      <h2 id="login-title">Enter verification code</h2>
      <p>We sent a code to <strong>{phone}</strong></p>
      <div className="code-fields" role="group" aria-label="Verification code" aria-busy={busy}>
        {digits.map((digit, index) =>
          <input key={index} ref={node => { fields.current[index] = node; }}
            autoFocus={index === 0} aria-label={`Digit ${index + 1}`} inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"} maxLength={length}
            value={digit} readOnly={busy} aria-invalid={!!message} aria-describedby="code-error"
            onFocus={event => event.target.select()} onClick={event => event.currentTarget.select()}
            onKeyDown={event => keyDown(event, index)}
            onChange={event => enter(index, event.target.value)}
            onPaste={event => {
              event.preventDefault();
              enter(index, event.clipboardData.getData("text"));
            }} />
        )}
      </div>
      <div className="code-feedback" id="code-error" role="status">
        {busy ? <SpinnerGapIcon size={21} aria-label="Verifying" /> : message}
      </div>
      <button disabled={busy || remaining > 0} onClick={() => {
        if (!resend()) setError("Couldn’t send the code. Please try again.");
      }}>Resend code{remaining > 0 && ` in ${remaining}s`}</button>
    </div>
  );
}

function Agreement() {
  const { push } = useHub();
  function term(label: "Terms of Service" | "Privacy Policy") {
    return <button onClick={() => push(<Reader title={label} />)}>{label}</button>;
  }
  return (
    <p className="login-agreement">
      By continuing, you agree to our {term("Terms of Service")} and {term("Privacy Policy")}.
    </p>
  );
}

export function LoginSheet({ backStep, link, close, complete }: LoginProps) {
  const [step, setStep] = useState<Step>(link && link !== "Phone number" ? link : "phone");
  const [country, setCountry] = useState(() => countries.find(item => item.dial === defaultDialCode) ?? countries[0]);
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState<Challenge>();
  const failedSend = useRef(false);
  const phoneInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const national = number.replace(/^0/, "");
  const valid = country.format.test(national);
  const phone = country.dial + national;

  useLayoutEffect(() => {
    if (step !== "code") dialog.current?.focus({ preventScroll: true });
  }, [step]);

  function backToPhone() {
    if (step === "phone" || step === link) return false;
    setStep("phone");
    return true;
  }
  useImperativeHandle(backStep, () => backToPhone, [step]);

  const escape = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.key !== "Escape" || dialog.current?.closest("[inert], [hidden]")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (!backToPhone()) close();
  });
  useEffect(() => {
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, []);

  function send(resending = false) {
    const fail = sms === (resending ? "resend-fail" : "fail");
    if (fail && !failedSend.current) {
      failedSend.current = true;
      if (!resending) setError("Couldn’t send the code. Please try again.");
      return false;
    }
    const now = Date.now();
    // Going back to edit and continuing with the same number keeps the cooldown.
    if (resending || phone !== challenge?.phone || now - challenge.sentAt >= resendSeconds * 1000) {
      setChallenge({ phone, sentAt: now, expired: sms === "expired" && !challenge });
    }
    setError("");
    setStep("code");
    return true;
  }

  function edit(value: string) {
    setError("");
    const raw = value.trim().replace(/[^+0-9]/g, "");
    setNumber((raw.startsWith(country.dial) ? raw.slice(country.dial.length) : raw).replace(/\D/g, "").slice(0, 15));
  }

  function dismiss() {
    // Dismissing a provider prompt cancels that authorization only.
    if (step in providers && !link) setStep("phone");
    else close();
  }

  function keepFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const targets = event.currentTarget.querySelectorAll<HTMLElement>("button:enabled,input");
    const first = targets[0], last = targets[targets.length - 1];
    if (event.target === (event.shiftKey ? first : last) || event.target === event.currentTarget) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  return (
    <div className="login-overlay" onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <div className={`login-sheet${step === "country" ? " choosing-country" : ""}`} role="dialog"
        ref={dialog} aria-modal="true" aria-labelledby="login-title" tabIndex={-1} onKeyDown={keepFocus}>
        <header>
          {(step === "code" || step === "country") &&
            <button aria-label="Back" onClick={() => setStep("phone")}><CaretLeftIcon size={22} /></button>}
          {step === "country" && <h2 id="login-title">Country or region</h2>}
          <button aria-label="Close" onClick={dismiss}><XIcon size={22} /></button>
        </header>
        {step === "country"
          ? <Countries current={country} select={next => { setCountry(next); setError(""); setStep("phone"); }} />
          : <div key={step} className="login-content">
            {step === "phone" ? <>
              {!link && <div className="login-wordmark" aria-hidden="true">Short<span>Drama</span></div>}
              <h2 id="login-title">{link ? "Link phone number" : "Log in to ShortDrama"}</h2>
              <form onSubmit={event => { event.preventDefault(); if (valid) send(); }}>
                <div className="login-field">
                  <button type="button" className="login-dial" aria-label={`Country or region, ${country.name} ${country.dial}`}
                    onClick={() => { setError(""); setStep("country"); }}>
                    {country.dial}<CaretDownIcon size={14} weight="bold" />
                  </button>
                  <input ref={phoneInput} type="tel" inputMode="numeric" autoComplete="off" enterKeyHint="next"
                    placeholder="Phone number" aria-label="Phone number" value={number} aria-invalid={!!error}
                    aria-describedby="phone-error" onChange={event => edit(event.target.value)}
                    onBlur={() => { if (number && !valid) setError("Enter a valid phone number."); }} />
                  {number && <button type="button" aria-label="Clear phone number" onClick={() => {
                    edit("");
                    phoneInput.current?.focus();
                  }}><XCircleIcon size={19} weight="fill" /></button>}
                </div>
                <p id="phone-error" role="alert">{error}</p>
                <button className="login-primary" disabled={!valid}>Continue</button>
              </form>
              {!link && <>
                <div className="login-divider">Or continue with</div>
                <div className="login-providers">
                  {(Object.keys(providers) as Provider[]).map(provider =>
                    <button className="provider-logo" key={provider} aria-label={`Continue with ${provider}`}
                      onClick={() => setStep(provider)}><img src={providers[provider]} alt="" /></button>
                  )}
                </div>
                <Agreement />
              </>}
            </> : step === "code" ?
              challenge && <CodeEntry key={challenge.sentAt} challenge={challenge} resend={() => send(true)} complete={complete} />
              : <Authorization provider={step} linking={!!link} cancel={dismiss} complete={complete} />}
          </div>}
      </div>
    </div>
  );
}
