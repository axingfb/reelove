import { appConfig } from "../app.config";
import { catalog, type Drama } from "../data";

type Position = { episode: number; seconds: number };
type DemoState = "error" | "blocked" | "loading";
type Media = {
  video: string;
  format: "portrait" | "landscape";
  duration?: number;
  sources?: Record<number, string>;
  // Baseline counts before local likes, posts, saves and shares.
  counts: [number, number, number, number];
};

export type Show = Drama & Media;
export type Recommendation = Show & { highlight: { episode: number; start: number; end: number } };

const series01 = Object.fromEntries(Array.from({ length: catalog.manila.episodes }, (_, index) => {
  const episode = index + 1;
  return [episode, `./video/landscape/series-01/${String(episode).padStart(2, "0")}.mp4`] as const;
}));

// Only these six dramas have a For You clip. Episode counts and availability
// come from the same catalog as Explore, including the ten individual files.
function recommend(id: keyof typeof appConfig.recommendations.clips, media: Media): Recommendation {
  return { ...catalog[id], ...media, highlight: appConfig.recommendations.clips[id] };
}

export const feed = [
  recommend("vow", {
    video: "./video/vow.mp4", format: "portrait", duration: 80,
    counts: [48600, 1204, 8361, 2596],
  }),
  recommend("manila", {
    video: series01[1], sources: series01, format: "landscape",
    counts: [26300, 832, 5470, 1185],
  }),
  recommend("summer", {
    video: "./video/summer.mp4", format: "portrait", duration: 80,
    counts: [39100, 962, 6308, 1729],
  }),
  recommend("heiress", {
    video: "./video/heiress.mp4", format: "portrait", duration: 80,
    counts: [72500, 2018, 18600, 3972],
  }),
  recommend("moon", {
    video: "./video/moon.mp4", format: "landscape", duration: 80,
    counts: [56200, 1392, 9528, 2708],
  }),
  recommend("mistake", {
    video: "./video/mistake.mp4", format: "portrait", duration: 80,
    counts: [31700, 865, 4262, 1320],
  }),
];

// Remaining catalog titles reuse local demo footage, never a recommendation offset.
const sampleByGenre: Record<string, string> = {
  "Rom-com": "mistake", Romance: "vow", Family: "summer", Historical: "vow",
  Fantasy: "moon", Thriller: "manila", Crime: "manila", Action: "heiress", Revenge: "heiress",
};

export function showFor(drama: Drama): Show {
  const original = feed.find(item => item.id === drama.id);
  if (original) return original;
  const sample = sampleByGenre[drama.genre] ?? "summer";
  return {
    ...drama, video: `./video/${sample}.mp4`, duration: 80,
    format: sample === "moon" || sample === "manila" ? "landscape" : "portrait",
    counts: [12500, 352, 1847, 694],
  };
}

export const { speeds, countdownSeconds, holdSpeed } = appConfig.player;

type Preview = { id: string; state?: DemoState } & Partial<Position>;
// 预览地址加 ?demo=next 等参数即可直达各场景。评审模式在 ?readmode=2 之后加 &demo=next。
const previews: Record<string, Preview> = {
  clip: { id: "vow", seconds: Math.max(appConfig.recommendations.clips.vow.start,
    appConfig.recommendations.clips.vow.end - countdownSeconds - 1) },
  next: { id: "vow", seconds: 75 },
  wide: { id: "manila" },
  ongoing: { id: "vow", episode: 12, seconds: 76 },
  end: { id: "heiress", episode: 67, seconds: 76 },
  unavailable: { id: "mistake", seconds: 76 },
  "no-comments": { id: "vow", episode: 9, seconds: 0 },
  requested: { id: "vow", episode: 12, seconds: 76 },
  "new-round": { id: "vow", episode: 13, seconds: 76 },
  error: { id: "vow", state: "error" },
  blocked: { id: "vow", state: "blocked" },
  loading: { id: "manila", state: "loading" },
};

export type Entry = Position & { adPreview?: boolean; panel?: "gift" | "episodes"; show: Show; state?: DemoState; paused?: boolean; previewUntil?: number; discussion?: "drama" };

export function clipEntry(show: Recommendation): Entry {
  const { episode, start, end } = show.highlight;
  return { show, episode, seconds: start, previewUntil: end };
}

export function firstEntry(): Entry {
  const scene = new URLSearchParams(location.search).get("demo") ?? "";
  const demo = previews[scene];
  const show = feed.find(item => item.id === demo?.id) ?? feed[0];
  const entry = clipEntry(show);
  return {
    ...entry, state: demo?.state, discussion: scene === "montage" ? "drama" : undefined,
    episode: demo?.episode ?? entry.episode,
    seconds: demo?.seconds ?? entry.seconds,
    previewUntil: demo?.episode ? undefined : entry.previewUntil,
  };
}
