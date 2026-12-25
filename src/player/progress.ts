import { catalog, timestamp, type Drama } from "../data";
import { currentLibrary, participants, sessionVersion, subscribe, updateLibrary } from "../auth/device";
import type { Progress } from "../auth/demo";
import { clipEntry, feed, showFor, type Entry, type Show } from "./config";

export { subscribe };
export type { Progress };

const feedPositions = new Map<string, Entry>();
const versions = new Map<string, number>();
let serial = 0;
let floor = 0;
let owner = sessionVersion();
subscribe(() => {
  if (owner === sessionVersion()) return;
  owner = sessionVersion();
  // Every version issued to a previous decoder (including after a deletion)
  // must be older than the first possible version in the new session.
  floor = ++serial;
  versions.clear();
  feedPositions.clear();
});

export const watchHistory = () => currentLibrary().history;
export const savedDramas = () => currentLibrary().saved;
export const progressFor = (drama: Drama) => watchHistory().find(item => item.drama.id === drama.id);
export const progressVersion = (id: string) => versions.get(id) ?? floor;

export function deleteHistory(ids: string[]) {
  for (const id of ids) {
    versions.set(id, ++serial);
    feedPositions.delete(id);
  }
  const state = currentLibrary().discovery;
  const discovery = state && {
    clips: state.clips.filter(id => !ids.includes(id)),
    last: state.last && !ids.includes(state.last.id) ? state.last : undefined,
    runs: Object.fromEntries(Object.entries(state.runs ?? {}).filter(([id]) => !ids.includes(id))),
  };
  updateLibrary({ history: watchHistory().filter(item => !ids.includes(item.drama.id)), discovery });
}

export function toggleSaved(id: string) {
  const session = sessionVersion();
  const bookmarks = savedDramas();
  const index = bookmarks.findIndex(item => item.id === id);
  const removed = bookmarks[index];
  const saved = removed
    ? bookmarks.filter(item => item.id !== id)
    : [{ id, released: catalog[id].episodes }, ...bookmarks];
  updateLibrary({ saved });
  // Undo restores both the original order and the original update status.
  if (removed) return () => {
    if (session !== sessionVersion() || savedDramas().some(item => item.id === id)) return;
    const restored = [...savedDramas()];
    restored.splice(index, 0, removed);
    updateLibrary({ saved: restored });
  };
}

export function feedEntry(show: Show): Entry {
  const position = feedPositions.get(show.id);
  if (position) return position;
  const clip = feed.find(item => item.id === show.id);
  return clip ? clipEntry(clip) : resumeEntry(show);
}

function finishedSeries(item: Progress) {
  return item.seconds >= item.duration && item.episode === item.drama.episodes
    && (item.drama.ongoing || item.completed.length === item.drama.episodes);
}

export function watchLabel(item?: Progress) {
  if (!item) return "Not started";
  if (item.seconds < item.duration) return `Ep ${item.episode} · ${timestamp(item.seconds)}`;
  if (finishedSeries(item)) return item.drama.ongoing ? "Caught up" : "Finished";
  return `Finished Ep ${item.episode}`;
}

export function resumeEntry(show: Show): Entry {
  const progress = progressFor(show);
  if (!progress || (!show.ongoing && finishedSeries(progress))) return { show, episode: 1, seconds: 0 };
  const { episode, seconds, duration } = progress;
  if (seconds < duration) return { show, episode, seconds };
  return { show, episode: Math.min(episode + 1, show.episodes), seconds: 0 };
}

export function detailPlayback(drama: Drama) {
  const progress = progressFor(drama);
  const entry = resumeEntry(showFor(drama));
  const finished = progress && finishedSeries(progress);
  const replay = finished && !drama.ongoing;
  const unavailable = drama.unavailable?.includes(entry.episode);
  const lastEnded = progress && progress.episode === drama.episodes && progress.seconds >= progress.duration;
  return { entry, replay, showDetails: lastEnded || unavailable };
}

const compactViews = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
export function seriesViews(drama: Drama) {
  const extra = participants().reduce((n, p) => n + (p.seriesViews?.[drama.id] ?? 0), 0);
  const base = parseFloat(drama.views) * (drama.views.endsWith("M") ? 1e6 : drama.views.endsWith("K") ? 1e3 : 1);
  return compactViews.format(base + extra);
}

export function remember(entry: Entry, seconds: number, duration: number, preview: boolean, version: number, newView = false) {
  const { show, episode } = entry;
  // A paused decoder can still deliver timeupdate or cleanup after deletion.
  if (version !== progressVersion(show.id)) return;
  const previewUntil = preview ? entry.previewUntil : undefined;
  feedPositions.set(show.id, { show, episode, seconds, previewUntil, discussion: entry.discussion });
  const discovery = currentLibrary().discovery ?? { clips: [] };
  if (preview) {
    // Keep clip impressions separate from episode progress. Only the first
    // frame of a new title needs to update the per-account recency list.
    if (discovery.clips[0] !== show.id) {
      const clips = [show.id, ...discovery.clips.filter(id => id !== show.id)];
      updateLibrary({ discovery: { ...discovery, clips } });
    }
    return;
  }

  const previous = progressFor(show);
  const watched = previous?.watched ?? [];
  const completed = previous?.completed ?? [];
  const ended = seconds >= duration;
  let saved = savedDramas();
  if (ended && episode === show.episodes) {
    const acknowledge = <T extends { id: string; released: number }>(item: T) =>
      item.id === show.id && item.released < episode ? { ...item, released: episode } : item;
    saved = saved.map(acknowledge);
  }
  const latest = {
    drama: catalog[show.id], episode, seconds, duration, watchedAt: Date.now(),
    positions: { ...previous?.positions, ...(previous && { [previous.episode]: previous.seconds }), [episode]: seconds },
    caughtUpAt: ended && episode === show.episodes ? episode : previous?.caughtUpAt,
    watched: watched.includes(episode) ? watched : [...watched, episode],
    completed: !ended || completed.includes(episode) ? completed : [...completed, episode],
  };
  const last = discovery.last;
  const interrupted = last && !ended && (last.id !== show.id || episode !== last.episode + 1);
  const clips = discovery.clips.filter(id => id !== show.id);
  updateLibrary({
    ...(newView && { seriesViews: { ...currentLibrary().seriesViews,
      [show.id]: (currentLibrary().seriesViews?.[show.id] ?? 0) + 1 } }),
    history: [latest, ...watchHistory().filter(item => item !== previous)], saved,
    discovery: { ...discovery, clips, last: interrupted ? undefined : last },
  });
}
