import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import {
  ApertureIcon, BookOpenIcon, CaretLeftIcon, SpeakerHighIcon, SpeakerSlashIcon, SpinnerGapIcon,
} from "@phosphor-icons/react";
import { appConfig, type Creative } from "../app.config";
import { HubPage, useHub } from "../hub/Hub";
import { IconButton } from "../components";
import { hidden } from "./usePlayback";
import type { Placement } from "./advertising";
import "./commercial.css";

const { ads } = appConfig;

function Brand({ item }: { item: Creative }) {
  const Mark = item.logo === "aperture" ? ApertureIcon : BookOpenIcon;
  return <div className="campaign-brand" data-type={item.type}>
    {item.type === "house" && <Mark weight="fill" size={23} />}
    {item.brand}
  </div>;
}

function Landing({ item }: { item: Creative }) {
  const { back } = useHub();
  return <HubPage title={item.brand} className="campaign-detail"
    footer={<button className="campaign-cta" onClick={back}>Back to video</button>}>
    <img src={item.image} alt={item.title} />
    <h3>{item.title}</h3>
    <p>{item.detail}</p>
  </HubPage>;
}

type Props = {
  placement: Placement; active: boolean; onFinish: (direction?: number) => void;
  onBack: () => void; onUpgrade: () => void;
};

export function Commercial({ placement, active, onFinish, onBack, onUpgrade }: Props) {
  const { creative: item, fail } = placement;
  const feed = placement.kind === "feed";
  const { push } = useHub();
  const sound = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(true);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(() => !hidden());
  const [seconds, setSeconds] = useState(placement.elapsed);
  const elapsed = useRef(placement.elapsed * 1000);
  const remaining = Math.max(0, ads.duration - seconds);
  const wait = Math.max(0, ads.skipAfter - seconds);
  const running = active && visible;
  const finish = useEffectEvent(() => onFinish());

  useLayoutEffect(() => {
    const check = () => setVisible(!hidden());
    const hide = () => setVisible(false);
    const review = new MutationObserver(check);
    review.observe(document.body, { attributes: true, attributeFilter: ["data-review"] });
    document.addEventListener("visibilitychange", check);
    window.addEventListener("resize", check);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", check);
    return () => {
      review.disconnect();
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("resize", check);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", check);
    };
  }, []);

  // Time only the visible intervals. Re-renders, login sheets and landing pages
  // keep both the fractional clock and the existing audio element intact.
  const loading = useRef(0);
  useLayoutEffect(() => {
    if (!running) return;
    const start = performance.now();
    if (!ready) {
      const timeout = setTimeout(finish, Math.max(0, ads.loadTimeoutMs - loading.current));
      return () => {
        clearTimeout(timeout);
        loading.current += performance.now() - start;
      };
    }
    const node = sound.current;
    const offset = elapsed.current;
    const tick = () => {
      const ms = offset + performance.now() - start;
      elapsed.current = ms;
      setSeconds(Math.floor(ms / 1000));
      if (ms >= ads.duration * 1000) finish();
    };
    const timer = window.setInterval(tick, 80);
    tick();
    return () => {
      clearInterval(timer);
      elapsed.current = offset + performance.now() - start;
      node?.pause();
    };
  }, [running, ready]);

  useEffect(() => {
    const node = sound.current;
    if (!node || !running || !ready || muted) return;
    const clock = elapsed.current / 1000;
    node.currentTime = node.duration ? clock % node.duration : clock;
    void node.play().catch(error => { if (error.name !== "AbortError") setMuted(true); });
    return () => node.pause();
  }, [running, ready, muted]);

  function learn() {
    push(<Landing item={item} />);
    const url = new URL(location.href);
    url.hash = item.url;
    history.replaceState(history.state, "", url);
  }

  const swipe = useRef<{ x: number; y: number; rotated: boolean }>(undefined);
  function down(event: PointerEvent<HTMLElement>) {
    if (!feed || !event.isPrimary) return;
    const rotated = !!event.currentTarget.closest(".expanded") && matchMedia("(orientation: portrait)").matches;
    swipe.current = { x: event.clientX, y: event.clientY, rotated };
    if (!(event.target as Element).closest("button")) event.currentTarget.setPointerCapture(event.pointerId);
  }
  function up(event: PointerEvent<HTMLElement>) {
    const from = swipe.current;
    swipe.current = undefined;
    if (!from || !event.isPrimary) return;
    const distance = from.rotated ? from.x - event.clientX : event.clientY - from.y;
    if (Math.abs(distance) >= 38) onFinish(distance < 0 ? 1 : -1);
  }

  return <section className="commercial" aria-label={feed ? "Sponsored" : "Advertisement"}
    data-running={running && ready} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { swipe.current = undefined; }}>
    {!fail && <img className="campaign-art" src={item.image} alt="" onLoad={() => setReady(true)} onError={() => onFinish()} />}
    {ready && item.audio && <audio ref={sound} src={item.audio} preload="auto" loop muted={muted} />}
    {!ready && <div className="busy" role="status" aria-label="Loading ad"><SpinnerGapIcon size={28} /></div>}
    <header className="campaign-top">
      {!feed && <IconButton label="Back" icon={CaretLeftIcon} size={22} weight="bold" onClick={onBack} />}
      <div className="campaign-clock">{feed ? "Sponsored" : "Ad"}<span>{remaining}s</span></div>
      {!feed && <button className="campaign-skip" disabled={!ready || wait > 0} onClick={() => onFinish()}>
        {wait ? `Skip in ${wait}s` : "Skip ad"}
      </button>}
    </header>
    {ready && <div className="campaign-copy">
      <div className="campaign-row">
        <Brand item={item} />
        {item.audio && <IconButton label={muted ? "Unmute ad" : "Mute ad"} icon={muted ? SpeakerSlashIcon : SpeakerHighIcon}
          size={21} weight="fill" onClick={() => setMuted(value => !value)} />}
      </div>
      <h2>{item.title}</h2>
      <p>{item.description}</p>
      <button className="campaign-cta" onClick={learn}>{item.button}</button>
      {!feed && <button className="campaign-vip" onClick={onUpgrade}>Go VIP to remove ads</button>}
    </div>}
  </section>;
}
