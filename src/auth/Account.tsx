import { createPortal } from "react-dom";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { accountKey, currentProfile, sessionVersion, signIn, signOut, subscribe, updateProfile } from "./device";
import type { Credential, Profile } from "./demo";
import { LoginSheet } from "./LoginSheet";
import { HubLayers, useHub } from "../hub/Hub";
import { PushNotice } from "../alerts/Alerts";
import type { Login } from "./identities";

type AccountContext = {
  profile: Profile | null;
  // Continue navigation only. Sending a comment or paying must still require confirmation.
  requestLogin: (onSuccess?: () => void, options?: { preservePlayback: boolean }) => void;
  logOut: () => void;
  saveProfile: typeof updateProfile;
  notify: (message: string) => void;
};
const Account = createContext<AccountContext | null>(null);
export function useAccount() {
  const account = useContext(Account);
  if (!account) throw new Error("AccountProvider is missing");
  return account;
}

// Mobile keyboards often resize only the visual viewport. Work in canvas
// coordinates so that desktop zoom and the side-by-side reader still fit.
function useKeyboardInset() {
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.getElementById("root")!;
    const measure = () => {
      const rect = root.getBoundingClientRect();
      const obscured = Math.max(0, rect.bottom - viewport.height - viewport.offsetTop);
      const inset = viewport.scale === 1 && rect.height ? obscured * root.offsetHeight / rect.height : 0;
      root.style.setProperty("--keyboard-inset", Math.round(inset) + "px");
    };
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
    };
  }, []);
}

type LoginRequest = {
  preservePlayback?: boolean;
  trigger: Element | null;
  onSuccess?: () => void;
  session: number;
  account?: Login;
  closing?: boolean;
};

export function AccountProvider({ children }: { children: ReactNode }) {
  const { layers } = useHub();
  const profile = useSyncExternalStore(subscribe, currentProfile);
  const [toast, setToast] = useState<{ message: string }>();
  const [login, setLogin] = useState<LoginRequest>();
  const pending = useRef<LoginRequest | undefined>(undefined);
  const backStep = useRef<() => boolean>(null);
  useKeyboardInset();
  const notify = (message: string) => setToast({ message });

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 1800);
    return () => clearTimeout(timer);
  }, [toast]);

  function requestLogin(onSuccess?: () => void, options?: { preservePlayback: boolean }) {
    if (currentProfile()) return onSuccess?.();
    if (pending.current) return;
    history.pushState({ ...history.state, login: true }, "");
    pending.current = { trigger: document.activeElement, onSuccess, session: sessionVersion(), ...options };
    setToast(undefined);
    setLogin(pending.current);
  }

  function logOut() {
    setToast(undefined);
    signOut();
  }

  function close(account?: Login) {
    const request = pending.current;
    if (!request || request.closing) return;
    request.closing = true;
    request.account = account;
    history.back();
  }

  async function complete(credential: Credential) {
    const request = pending.current;
    try {
      const id = await accountKey(credential);
      if (request === pending.current) close(id);
    } catch {
      if (request && request === pending.current) {
        close();
        notify("Couldn’t log in. Please try again.");
      }
    }
  }

  useLayoutEffect(() => {
    if (!login) return;
    // Consume just the login layer. The player, filters and other sheets
    // underneath must not handle this same Back event.
    function dismiss(event: PopStateEvent) {
      event.stopImmediatePropagation();
      const request = pending.current;
      if (!request?.closing && backStep.current?.()) {
        history.pushState({ ...history.state, login: true }, "");
        return;
      }
      pending.current = undefined;
      setLogin(undefined);
      if (request?.account && signIn(request.account, request.session, request.preservePlayback)) {
        notify("Logged in");
        request.onSuccess?.();
      } else if (request?.trigger instanceof HTMLElement) {
        const trigger = request.trigger;
        requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
      }
    }
    window.addEventListener("popstate", dismiss, true);
    return () => window.removeEventListener("popstate", dismiss, true);
  }, [login]);

  useEffect(() => {
    if (login && login.session !== sessionVersion()) close();
  }, [login, profile]);

  const fullscreen = document.fullscreenElement;
  const overlay = login && <div style={{ display: "contents" }} inert={layers.at(-1)?.overLogin}>
    <LoginSheet backStep={backStep} close={() => close()} complete={complete} />
  </div>;
  return (
    <Account.Provider value={{ profile, requestLogin, logOut, saveProfile: updateProfile, notify }}>
      <div style={{ display: "contents" }} inert={(!!login || layers.length > 0) && !fullscreen}>{children}</div>
      <HubLayers login={!!login} />
      <PushNotice />
      {fullscreen ? createPortal(overlay, fullscreen) : overlay}
      {toast && <div className="account-toast" role="status">{toast.message}</div>}
    </Account.Provider>
  );
}
