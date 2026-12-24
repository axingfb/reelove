import { catalog, type Viewing } from "../data";
import { guestSocial, vipSocial, type Social } from "../social/model";
import type { Preferences } from "../hub/preferences";
import type { SupportData } from "../support/model";

const code = "123456";
export const verification = { length: code.length, code, resendSeconds: 60, validSeconds: 300 };
export const nicknameLimit = 20;
export type Provider = "Facebook" | "Google" | "Apple";
export type Credential = { phone: string } | { provider: Provider; alternate?: boolean };
export type Profile = { id: string; name: string; avatar: string | null; expires?: string };
export type Progress = Viewing & { watched: number[]; completed: number[] };

export type Library = {
  history: Progress[];
  saved: { id: string; released: number }[];
  social?: Social;
  alerts?: { id: string; released: number; at: number }[];
  preferences?: Preferences;
  support?: SupportData;
};
type DemoAccount = { phone: string; provider?: Provider; profile: Profile; library?: Library };

// Only demo seeds imply sequential viewing. Actual episodes may be skipped.
function watched(id: string, episode: number, seconds: number, minutesAgo: number, duration = 80): Progress {
  const seen = Array.from({ length: episode }, (_, i) => i + 1);
  return {
    drama: catalog[id], episode, seconds, duration, watchedAt: Date.now() - minutesAgo * 60_000,
    watched: seen, completed: seconds < duration ? seen.slice(0, -1) : seen,
  };
}
function bookmark(id: string, released = catalog[id].episodes) {
  return { id, released };
}

// Both collections are newest first. "released" is the last acknowledged
// episode for that save, so the badge and tab dot need no separate state.
export function guestLibrary(demo: string | null): Library {
  return {
    social: guestSocial(demo),
    alerts: demo === "push" ? [{ id: "vow", released: 10, at: Date.now() - 86_400_000 }] : [],
    history: demo === "no-history" || demo === "empty" ? [] : [
      demo === "ending" ? watched("vow", 12, 76, 2) : watched("vow", 10, demo === "updates" || demo === "push" ? 80 : 38, 2),
      watched("manila", 4, 10, 15, 50.4),
      watched("summer", 21, 25, 46),
      watched("heiress", 8, 45, 95),
      watched("moon", 31, 72, 210),
      watched("billionaire", 12, 18, 380),
      watched("palace", 22, 80, 745),
      watched("air", 18, 80, 1480),
      watched("storm", 50, 80, 1630),
      watched("mistake", 6, 80, 1980),
      watched("wife", 4, 22, 3390),
      watched("royal", 25, 53, 4210),
    ],
    saved: demo === "no-saved" || demo === "empty" ? [] : [
      bookmark("vow", 10), bookmark("heiress"), bookmark("moon"), bookmark("bride"),
      bookmark("palace"), bookmark("air"), bookmark("storm"), bookmark("mistake"),
      bookmark("summer"), bookmark("royal"),
    ],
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
      alerts: [
        { id: "moon", released: 36, at: Date.now() - 7_200_000 },
        { id: "prince", released: 70, at: Date.now() - 2 * 86_400_000 },
      ],
      history: [watched("vow", 4, 15, 5), watched("fate", 17, 24, 73), watched("prince", 8, 52, 1810)],
      saved: [bookmark("prince"), bookmark("fate"), bookmark("mother")],
    },
  },
  vip: {
    phone: "+639170000004", provider: "Apple",
    profile: { id: "825367108", name: "Axing", avatar: "./art/avatar.jpeg", expires: "Jan 23, 2027" },
    library: {
      social: vipSocial,
      alerts: [
        { id: "bride", released: 6, at: Date.now() - 21_600_000 },
        { id: "air", released: 18, at: Date.now() - 86_400_000 },
        { id: "cross", released: 44, at: Date.now() - 4 * 86_400_000 },
      ],
      history: [watched("bride", 6, 35, 12), watched("wife", 28, 49, 54), watched("cross", 44, 80, 1560)],
      saved: [bookmark("bride", 6), bookmark("cross"), bookmark("wife"), bookmark("hunter")],
    },
  },
};
