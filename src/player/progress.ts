import { catalog, timestamp, type Drama } from "../data";
import { currentLibrary, sessionVersion, subscribe, updateLibrary } from "../auth/device";
import type { Progress } from "../auth/demo";
import { clipEntry, showFor, type Entry, type Recommendation, type Show } from "./config";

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
  updateLibrary({ history: watchHistory().filter(item => !ids.includes(item.drama.id)) });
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

export function feedEntry(show: Recommendation): Entry {
  return feedPositions.get(show.id) ?? clipEntry(show);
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
  const caughtUp = finished && drama.ongoing;
  const unavailable = drama.unavailable?.includes(entry.episode);
  const lastEnded = progress && progress.episode === drama.episodes && progress.seconds >= progress.duration;
  return {
    progress, entry, caughtUp,
    showDetails: lastEnded || unavailable,
    label: !progress ? "Watch from Ep 1" : replay ? "Watch Again"
      : caughtUp ? `Replay Ep ${entry.episode}` : `Resume Ep ${entry.episode}`,
    restart: !!progress && !replay,
  };
}

export function remember(entry: Entry, seconds: number, duration: number, preview: boolean, version: number) {
  const { show, episode } = entry;
  // A paused decoder can still deliver timeupdate or cleanup after deletion.
  if (version !== progressVersion(show.id)) return;
  const previewUntil = preview ? entry.previewUntil : undefined;
  feedPositions.set(show.id, { show, episode, seconds, previewUntil, discussion: entry.discussion });
  if (preview) return;

  const previous = progressFor(show);
  const watched = previous?.watched ?? [];
  const completed = previous?.completed ?? [];
  const ended = seconds >= duration;
  let saved = savedDramas();
  let alerts = currentLibrary().alerts;
  // Both collections acknowledge a release independently of history. Clearing
  // progress or removing one of the two records must not affect the other.
  if (ended && episode === show.episodes) {
    const acknowledge = <T extends { id: string; released: number }>(item: T) =>
      item.id === show.id && item.released < episode ? { ...item, released: episode } : item;
    saved = saved.map(acknowledge);
    alerts = alerts?.map(acknowledge);
  }
  const latest = {
    drama: catalog[show.id], episode, seconds, duration, watchedAt: Date.now(),
    watched: watched.includes(episode) ? watched : [...watched, episode],
    completed: !ended || completed.includes(episode) ? completed : [...completed, episode],
  };
  updateLibrary({ history: [latest, ...watchHistory().filter(item => item !== previous)], saved, alerts });
}
