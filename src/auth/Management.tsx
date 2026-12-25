import { useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { CheckCircleIcon, CheckSquareIcon, DeviceMobileIcon, SquareIcon } from "@phosphor-icons/react";
import { HubPage, useHub } from "../hub/Hub";
import { BottomSheet } from "../player/EpisodeSheet";
import { useAccount } from "./Account";
import {
  accountKey, currentLogins, deletionRequested, linkLogin, requestDeletion,
  sessionVersion, subscribe, unlinkLogin,
} from "./device";
import { providerName, type Login, type Method } from "./identities";
import { LoginSheet, providers } from "./LoginSheet";
import type { Credential } from "./demo";
import "./management.css";

const methods: Method[] = ["Phone number", "Facebook", "Google", "Apple"];

function Confirm({ title, action, confirm }: { title: string; action: string; confirm: () => void }) {
  const { back } = useHub();
  return (
    <BottomSheet label={title} className="account-confirm" onClose={back}>
      <div className="sheet-scroll">
        <h2>{title}</h2>
        <div>
          <button onClick={back}>Cancel</button>
          <button onClick={() => { confirm(); back(); }}>{action}</button>
        </div>
      </div>
    </BottomSheet>
  );
}

function DeleteAccount() {
  const { back, push } = useHub();
  const [accepted, setAccepted] = useState(false);
  const submitted = useSyncExternalStore(subscribe, deletionRequested);
  const session = sessionVersion();
  function confirm() {
    push(<Confirm title="Submit deletion request?" action="Submit"
      confirm={() => requestDeletion(session)} />, { modal: true });
  }
  const Check = accepted ? CheckSquareIcon : SquareIcon;
  return (
    <HubPage title="Delete account" className="delete-account"
      footer={<button className="deletion-action" onClick={submitted ? back : confirm} disabled={!submitted && !accepted}>
        {submitted ? "Done" : "Request deletion"}
      </button>}>
      {submitted ? (
        <div className="deletion-received" role="status">
          <CheckCircleIcon size={56} weight="duotone" />
          <h3>Request submitted</h3>
          <p>This is a simulation. Your account and data are unchanged.</p>
        </div>
      ) : (
        <>
          <h3>What you’ll lose</h3>
          <ul>
            <li>Your profile and access through all linked login methods.</li>
            <li>Your watch history, saved dramas, comments, likes and notification preferences.</li>
            <li>Your VIP benefits and access to purchases on this account.</li>
          </ul>
          <button role="checkbox" aria-checked={accepted} onClick={() => setAccepted(!accepted)}>
            <Check size={23} weight={accepted ? "fill" : "regular"} />
            I understand that deletion is permanent.
          </button>
        </>
      )}
    </HubPage>
  );
}

function LinkSheet({ method, report, backStep }: {
  method: Method; report: (message: string) => void; backStep: RefObject<(() => boolean) | null>;
}) {
  const { back } = useHub();
  const { notify } = useAccount();
  const session = sessionVersion();
  const active = useRef(true);
  useLayoutEffect(() => () => { active.current = false; }, []);

  function close() {
    backStep.current = null;
    back();
  }

  async function complete(credential: Credential) {
    try {
      const login = await accountKey(credential);
      if (!active.current || session !== sessionVersion()) return;
      const result = linkLogin(login, session);
      if (result === "linked") notify(method + " linked");
      else if (result === "conflict") {
        report("This login method is linked to another account. Use your original login method to access that account.");
      } else report("Your login methods changed. Please try again.");
    } catch {
      if (!active.current) return;
      report("Couldn’t link this login method. Please try again.");
    }
    close();
  }

  return <LoginSheet link={method} backStep={backStep} complete={complete} close={close} />;
}

function status(login: Login) {
  if (login.method === "Phone number") return login.masked;
  return "Linked · " + providerName(login.method, login.key !== login.method);
}

export function Management() {
  const { push } = useHub();
  const { notify } = useAccount();
  const logins = useSyncExternalStore(subscribe, currentLogins);
  const backStep = useRef<() => boolean>(null);
  const [message, setMessage] = useState("");
  const session = sessionVersion();

  function change(method: Method, login?: Login) {
    setMessage("");
    if (!login) return push(<LinkSheet method={method} report={setMessage} backStep={backStep} />, { modal: true, backStep });
    const label = method === "Phone number" ? "phone number" : method;
    push(<Confirm title={`Unlink ${label}?`} action="Unlink" confirm={() => {
      if (unlinkLogin(login, session)) notify(method + " unlinked");
      else setMessage("Keep at least one login method on your account.");
    }} />, { modal: true });
  }

  return (
    <HubPage title="Account management" className="account-management"
      footer={<button className="delete-link" onClick={() => push(<DeleteAccount />)}>Delete account</button>}>
      <h3>Login methods</h3>
      <ul className="login-methods">
        {methods.map(method => {
          const login = logins.find(item => item.method === method);
          const action = login ? "Unlink" : "Link";
          return (
            <li key={method}>
              <span className="login-method-icon">
                {method === "Phone number" ? <DeviceMobileIcon size={23} /> : <img src={providers[method]} alt="" />}
              </span>
              <div>{method}<span>{login ? status(login) : "Not linked"}</span></div>
              <button aria-label={action + " " + method} disabled={!!login && logins.length === 1}
                onClick={() => change(method, login)}>{action}</button>
            </li>
          );
        })}
      </ul>
      {logins.length === 1 && <p>Keep at least one login method on your account.</p>}
      {message && <p role="alert">{message}</p>}
    </HubPage>
  );
}
