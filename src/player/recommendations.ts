import { appConfig } from "../app.config";
import { currentLibrary, sessionVersion, updateLibrary } from "../auth/device";
import { clipEntry, feed, firstEntry, showFor, type Entry, type Show } from "./config";
import { feedEntry, progressFor, resumeEntry, type Progress } from "./progress";

const rules = appConfig.recommendations;
const order = [...new Set([...rules.order, ...feed.map(show => show.id)])];
const highlights = [...feed].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

// Only the player's natural end event advances a streak. The completed list
// also includes seeks and manual jumps, so it cannot establish a streak.
export function recordCompletion({ show: { id }, episode }: Entry) {
  const state = currentLibrary().discovery;
  const last = state?.last;
  if (last?.id === id && last.episode === episode) return;
  const count = last?.id === id && last.episode + 1 === episode ? last.count + 1 : 1;
  const runs = { ...state?.runs, [id]: Math.max(count, state?.runs?.[id] ?? 0) };
  updateLibrary({ discovery: { clips: state?.clips ?? [], last: { id, episode, count }, runs } });
}

function atEnd(item?: Progress) {
  return item && item.episode === item.drama.episodes && item.seconds >= item.duration;
}

// In a batch release, prefer the first unfinished new episode even if the
// viewer has tried one further ahead. A partial view keeps its own clock.
function newEpisode(item: Progress, released?: number): Entry | undefined {
  const previous = item.caughtUpAt ?? released;
  if (!previous || !item.completed.includes(previous)) return;
  const show = showFor(item.drama);
  for (let episode = previous + 1; episode <= show.episodes; episode++) {
    if (item.completed.includes(episode) || show.unavailable?.includes(episode)) continue;
    return { show, episode, seconds: item.episode === episode ? item.seconds : 0 };
  }
}

function followUp() {
  const { history, saved, discovery } = currentLibrary();
  let latest: Entry | undefined;
  for (const item of history) {
    // The guest's initial My List examples should not override a first visit.
    if (item.sample || ignored.has(item.drama.id)) continue;
    const { id } = item.drama;
    const bookmark = saved.find(save => save.id === id);
    const update = newEpisode(item, bookmark?.released);
    if (update) return update;
    if (latest || atEnd(item)) continue;
    if (!bookmark && (discovery?.runs?.[id] ?? 0) < rules.consecutiveEpisodes) continue;
    const next = resumeEntry(showFor(item.drama));
    if (!item.drama.unavailable?.includes(next.episode)) latest = next;
  }
  return latest;
}

// Prefer unseen titles, then the least recently skimmed highlight. Keep the
// configured order for ties and move finished series to the back.
const ignored = new Set<string>();
export function ignoreDrama(id: string) {
  ignored.add(id);
  selected = undefined;
}

function pick(titles: Show[]) {
  const eligible = titles.filter(show => !ignored.has(show.id));
  if (eligible.length) titles = eligible;
  const clips = currentLibrary().discovery?.clips ?? [];
  const fresh = titles.filter(show => !atEnd(progressFor(show)));
  const choices = fresh.length ? fresh : titles;
  const rank = (id: string) => {
    const index = clips.indexOf(id);
    return index < 0 ? 0 : clips.length - index;
  };
  return choices.reduce((best, item) => rank(item.id) < rank(best.id) ? item : best);
}

export function firstRecommendation(returning = false): Entry {
  const demo = new URLSearchParams(location.search).get("demo");
  if (!returning && demo && !demo.startsWith("feed-")) return firstEntry();
  const scene = returning ? "auto" : demo?.slice("feed-".length) ?? rules.firstScreen;
  if (scene === "new") return clipEntry(highlights[0]);
  return followUp() ?? feedEntry(pick(highlights));
}

// Reverse swipes retrace the user's actual path, including a resumed show
// outside the six highlights. Forget the path when the viewer changes.
const earlier: Show[] = [];
const later: Show[] = [];
let owner = sessionVersion();
let selected: string | undefined;

// Looking at an adjacent frame during a drag must not count as a visit.
export function nextRecommendation(current: Show, direction: number, preview = false): Entry {
  const reset = owner !== sessionVersion() || selected !== current.id;
  const [from, to] = direction > 0 ? [later, earlier] : [earlier, later];
  const path = direction > 0 ? highlights : [...highlights].reverse();
  const index = path.findIndex(item => item.id === current.id);
  const ordered = index < 0 ? path : [...path.slice(index + 1), ...path.slice(0, index)];
  const preferred = ordered.filter(item => !ignored.has(item.id));
  const pool = preferred.length ? preferred : ordered;
  const unseen = reset ? pool : pool.filter(item => !to.some(previous => previous.id === item.id));
  const previous = reset ? undefined : [...from].reverse().find(item => !ignored.has(item.id));
  const next = previous ?? pick(unseen.length ? unseen : pool);
  if (preview) return feedEntry(next);
  if (reset) {
    owner = sessionVersion();
    earlier.length = later.length = 0;
  }
  if (previous) from.splice(from.lastIndexOf(previous));
  to.push(current);
  if (to.length > highlights.length) to.shift();
  selected = next.id;
  return feedEntry(next);
}
