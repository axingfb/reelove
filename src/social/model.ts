import { appConfig } from "../app.config";

// Social records travel with the same library as history and saves. Optional
// fields let libraries created before interactions were added load unchanged.
type Vote = { showId: string; at: number };
export type BoostVote = Vote & { count?: number; byHour?: Record<number, number> };
export type Like = Vote & { episode: number };
export type Post = {
  id: string;
  showId: string;
  episode: number;
  thread: string;
  text: string;
  createdAt: number;
  parentId?: string;
  replyId?: string;
  replyTo?: string;
  quote?: string;
  review?: boolean;
  deleted?: boolean;
};
export type Social = {
  following?: string[];
  likes?: Like[];
  boosts?: BoostVote[];
  requests?: (Vote & { season?: number; round: number })[];
  shares?: Record<string, number>;
  posts?: Post[];
  blocked?: string[];
  guidelines?: boolean;
};

const now = Date.now();
const minute = 60_000;
export function guestSocial(demo: string | null): Social | undefined {
  if (demo === "following" || demo === "following-empty") {
    return { following: [...appConfig.social.followingPreviews[demo]] };
  }
  if (demo === "social" || demo === "requested" || demo === "new-round") {
    return {
      following: demo === "social" ? [...appConfig.social.demoFollowing] : [],
      likes: [8, 5].map(episode => ({ showId: "vow", episode, at: now - (10 - episode) * minute })),
      boosts: [{ showId: "vow", at: now - 3 * minute }],
      requests: [{ showId: "vow", round: 12, at: now - 4 * minute }],
    };
  }
}

export const vipSocial: Social = {
  likes: [{ showId: "manila", episode: 1, at: now - 18 * minute }],
  boosts: [{ showId: "moon", at: now - 14 * minute }],
  posts: [
    { id: "ax-pending", thread: "vow:8", showId: "vow", episode: 8, createdAt: now - 4 * minute,
      text: "I think Mara recognized the paper before she even opened the envelope.", review: true },
    { id: "ax-reply", thread: "vow:8", showId: "vow", episode: 8, createdAt: now - 17 * minute,
      text: "Same! She folds all her drafts that way, even the ones she throws away.",
      parentId: "v8-letter", replyId: "v8-letter", replyTo: "bea_reads", quote: "That fold in the letter gave him away." },
    { id: "ax-post", thread: "vow:8", showId: "vow", episode: 8, createdAt: now - 61 * minute,
      text: "The way she stopped writing halfway through his name. Ang sakit." },
    { id: "ax-missing", thread: "mistake:7", showId: "mistake", episode: 7, createdAt: now - 145 * minute,
      text: "Their grandparents knew all along, didn’t they?" },
    { id: "ax-deleted", thread: "vow:8", showId: "vow", episode: 8, createdAt: now - 185 * minute,
      text: "I heard it too. The wedding march went quiet.", parentId: "v8-deleted",
      replyId: "v8-deleted", replyTo: "javi", quote: "Did anyone else hear the music stop?" },
  ],
};
