import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { timestamp } from "../data";
import type { usePlayback } from "./usePlayback";

type Playback = ReturnType<typeof usePlayback>;

function rotated(element: HTMLElement) {
  return Boolean(element.closest(".player.expanded")) && matchMedia("(orientation: portrait)").matches;
}

type Gesture = { id: number; x: number; y: number; turned: boolean; moved: boolean; held: boolean; surface: boolean };

export function GestureView({ playback, onStep, onTap, clear, label, disabled, children }: {
  playback: Playback; onStep: (step: number) => void; onTap: () => void; clear: boolean; label: string;
  disabled: boolean; children: ReactNode;
}) {
  const gesture = useRef<Gesture | null>(null);
  const longPress = useRef<number>(undefined);
  const tap = useRef<number>(undefined);

  function cancelTap() {
    window.clearTimeout(tap.current);
    tap.current = undefined;
  }

  useLayoutEffect(() => () => {
    cancelTap();
    window.clearTimeout(longPress.current);
    gesture.current = null;
  }, [disabled]);

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const target = event.target as Element;
    const surface = target.classList.contains("gesture-surface");
    if (!surface) cancelTap();
    if (target.closest(".timeline")) return;
    if (surface) event.currentTarget.setPointerCapture(event.pointerId);
    const current: Gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY, surface,
      turned: rotated(event.currentTarget), moved: false, held: false,
    };
    gesture.current = current;
    if (surface && !clear) {
      longPress.current = window.setTimeout(() => {
        current.held = true;
        playback.hold(true);
      }, 420);
    }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId || current.held) return;
    const dx = event.clientX - current.x, dy = event.clientY - current.y;
    if (Math.hypot(dx, dy) > 9) {
      window.clearTimeout(longPress.current);
      // A vertical drag can start on a control. Capture before release so the
      // swipe does not also activate the button underneath the finger.
      if (!current.moved) event.currentTarget.setPointerCapture(event.pointerId);
      current.moved = true;
    }
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    gesture.current = null;
    window.clearTimeout(longPress.current);
    if (current.held) {
      playback.hold(false);
      return;
    }
    if (event.type !== "pointerup") return;
    const dx = event.clientX - current.x, dy = event.clientY - current.y;
    const distance = current.turned ? -dx : dy;
    if (Math.abs(distance) >= 38 && Math.abs(distance) > Math.abs(current.turned ? dy : dx)) {
      onStep(distance < 0 ? 1 : -1);
    } else if (!current.moved && current.surface) {
      if (tap.current !== undefined) {
        cancelTap();
      } else if (clear || playback.phase === "blocked") {
        onTap();
      } else {
        // Resolve the pair as one no-op instead of flashing pause/play twice.
        tap.current = window.setTimeout(() => { tap.current = undefined; onTap(); }, 230);
      }
    }
  }

  return (
    <div className="player-view" inert={disabled} onPointerDown={start} onPointerMove={move}
      onPointerUp={finish} onPointerCancel={finish} onContextMenu={event => event.preventDefault()}
      onLostPointerCapture={event => { if (event.target === event.currentTarget) finish(event); }}>
      <button className="gesture-surface" aria-label={label} onClick={event => { if (!event.detail) onTap(); }} />
      {children}
    </div>
  );
}

export function Timeline({ playback }: { playback: Playback }) {
  const { duration, time, target, seekStart, seekEnd, seekMove, phase } = playback;
  const disabled = !duration || phase === "error" || phase === "loading";
  const position = duration ? target ?? time : 0;
  function at(event: PointerEvent<HTMLDivElement>) {
    const node = event.currentTarget;
    const rect = node.getBoundingClientRect();
    const fraction = rotated(node) ? (event.clientY - rect.top) / rect.height : (event.clientX - rect.left) / rect.width;
    return Math.min(duration, Math.max(0, fraction * duration));
  }
  return (
    <div className="timeline" role="slider" tabIndex={disabled ? -1 : 0} aria-label="Episode progress"
      aria-disabled={disabled} aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.floor(position)}
      aria-valuetext={duration ? `${timestamp(position)} of ${timestamp(duration)}` : undefined}
      onPointerDown={event => {
        if (disabled || !event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        seekStart(at(event));
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) seekMove(at(event));
      }}
      onPointerUp={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) seekEnd(at(event));
      }}
      onPointerCancel={() => seekEnd()}
      onKeyDown={event => {
        const keys: Record<string, number> = { Home: 0, End: duration, ArrowRight: time + 5, ArrowLeft: time - 5 };
        if (disabled || !(event.key in keys)) return;
        event.preventDefault();
        seekEnd(Math.min(duration, Math.max(0, keys[event.key])));
      }}>
      <span className="progress"><span style={{ width: duration ? `${position / duration * 100}%` : 0 }} /></span>
    </div>
  );
}
