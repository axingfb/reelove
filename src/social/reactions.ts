import { useSyncExternalStore } from "react";
import { currentLibrary, participants, socialVersion, subscribe, updateLibrary } from "../auth/device";
import type { Drama } from "../data";
import { feed, type Entry } from "../player/config";
import type { Social } from "./model";

export const formatCount = (value: number) => value.toLocaleString("en-US");
export const social = (): Social => currentLibrary().social ?? {};
export function updateSocial(patch: Partial<Social>) {
  updateLibrary({ social: { ...social(), ...patch } });
}

export function useLikes() {
  useSyncExternalStore(subscribe, socialVersion);
  return social().likes ?? [];
}

export function toggleLike(showId: string, episode: number) {
  const likes = social().likes ?? [];
  const others = likes.filter(item => item.showId !== showId || item.episode !== episode);
  updateSocial({ likes: others.length === likes.length ? [{ showId, episode, at: Date.now() }, ...likes] : others });
}

// All viewers see the public totals. Ownership and the first-boost hint remain
// local to the active library, which moves intact when a new account is created.
export function toggleBoost(showId: string) {
  const { boosts = [], boostedBefore } = social();
  if (boosts.some(v => v.showId === showId)) {
    updateSocial({ boosts: boosts.filter(v => v.showId !== showId) });
    return false;
  }
  updateSocial({ boosts: [{ showId, at: Date.now() }, ...boosts], boostedBefore: true });
  return !boostedBefore;
}

export function useSupport(drama: Drama) {
  useSyncExternalStore(subscribe, socialVersion);
  const id = drama.id;
  const round = drama.episodes;
  const boosted = (s?: Social) => !!s?.boosts?.some(v => v.showId === id);
  const requested = (s?: Social) => !!s?.requests?.some(v => v.showId === id && v.round === round);
  const people = participants();
  const base = id === "vow" && round === 12 ? 2386 : 115 + (round * 19 + drama.boosts) % 1600;
  return {
    boosted: boosted(social()),
    boostCount: drama.boosts + people.filter(p => boosted(p.social)).length,
    requested: requested(social()),
    requests: base + people.filter(p => requested(p.social)).length,
    request() {
      if (!drama.ongoing || requested(social())) return;
      updateSocial({ requests: [{ showId: id, round, at: Date.now() }, ...social().requests ?? []] });
    },
  };
}

function episodeKey({ show, episode }: Entry) {
  return show.id + ":" + episode;
}

export function recordShare(entry: Entry) {
  const key = episodeKey(entry);
  const shares = social().shares ?? {};
  updateSocial({ shares: { ...shares, [key]: (shares[key] ?? 0) + 1 } });
}

export function useReactions(entry: Entry) {
  const { show, episode } = entry;
  const support = useSupport(show);
  const people = participants();
  const liked = (s?: Social) => !!s?.likes?.some(v => v.showId === show.id && v.episode === episode);
  const featured = feed.find(item => item.id === show.id)?.highlight.episode ?? 1;
  const base = show.counts[0] + (featured - episode) * 83;
  return {
    support,
    liked: liked(social()),
    likes: base + people.filter(p => liked(p.social)).length,
    shares: people.reduce((count, p) => count + (p.social?.shares?.[episodeKey(entry)] ?? 0), show.counts[3]),
  };
}
