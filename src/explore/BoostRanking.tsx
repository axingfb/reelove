import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { InfoIcon, XIcon } from "@phosphor-icons/react";
import { appConfig } from "../app.config";
import { subscribe } from "../auth/device";
import { Cover } from "../components";
import { episodeCount, type Drama } from "../data";
import { FlipCount } from "../FlipCount";
import { useHub } from "../hub/Hub";
import { BottomSheet } from "../player/EpisodeSheet";
import { BoostButton } from "../social/BoostButton";
import { totalBoosts } from "../social/reactions";

const { periodDays, refreshHours, medalCount } = appConfig.explore;

export function Rank({ rank, badge }: { rank: number; badge?: boolean }) {
  const medal = rank <= medalCount;
  if (badge && !medal) return null;
  return <span className="rank" data-medal={medal ? rank : undefined} aria-label={`Rank ${rank}`}>{rank}</span>;
}

function BoostRules() {
  const { back } = useHub();
  return (
    <BottomSheet label="Most Boosted" className="explore-sheet boost-rules" onClose={back}>
      <h2>Most Boosted</h2>
      <button className="sheet-close" aria-label="Close rules" onClick={back}><XIcon size={21} /></button>
      <div className="sheet-scroll">
        <p>Boost your favorite dramas to help them climb the rankings. Every boost counts, but repeated boosts from the same viewer carry less weight.</p>
        <p>Boosts show all-time totals. Rankings use the last {periodDays} days and reflect your boosts right away.</p>
      </div>
    </BottomSheet>
  );
}

function BoostTotal({ drama }: { drama: Drama }) {
  const count = useSyncExternalStore(subscribe, () => totalBoosts(drama));
  return <span className="boost-score"><FlipCount value={count} /> <small>Boosts</small></span>;
}

export function BoostRanking({ results, open }: {
  results: { drama: Drama; rank: number }[]; open: (drama: Drama) => void;
}) {
  const { push } = useHub();
  const list = useRef<HTMLOListElement>(null);
  const positions = useRef(new Map<string, { top: number; rank: number }>());
  useLayoutEffect(() => {
    const previous = positions.current;
    const next = new Map<string, { top: number; rank: number }>();
    positions.current = next;
    if (!list.current?.offsetHeight) return;
    const rows = Array.from(list.current.querySelectorAll("li"));
    for (const row of rows) next.set(row.dataset.id!, { top: row.offsetTop, rank: row.value });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Measure relative to the list, independent of scroll position and desktop zoom.
    for (const row of rows) {
      const old = previous.get(row.dataset.id!);
      if (!old || old.rank === row.value) continue;
      const dy = old.top - row.offsetTop;
      if (!dy) continue;
      const up = dy > 0;
      row.animate([
        { transform: `translateY(${dy}px)`, zIndex: up ? 2 : 0 },
        { offset: .42, opacity: up ? 1 : .35, backgroundColor: up ? "#31111d" : "transparent" },
        { transform: "none", zIndex: up ? 2 : 0 },
      ], { duration: 480, easing: "cubic-bezier(.22,.75,.28,1)" });
    }
  }, [results]);
  const period = periodDays === 1 ? "Last day" : `Last ${periodDays} days`;
  const refresh = refreshHours === 1 ? "Updated hourly" : `Updated every ${refreshHours} hours`;
  return (
    <>
      <div className="boost-period">
        {period} · {refresh}
        <button aria-label="Ranking rules" aria-haspopup="dialog" onClick={() => push(<BoostRules />, { modal: true })}>
          <InfoIcon size={17} />
        </button>
      </div>
      <ol ref={list} className="boost-ranking" aria-label="Most Boosted">
        {results.map(({ drama, rank }) =>
          <li key={drama.id} value={rank} data-id={drama.id}>
            <button className="boost-entry" onClick={() => open(drama)}>
              <Rank rank={rank} />
              <Cover drama={drama} />
              <span className="boost-info">
                <strong>{drama.title}</strong>
                <span className="boost-meta"><span>{drama.genre}</span>{episodeCount(drama)}</span>
                <BoostTotal drama={drama} />
              </span>
            </button>
            <BoostButton showId={drama.id} ranking />
          </li>)}
      </ol>
    </>
  );
}
