import { RocketLaunchIcon, StarIcon } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { appConfig } from "../app.config";
import { FlipCount } from "../FlipCount";
import { formatCount, incrementBoost, useMyBoosts } from "./reactions";
import "./boost.css";

// Mount the particle pool only for the active burst, even in a long ranking list.
const particles = Array.from({ length: 30 }, (_, i) => i % 2
  ? <StarIcon key={i} weight="fill" size={12} />
  : <RocketLaunchIcon key={i} weight="fill" size={16} />);

type Props = { showId: string; count?: number; ranking?: boolean };

export function BoostButton({ showId, count, ranking }: Props) {
  const mine = useMyBoosts(showId);
  const [combo, setCombo] = useState(0);
  const timer = useRef<number>(0);
  const icon = useRef<SVGSVGElement>(null);
  const burst = useRef<HTMLSpanElement>(null);
  const player = count !== undefined;
  const personal = "×" + formatCount(mine);
  const description = [
    player && formatCount(count) + " Boosts",
    mine > 0 && `You boosted ${formatCount(mine)} ${mine === 1 ? "time" : "times"}`,
  ].filter(Boolean).join(". ");
  useEffect(() => () => clearTimeout(timer.current), []);

  function boost() {
    incrementBoost(showId);
    setCombo(n => n + 1);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCombo(0), appConfig.seriesInteractions.comboMs);
  }

  useLayoutEffect(() => {
    if (!combo || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rocket = icon.current!;
    rocket.getAnimations().forEach(a => a.cancel());
    rocket.animate([{ transform: "scale(.88)" }, { transform: "translateY(-4px) scale(1.22)" }, { transform: "none" }], 260);
    const pool = burst.current!.children;
    for (let i = 0; i < (combo > 5 ? 5 : 3); i++) {
      const particle = pool[(combo * 5 + i) % pool.length];
      particle.getAnimations().forEach(a => a.cancel());
      const x = Math.random() * 120 - 88;
      const rise = 105 + Math.random() * 85 + Math.min(combo, 10) * 3;
      particle.animate([{ opacity: 1, transform: "scale(.5)" },
        { opacity: .95, offset: .42, transform: `translate(${x * .6}px, -${rise * .55}px) rotate(${x * .5}deg) scale(1.25)` },
        { opacity: 0, transform: `translate(${x}px, -${rise}px) rotate(${x}deg) scale(.85)` }
      ], { duration: 1050 + Math.random() * 350, easing: "ease-out" });
    }
  }, [combo]);

  return (
    <button className={player ? "series-boost icon-button" : "series-boost"} aria-label="Boost"
      data-boosted={mine > 0 || undefined} aria-description={description || undefined} onClick={boost}>
      <RocketLaunchIcon ref={icon} weight={player || ranking || mine ? "fill" : "regular"} size={player ? "var(--action-icon)" : 26} />
      {player ? <FlipCount value={count} /> : !mine ? "Boost" : ranking ? personal : `Boost ${personal}`}
      {combo > 0 && <>
        <span className="boost-particles" ref={burst} aria-hidden="true">{particles}</span>
        <b key={combo} className="boost-combo" aria-hidden="true">{ranking ? personal : "×" + combo}</b>
      </>}
    </button>
  );
}
