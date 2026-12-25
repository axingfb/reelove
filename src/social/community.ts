import { useMemo, useSyncExternalStore } from "react";
import { currentProfile, participants, socialVersion, subscribe } from "../auth/device";
import type { Profile } from "../auth/demo";
import { catalog } from "../data";
import { appConfig } from "../app.config";
import { feed, showFor, type Entry } from "../player/config";
import { social, updateSocial } from "./reactions";
import type { Post } from "./model";
import { samples } from "./threads";

export type CommentItem = Post & {
  author: Profile;
  score: number;
  mine: boolean;
  spoiler?: boolean;
  unavailable?: boolean;
};

export function relativeTime(createdAt: number) {
  const seconds = Math.max(0, (Date.now() - createdAt) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h ago";
  return Math.floor(seconds / 86400) + "d ago";
}

function threadKey(entry: Entry) {
  return entry.show.id + ":" + (entry.discussion === "drama" ? "all" : entry.episode);
}

function published() {
  const viewer = currentProfile();
  return participants().flatMap(({ profile, social }) => {
    if (!profile) return [];
    const mine = profile.id === viewer?.id;
    return (social?.posts ?? []).filter(post => mine || !post.review)
      .map(post => ({ ...post, author: profile, mine, score: 0 }));
  });
}

function listed(entry: Entry) {
  const key = threadKey(entry);
  const external = samples(entry, key);
  const local = published().filter(item => item.thread === key);
  const blocked = social().blocked ?? [];
  const rows = [...external, ...local];
  const hidden = new Set(rows.filter(row => blocked.includes(row.author.id)).map(row => row.id));
  const visible = rows.filter(row => !hidden.has(row.id) && !(row.parentId && hidden.has(row.parentId)));
  const items = visible.filter(item => !item.deleted || !item.mine && item.id === "v8-deleted"
    || visible.some(reply => reply.parentId === item.id && !reply.deleted));
  const featured = feed.find(show => show.id === entry.show.id)?.highlight.episode;
  // The feed represents a larger audience. Locally authored posts add to
  // the baseline, with pending and deleted rows excluded for every viewer.
  const baseline = !external.length ? 0 : key === "vow:8" ? 1201 :
    entry.discussion === "drama" ? 314 : featured === entry.episode ? entry.show.counts[1] :
    Math.max(external.length, Math.round(entry.show.counts[1] / 3) + 3 * entry.episode);
  const count = baseline + local.filter(item => !item.review && !item.deleted).length;
  return { items, count, accepted: !!social().guidelines };
}

export function useComments(entry: Entry) {
  const revision = useSyncExternalStore(subscribe, socialVersion);
  return useMemo(() => listed(entry), [entry, revision]);
}

export function useMyComments(): CommentItem[] {
  const revision = useSyncExternalStore(subscribe, socialVersion);
  return useMemo(() => {
    const records = published();
    const own = records.filter(row => row.mine && !row.deleted);
    const originals = new Map(records.map(row => [row.id, row]));
    const threads = new Set<string>();
    for (const { thread, showId, episode, parentId } of own) {
      if (!parentId || threads.has(thread) || !catalog[showId]) continue;
      const entry = { show: showFor(catalog[showId]), episode, seconds: 0 };
      for (const row of samples(entry, thread)) originals.set(row.id, row);
      threads.add(thread);
    }
    function unavailable(id: string) {
      const row = originals.get(id);
      return !row || row.deleted || !!social().blocked?.includes(row.author.id);
    }
    return own.map(row => ({
      ...row,
      unavailable: !!row.parentId && (unavailable(row.parentId) || unavailable(row.replyId ?? row.parentId)),
    })).sort((a, b) => b.createdAt - a.createdAt);
  }, [revision]);
}

export function acceptGuidelines() {
  if (currentProfile()) updateSocial({ guidelines: true });
}

export function blockUser(id: string) {
  const ids = social().blocked ?? [];
  if (id !== currentProfile()?.id && !ids.includes(id)) updateSocial({ blocked: [...ids, id] });
}

export function deleteComment(id: string) {
  const { posts = [] } = social();
  if (!currentProfile() || !posts.some(post => post.id === id && !post.deleted)) return false;
  updateSocial({ posts: posts.map(post => post.id === id ? { ...post, text: "", deleted: true } : post) });
  return true;
}

const demo = new URLSearchParams(location.search).get("demo");
let simulated = false;
type Result = { item: CommentItem } | { error: "failed" | "rules" | "frequent" | "deleted" };
export function postComment(entry: Entry, text: string, reply?: CommentItem): Result {
  const author = currentProfile();
  if (!author || !social().guidelines || !text.trim()) return { error: "failed" };
  if (reply && !listed(entry).items.some(item => item.id === reply.id && !item.deleted && !item.review)) {
    return { error: "deleted" };
  }
  // Exercise each simulated response on the first submission only. A retry
  // follows the ordinary publish path and keeps the draft and reply target.
  const scenario = simulated ? null : demo;
  simulated = true;
  if (scenario === "comment-fail") return { error: "failed" };
  if (scenario === "comment-rules") return { error: "rules" };
  if (scenario === "comment-frequent") return { error: "frequent" };
  if (scenario === "comment-deleted") return { error: "deleted" };

  const createdAt = Date.now();
  const post: Post = {
    id: author.id + "-" + createdAt, thread: threadKey(entry),
    showId: entry.show.id, episode: entry.episode, createdAt, text: text.trim(),
    review: scenario === "comment-review" || undefined,
    parentId: reply?.parentId ?? reply?.id,
    replyId: reply?.id, replyTo: reply?.author.name,
    quote: reply && Array.from(reply.text).slice(0, appConfig.social.quoteLimit).join(""),
  };
  updateSocial({ posts: [post, ...(social().posts ?? [])] });
  return { item: { ...post, author, mine: true, score: 0 } };
}
