import { useToast } from "../Toast";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { CaretRightIcon, CheckIcon, EqualizerIcon, XIcon } from "@phosphor-icons/react";
import { appConfig } from "../app.config";
import { seasonsFor } from "../details/series";
import { Cover } from "../components";
import type { Drama } from "../data";
import "./EpisodeSheet.css";

type SheetProps = {
  label: string;
  onClose: () => void;
  className?: string;
  focusPanel?: boolean;
  feedback?: ReactNode;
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

export function BottomSheet({ label, onClose, className = "", focusPanel, feedback, children }: SheetProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>(null);

  useLayoutEffect(() => {
    const trigger = document.activeElement;
    const panel = sheet.current!;
    const initial = focusPanel ? panel : panel.querySelector<HTMLButtonElement>("button:enabled");
    initial?.focus({ preventScroll: true });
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
      {feedback}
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
};

const groupSize = Math.max(1, Math.floor(appConfig.library.episodeGroupSize));

function EpisodeGrid({ drama, episode, watched, onSelect, onUnavailable }: GridProps) {
  const [group, setGroup] = useState(() => Math.floor(((episode ?? 1) - 1) / groupSize));
  const groups = Array.from({ length: Math.ceil(drama.episodes / groupSize) }, (_, i) => ({
    start: i * groupSize + 1, end: Math.min((i + 1) * groupSize, drama.episodes),
  }));
  const { start, end } = groups[group];
  const grid = useRef<HTMLDivElement>(null);
  const ranges = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const selected = ranges.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (ranges.current && selected) {
      ranges.current.scrollTop = selected.offsetTop - (ranges.current.clientHeight - selected.offsetHeight) / 2;
    }
    const list = grid.current!;
    const current = list.querySelector<HTMLElement>("[aria-current]");
    const align = () => {
      list.scrollTop = current ? current.offsetTop - (list.clientHeight - current.offsetHeight) / 2 : 0;
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(list);
    return () => observer.disconnect();
  }, [group, episode]);

  return (
    <>
      {groups.length > 1 &&
        <div ref={ranges} className="episode-groups sheet-scroll"
          role="group" aria-label="Episode ranges">
          {groups.map(({ start, end }, index) =>
            <button key={start} aria-pressed={index === group} onClick={() => setGroup(index)}>
              {start}–{end}
            </button>
          )}
        </div>
      }
      <div className="episode-grid sheet-scroll" ref={grid}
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
              {number}
              {current && <EqualizerIcon weight="fill" size={13} />}
              {seen && <CheckIcon weight="bold" size={12} />}
            </button>
          );
        })}
      </div>
    </>
  );
}

type Props = Omit<GridProps, "onUnavailable"> & {
  onClose: () => void;
  seasonIndex?: number;
  onDetails?: () => void;
};

export function EpisodeSheet({ drama, episode, watched, onClose, onSelect, onDetails, seasonIndex }: Props) {
  const seasons = seasonsFor(drama);
  const [index, setIndex] = useState(seasonIndex ?? Math.max(0, seasons.findIndex(s => (episode ?? 1) <= s.end)));
  const { start, end, count, ongoing } = seasons[index];
  const offset = start - 1;
  const { toast, notify } = useToast();

  return (
    <BottomSheet feedback={toast} label="Episodes" onClose={onClose} focusPanel
      className={drama.episodes <= 12 ? "episode-picker compact" : "episode-picker"}>
      <header className="picker-header">
        <Cover drama={drama} />
        <div>
          <h2>{onDetails ?
            <button onClick={onDetails} aria-description="Drama details">
              <span>{drama.title}</span><CaretRightIcon weight="bold" size={15} />
            </button> : drama.title}</h2>
          <p>{count} episodes · {ongoing ? "Ongoing" : "Completed"}</p>
        </div>
        <button aria-label="Close episodes" onClick={onClose}><XIcon size={21} /></button>
      </header>
      {seasons.length === 1 ? <h3>Episodes</h3> :
        <div className="series-seasons">{seasons.map((s, i) =>
          <button key={s.start} aria-pressed={i === index} onClick={() => { setIndex(i); notify(""); }}>Season {s.number}</button>)}</div>}
      <EpisodeGrid key={index} drama={{ ...drama, episodes: count, unavailable: drama.unavailable?.map(n => n - offset) }}
        episode={episode && episode >= start && episode <= end ? episode - offset : undefined}
        watched={watched.map(n => n - offset)} onSelect={n => onSelect(n + offset)}
        onUnavailable={n => notify(`Episode ${n} is unavailable.`)} />
    </BottomSheet>
  );
}
