import { appConfig } from "../app.config";
import { catalog, type Viewing } from "../data";
import { guestSocial, vipSocial, type Social } from "../social/model";
import type { Preferences } from "../hub/preferences";
import type { SupportData } from "../support/model";

export type Provider = "Facebook" | "Google" | "Apple";
export type Credential = { phone: string } | { provider: Provider; alternate?: boolean };
export type Profile = { id: string; name: string; avatar: string | null; expires?: string };
export type Progress = Viewing & { positions?: Record<number, number>; watched: number[]; completed: number[]; sample?: boolean; caughtUpAt?: number };

export type Library = {
  history: Progress[];
  saved: { id: string; released: number; viewedRelease?: number }[];
  social?: Social;
  seriesViews?: Record<string, number>;
  preferences?: Partial<Preferences>;
  discovery?: { clips: string[]; last?: { id: string; episode: number; count: number }; runs?: Record<string, number> };
  advertising?: { completed: number; seen: string[]; rotation: number };
  support?: SupportData;
};
type DemoAccount = { phone: string; provider?: Provider; profile: Profile; library?: Library };

type WatchRecord = {
  id: string; episode: number; seconds: number; watchedAt: number | string; duration?: number;
};

function historyFor(profile: keyof typeof appConfig.library.history, demo?: string | null): Progress[] {
  const now = Date.now();
  const latest = new Map<string, Progress>();
  const rows: WatchRecord[] = appConfig.library.history[profile];
  for (const row of rows) {
    const { id, watchedAt, duration = 80 } = row;
    const drama = catalog[id];
    const time = typeof watchedAt === "number" ? now - watchedAt * 60_000 : Date.parse(watchedAt);
    if (!drama || !Number.isFinite(time) || duration <= 0 || (latest.get(id)?.watchedAt ?? -Infinity) >= time) continue;
    const ending = id === "vow" && demo === "ending";
    const updates = id === "vow" && (demo === "updates" || demo === "push");
    const episode = Math.max(1, Math.min(drama.episodes, ending ? 12 : updates ? 10 : Math.floor(row.episode)));
    const seconds = Math.max(0, Math.min(duration, ending ? 76 : updates ? duration : row.seconds));
    const watched = Array.from({ length: episode }, (_, i) => i + 1);
    latest.set(id, {
      drama, episode, seconds, duration, watchedAt: time, watched,
      completed: seconds < duration ? watched.slice(0, -1) : watched,
      sample: profile === "guest",
    });
  }
  return [...latest.values()].sort((a, b) => b.watchedAt - a.watchedAt);
}

function bookmarks(profile: keyof typeof appConfig.library.saved) {
  const rows: readonly { id: string; updated: boolean; released?: number }[] = appConfig.library.saved[profile];
  const seen = new Set<string>();
  return rows.flatMap(({ id, updated, released }) => {
    if (!catalog[id] || seen.has(id)) return [];
    seen.add(id);
    const latest = catalog[id].episodes;
    const previous = Math.max(0, Math.min(released ?? latest - 1, latest - 1));
    return [{ id, released: updated ? previous : latest }];
  });
}

// Both collections are newest first. "released" is the last acknowledged
// episode for that save, so the badge and tab dot need no separate state.
export function guestLibrary(demo: string | null): Library {
  return {
    social: guestSocial(demo),
    history: demo === "no-history" || demo === "empty" ? [] : historyFor("guest", demo),
    saved: demo === "no-saved" || demo === "empty" ? [] : bookmarks("guest"),
  };
}

// An existing library (even if later emptied) marks a returning account.
// A phone and its listed provider always resolve to the same account.
export const demoAccounts: Record<string, DemoAccount> = {
  newA: {
    phone: "+639170000001", provider: "Google",
    profile: { id: "741962503", name: "Jamie", avatar: null },
  },
  newB: {
    phone: "+639170000002",
    profile: { id: "741962504", name: "Kai", avatar: null },
  },
  returning: {
    phone: "+639170000003", provider: "Facebook",
    profile: { id: "510384726", name: "Mia", avatar: "./art/avatar.jpg" },
    library: {
      social: { likes: [{ showId: "vow", episode: 4, at: Date.now() - 700_000 }] },
      history: historyFor("regular"),
      saved: bookmarks("regular"),
    },
  },
  vip: {
    phone: "+639170000004", provider: "Apple",
    profile: { id: "825367108", name: "Axing", avatar: "./art/avatar.jpeg", expires: "Jan 23, 2027" },
    library: {
      social: vipSocial,
      history: historyFor("vip"),
      saved: bookmarks("vip"),
    },
  },
};
