import { appConfig, type Creative } from "../app.config";
import { currentLibrary, updateLibrary } from "../auth/device";
import { scenario } from "../commerce/config";
import { isAdFree } from "../commerce/model";
import type { Entry } from "./config";

const { ads } = appConfig;
const scenes = ["ad-before", "ad-external", "ad-house", "ad-skip", "ad-failure", "ad-off", "ad-upgrade", "ad-expired", "ad-vip"];
export const episodePreview = scenes.includes(scenario.demo ?? "");
export const feedPreview = scenario.demo === "ad-feed";
const enabled = ads.enabled && scenario.demo !== "ad-off" && ads.creatives.length > 0;
const inFeed = enabled && (ads.feedEnabled || feedPreview);
const counters = () => currentLibrary().advertising ?? { completed: 0, seen: [], rotation: 0 };
const save = (delta: Partial<ReturnType<typeof counters>>) =>
  updateLibrary({ advertising: { ...counters(), ...delta } });

export function recordEpisode() {
  if (enabled && !isAdFree()) save({ completed: Math.min(ads.interval, counters().completed + 1) });
}

export function episodeDue(upcoming = false) {
  return enabled && !isAdFree() && counters().completed + Number(upcoming) >= ads.interval;
}

export function recordImpression(id: string) {
  if (!inFeed || isAdFree()) return;
  const { seen } = counters();
  if (!seen.includes(id)) save({ seen: [...seen, id] });
}

export type Placement = {
  creative: Creative;
  elapsed: number;
  fail?: boolean;
} & ({ kind: "episode"; target: Entry } | { kind: "feed"; direction: number });

function creative() {
  return ads.creatives[counters().rotation % ads.creatives.length];
}

export function episodeAd(target: Entry): Placement {
  return { kind: "episode", target, creative: creative(), elapsed: 0 };
}

export function feedAd(direction: number): Placement | undefined {
  if (inFeed && !isAdFree() && counters().seen.length >= ads.feedInterval) {
    return { kind: "feed", creative: creative(), direction, elapsed: 0 };
  }
}

// Reset only the matching counter. A failed slot is consumed as well so it
// cannot trap the viewer in a series of identical attempts.
export function consumeAd(placement: Placement) {
  if (isAdFree()) return;
  save({ rotation: counters().rotation + 1, ...(placement.kind === "feed" ? { seen: [] } : { completed: 0 }) });
}

// The preview decoder stays paused behind the ad and never records a view.
export function initialAd(start?: Entry): Placement | undefined {
  if (!enabled || isAdFree()) return;
  if (!start && feedPreview) return { kind: "feed", creative: creative(), direction: 1, elapsed: 0 };
  if (!start?.adPreview) return;
  const demo = scenario.demo;
  return {
    ...episodeAd({ show: start.show, episode: start.episode + 1, seconds: 0 }),
    elapsed: demo === "ad-skip" ? ads.skipAfter : 0,
    fail: demo === "ad-failure",
  };
}

export function previewEpisode(show: Entry["show"]): Entry {
  const demo = scenario.demo ?? "";
  const direct = ["ad-external", "ad-house", "ad-skip", "ad-failure"].includes(demo);
  const episode = 5;
  const rotation = Math.max(0, ads.creatives.findIndex(item => item.type === (demo === "ad-house" ? "house" : "external")));
  const completed = isAdFree() || demo === "ad-expired" ? 0 : Math.max(0, ads.interval - Number(!direct));
  save({ completed, rotation });
  if (direct && (!enabled || isAdFree())) return { show, episode: episode + 1, seconds: 0 };
  return { show, episode, seconds: direct ? 80 : 75, paused: direct, adPreview: direct };
}
