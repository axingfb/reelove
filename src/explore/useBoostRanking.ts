import { useEffect, useState } from "react";
import { appConfig } from "../app.config";
import { participants, socialVersion, subscribe } from "../auth/device";
import { catalog } from "../data";
import { recentBoosts } from "../social/reactions";

const { snapshot, decay, mostBoostedLimit, tieBreakHours, rankDelayMs } = appConfig.explore;

function rankBoosted() {
  const now = Date.now();
  const stats = new Map(Object.entries(snapshot).map(([id, base]) => [id, { ...base }]));
  for (const { social } of participants()) {
    for (const vote of social?.boosts ?? []) {
      const row = stats.get(vote.showId);
      if (!row) continue;
      const n = Object.values(recentBoosts(vote, now)).reduce((sum, value) => sum + value, 0);
      if (!n) continue;
      row.boostPoints += decay.base + decay.extra * (n - 1) / (n + decay.offset);
      row.boosters++;
      if (now - vote.at < tieBreakHours * 3_600_000) row.recentBoosters++;
    }
  }
  return [...stats].filter(([id]) => catalog[id])
    .sort(([a, left], [b, right]) =>
      right.boostPoints - left.boostPoints ||
      right.boosters - left.boosters ||
      right.recentBoosters - left.recentBoosters ||
      catalog[b].premiered.localeCompare(catalog[a].premiered))
    .slice(0, mostBoostedLimit)
    .map(([id]) => catalog[id]);
}

// Keep the tap target in place through a burst. Totals subscribe separately
// so they can update immediately without re-rendering the whole list.
export function useBoostRanking() {
  const [order, setOrder] = useState(rankBoosted);
  useEffect(() => {
    let version = socialVersion();
    let timer: number;
    const unsubscribe = subscribe(() => {
      if (version === socialVersion()) return;
      version = socialVersion();
      clearTimeout(timer);
      timer = window.setTimeout(() => setOrder(rankBoosted()), rankDelayMs);
    });
    return () => { unsubscribe(); clearTimeout(timer); };
  }, []);
  return order;
}
