import { appConfig } from "../app.config";
import { seasonsFor } from "../details/series";
import type { ShareScope } from "./shareLinks";
import { useSyncExternalStore } from "react";
import { currentLibrary, participants, socialVersion, subscribe, updateLibrary } from "../auth/device";
import type { Drama } from "../data";
import { feed, type Entry } from "../player/config";
import type { BoostVote, Social } from "./model";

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

const hourOf = (time: number) => Math.floor(time / 3_600_000);
const voteCount = (vote?: BoostVote) => vote ? vote.count ?? 1 : 0;

export function useMyBoosts(showId: string) {
  return useSyncExternalStore(subscribe, () => voteCount(social().boosts?.find(v => v.showId === showId)));
}

export function totalBoosts(drama: Drama, people = participants()) {
  const base = appConfig.seriesInteractions.boosts[drama.id]?.raw ?? drama.boosts;
  return people.reduce((sum, p) =>
    sum + voteCount(p.social?.boosts?.find(v => v.showId === drama.id)), base);
}

// Older records only have the last tap time. Keep the lifetime count separate
// from the rolling window so a new tap cannot bring expired boosts back.
export function recentBoosts(vote: BoostVote, now: number) {
  const hours = vote.byHour ?? { [hourOf(vote.at)]: voteCount(vote) };
  const start = hourOf(now) - appConfig.explore.periodDays * 24;
  return Object.fromEntries(Object.entries(hours).filter(([hour]) => Number(hour) > start));
}

export function incrementBoost(showId: string) {
  const boosts = social().boosts ?? [];
  const existing = boosts.find(v => v.showId === showId);
  const at = Date.now();
  const hour = hourOf(at);
  const byHour = existing ? recentBoosts(existing, at) : {};
  byHour[hour] = (byHour[hour] ?? 0) + 1;
  const vote = { showId, at, byHour, count: voteCount(existing) + 1 };
  updateSocial({ boosts: [vote, ...boosts.filter(v => v.showId !== showId)] });
}

export function useSupport(drama: Drama) {
  useSyncExternalStore(subscribe, socialVersion);
  const id = drama.id;
  const target = seasonsFor(drama).reverse().find(s => s.ongoing);
  const round = target?.count ?? 0;
  const season = target?.number;
  const requested = (s?: Social) => !!s?.requests?.some(v => v.showId === id &&
    (v.season === undefined ? v.round === target?.end : v.season === season && v.round === round));
  const people = participants();
  const base = id === "vow" && round === 12 ? 2386 : 115 + (round * 19 + drama.boosts) % 1600;
  return {
    boostCount: totalBoosts(drama, people), canRequest: !!target,
    requested: requested(social()),
    requests: base + people.filter(p => requested(p.social)).length,
    request() {
      if (!target || requested(social())) return;
      updateSocial({ requests: [{ showId: id, season, round, at: Date.now() }, ...social().requests ?? []] });
    },
  };
}

function episodeKey({ show, episode }: Entry) {
  return show.id + ":" + episode;
}

export function recordShare(entry: Entry, scope: ShareScope) {
  const key = scope === "drama" ? "series:" + entry.show.id : episodeKey(entry);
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
