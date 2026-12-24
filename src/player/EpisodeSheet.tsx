import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { CheckIcon, PlayIcon, XIcon } from "@phosphor-icons/react";
import { Cover } from "../components";
import type { Drama } from "../data";
import { RequestButton } from "../social/RequestButton";
import { AlertButton } from "../alerts/Alerts";
import "./EpisodeSheet.css";

type SheetProps = {
  label: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
};

type Drag = {
  id: number;
  origin: number;
  scale: number;
  rotated: boolean;
  scroller: HTMLElement | null;
  scroll: number;
  pull: number;
};

export function BottomSheet({ label, onClose, className = "", children }: SheetProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>(null);

  useLayoutEffect(() => {
    const trigger = document.activeElement;
    sheet.current!.querySelector<HTMLButtonElement>("button:enabled")?.focus({ preventScroll: true });
    return () => {
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, []);

  function keepFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled");
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.target === (event.shiftKey ? first : last) || event.target === event.currentTarget) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  // Account for the scaled desktop preview and rotated in-page fullscreen.
  function begin(event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    if (!event.isPrimary || event.button !== 0) return;
    const overlay = event.currentTarget;
    const rotated = !!overlay.closest(".player.expanded") && matchMedia("(orientation: portrait)").matches;
    const bounds = overlay.getBoundingClientRect();
    const scroller = (event.target as Element).closest<HTMLElement>(".sheet-scroll");
    drag.current = {
      id: event.pointerId, rotated, pull: 0,
      origin: rotated ? -event.clientX : event.clientY,
      scale: (rotated ? bounds.width : bounds.height) / overlay.offsetHeight,
      scroller, scroll: scroller?.scrollTop ?? 0,
    };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    const gesture = drag.current;
    if (gesture?.id !== event.pointerId) return;
    const delta = ((gesture.rotated ? -event.clientX : event.clientY) - gesture.origin) / gesture.scale;
    if (Math.abs(delta) < 6 && !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    // Only pull the sheet once its scrollable content reaches the beginning.
    if (gesture.scroller) gesture.scroller.scrollTop = gesture.scroll - delta;
    gesture.pull = Math.max(0, delta - gesture.scroll);
    sheet.current!.style.translate = `0 ${gesture.pull}px`;
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    if (drag.current?.id !== event.pointerId) return;
    const distance = drag.current.pull;
    sheet.current!.style.translate = "";
    drag.current = null;
    if (event.type === "pointerup" && distance > 55) onClose();
  }

  return (
    <div className="episode-overlay" onPointerDown={begin} onPointerMove={move} onPointerUp={finish}
      onPointerCancel={finish} onWheel={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
      onLostPointerCapture={event => { if (event.target === event.currentTarget) finish(event); }}>
      <div className="episode-scrim" aria-hidden="true" onClick={onClose} />
      <div className={`episode-sheet ${className}`} ref={sheet} role="dialog" aria-modal="true" aria-label={label}
        tabIndex={-1} onKeyDown={keepFocus}>
        {children}
      </div>
    </div>
  );
}

type GridProps = {
  drama: Drama;
  episode?: number;
  watched: readonly number[];
  onSelect: (episode: number) => void;
  onUnavailable: (episode: number) => void;
  scrollable?: boolean;
};

const groupSize = 30;

export function EpisodeGrid({ drama, episode, watched, onSelect, onUnavailable, scrollable }: GridProps) {
  const [group, setGroup] = useState(() => Math.floor(((episode ?? 1) - 1) / groupSize));
  const groups = Array.from({ length: Math.ceil(drama.episodes / groupSize) }, (_, i) => ({
    start: i * groupSize + 1, end: Math.min((i + 1) * groupSize, drama.episodes),
  }));
  const { start, end } = groups[group];
  const grid = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!scrollable) return;
    const list = grid.current!;
    const current = list.querySelector<HTMLElement>("[aria-current]");
    list.scrollTop = current ? current.offsetTop - (list.clientHeight - current.offsetHeight) / 2 : 0;
  }, [group, scrollable]);

  return (
    <>
      {groups.length > 1 &&
        <div className="episode-groups" role="group" aria-label="Episode ranges">
          {groups.map(({ start, end }, index) =>
            <button key={start} aria-pressed={index === group} onClick={() => setGroup(index)}>
              {start}–{end}
            </button>
          )}
        </div>
      }
      <div className={scrollable ? "episode-grid sheet-scroll" : "episode-grid"} ref={grid}
        role="group" aria-label="Select episode">
        {Array.from({ length: end - start + 1 }, (_, i) => {
          const number = start + i;
          const unavailable = drama.unavailable?.includes(number);
          const current = episode === number && !unavailable;
          const seen = !current && !unavailable && watched.includes(number);
          return (
            <button key={number} aria-current={current || undefined} data-watched={seen}
              data-unavailable={unavailable || undefined}
              aria-label={`Episode ${number}${unavailable ? ", unavailable" : seen ? ", watched" : ""}`}
              onClick={() => unavailable ? onUnavailable(number) : onSelect(number)}>
              {current && <PlayIcon weight="fill" size={13} />}
              {number}
              {seen && <CheckIcon weight="bold" size={11} />}
            </button>
          );
        })}
      </div>
    </>
  );
}

type Props = Pick<GridProps, "drama" | "watched" | "onSelect"> & {
  episode: number;
  seconds: number;
  onClose: () => void;
  onRestart: () => void;
  onTip?: () => void;
  onResume: () => void;
};

export function EpisodeSheet({ drama, episode, seconds, watched, onClose, onSelect, onRestart, onResume, onTip }: Props) {
  const [unavailable, setUnavailable] = useState<number>();
  useEffect(() => {
    if (!unavailable) return;
    const timeout = window.setTimeout(() => setUnavailable(undefined), 2000);
    return () => window.clearTimeout(timeout);
  }, [unavailable]);

  return (
    <BottomSheet label="Episodes" onClose={onClose} className={drama.episodes > groupSize ? "grouped" : ""}>
      <div className="episode-details">
        <Cover drama={drama} />
        <div>
          <h2>{drama.title}</h2>
          <p>{drama.genre} · {drama.ongoing ? `Up to Ep ${drama.episodes}` : `${drama.episodes} episodes`}</p>
        </div>
        <button aria-label="Close episodes" onClick={onClose}><XIcon size={21} /></button>
      </div>
      <div className="episode-shortcuts">
        <button onClick={onRestart}>Watch from Ep 1</button>
        {(seconds > 0 || watched.length > 0) && <button onClick={onResume}>Resume</button>}
      </div>
      <EpisodeGrid drama={drama} episode={episode} watched={watched} onSelect={onSelect}
        onUnavailable={setUnavailable} scrollable />
      {(drama.ongoing || onTip) && <div className="episode-extras">
        {drama.ongoing && <>
          <RequestButton drama={drama} />
          <AlertButton drama={drama} />
        </>}
        {onTip && <button onClick={onTip}>Tip</button>}
      </div>}
      {unavailable && <div role="status" className="player-notice">Episode {unavailable} is unavailable.</div>}
    </BottomSheet>
  );
}
