import {
  createContext, Suspense, useContext, useEffectEvent, useLayoutEffect, useRef, useState,
  useSyncExternalStore, type ReactNode, type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { CaretLeftIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { IconButton } from "../components";
import { navigationVersion, subscribe } from "../auth/device";
import { Player } from "../ForYou";
import type { Entry } from "../player/config";
import "./hub.css";

type Options = { modal?: boolean; player?: boolean; reuse?: boolean; backStep?: RefObject<(() => boolean) | null> };
type Layer = Options & { id: number; content: ReactNode; trigger: Element | null; overLogin: boolean };
type Navigation = {
  layers: Layer[];
  push: (content: ReactNode, options?: Options) => void;
  replace: (content: ReactNode, options?: Options) => void;
  back: () => void;
  dismiss: (after: () => void) => void;
  play: (entry: Entry, focusComment?: string) => void;
  explore: () => void;
  leave: (after: () => void) => void;
};
const Hub = createContext<Navigation | null>(null);
const Depth = createContext(0);
export function useHub() {
  const value = useContext(Hub);
  if (!value) throw new Error("HubProvider is missing");
  return value;
}
export function useCovered(includeModal = false) {
  const { layers } = useHub();
  const depth = useContext(Depth);
  return layers.slice(depth).some(layer => includeModal || !layer.modal);
}

export function HubProvider({ children, explore }: { children: ReactNode; explore: () => void }) {
  const [layers, setLayers] = useState<Layer[]>([]);
  const sequence = useRef(0);
  const afterLeave = useRef<() => void>(undefined);
  const version = useSyncExternalStore(subscribe, navigationVersion);
  const owner = useRef(version);

  function push(content: ReactNode, options: Options = {}) {
    owner.current = navigationVersion();
    const id = ++sequence.current;
    const state = { ...history.state, hub: id };
    if (options.player) state.playerDepth = 1;
    // Contact support takes over the comment options sheet's history entry.
    if (options.reuse) {
      delete state.commentDialog;
      history.replaceState(state, "");
    } else history.pushState(state, "");
    const layer = { id, content, trigger: document.activeElement, overLogin: !!state.login, ...options };
    setLayers(previous => [...previous, layer]);
  }
  function replace(content: ReactNode, options: Options = {}) {
    setLayers(previous => previous.map((item, index) => index === previous.length - 1
      ? { ...item, content, modal: false, ...options } : item));
  }
  function play(entry: Entry, focusComment?: string) {
    push(<Player active start={entry} focusComment={focusComment} />, { player: true });
  }
  function dismiss(after: () => void) {
    afterLeave.current = after;
    history.back();
  }
  function leave(after: () => void) {
    if (!layers.length) return after();
    afterLeave.current = after;
    history.go(-layers.length);
  }

  // Pop only a hub page. A nested login, comment dialog or episode picker has
  // its own history step with the same hub id, and handles that step itself.
  const pop = useEffectEvent((event: PopStateEvent) => {
    const top = layers.at(-1);
    if (!top || event.state?.hub === top.id) return;
    event.stopImmediatePropagation();
    // A multi-step sheet may use Back to return to its previous form.
    // Restore the sheet's one history entry just as the login overlay does.
    if (!afterLeave.current && top.backStep?.current?.()) {
      history.pushState({ ...event.state, hub: top.id }, "");
      return;
    }
    const remaining = layers.findIndex(layer => layer.id === event.state?.hub) + 1;
    const trigger = layers[remaining]?.trigger;
    setLayers(layers.slice(0, remaining));
    if (trigger instanceof HTMLElement) requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
    const callback = afterLeave.current;
    afterLeave.current = undefined;
    callback?.();
  });
  const escape = useEffectEvent((event: KeyboardEvent) => {
    const top = layers.at(-1);
    if (!top || top.player || event.key !== "Escape" || (history.state?.login && !top.overLogin)) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if (!event.repeat) history.back();
  });
  useLayoutEffect(() => {
    window.addEventListener("popstate", pop, true);
    window.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("popstate", pop, true);
      window.removeEventListener("keydown", escape, true);
    };
  }, []);
  useLayoutEffect(() => {
    if (owner.current === version) return;
    owner.current = version;
    afterLeave.current = undefined;
    setLayers([]);
  }, [version]);

  return <Hub.Provider value={{ layers, push, replace, play, dismiss, back: () => history.back(), leave, explore: () => leave(explore) }}>
    {children}
  </Hub.Provider>;
}

export function HubLayers({ login }: { login: boolean }) {
  const { layers } = useHub();
  const fullscreen = document.fullscreenElement;
  return layers.map((layer, index) => {
    const covered = layers.slice(index + 1).some(next => !next.modal);
    const inactive = index < layers.length - 1 || (login && !layer.overLogin);
    const node = (
      <Depth.Provider value={index + 1} key={layer.id}>
        <div className="hub-layer" data-modal={layer.modal || undefined} data-reader={layer.overLogin || undefined}
          hidden={covered} inert={inactive && !document.fullscreenElement}>
          <Suspense fallback={<div className="busy" role="status" aria-label="Loading"><SpinnerGapIcon size={28} /></div>}>
            {layer.content}
          </Suspense>
        </div>
      </Depth.Provider>
    );
    // A reader or purchase detail opened over a native fullscreen player
    // must also live inside its fullscreen host. Never portal the player itself.
    return fullscreen && !layer.player && !layers.slice(index + 1).some(next => next.player)
      ? createPortal(node, fullscreen, String(layer.id)) : node;
  });
}

export function HubPage({ title, action, className = "", children, footer }: {
  title: string; action?: ReactNode; className?: string; children: ReactNode; footer?: ReactNode;
}) {
  const { back } = useHub();
  const header = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    header.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);
  return (
    <section className={`hub-page ${className}`} aria-label={title}>
      <header className="hub-header" ref={header}>
        <IconButton label="Back" icon={CaretLeftIcon} size={23} weight="bold" onClick={back} />
        <h2>{title}</h2>
        {action && <div className="hub-action">{action}</div>}
      </header>
      <div className="scroll">{children}</div>
      {footer}
    </section>
  );
}

export function Switch({ label, checked, change }: {
  label: string; checked: boolean; change: (enabled: boolean) => void;
}) {
  return <button className="hub-switch" role="switch" aria-checked={checked} onClick={() => change(!checked)}>
    {label}<span aria-hidden="true" />
  </button>;
}
