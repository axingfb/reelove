import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Entry, Show } from "./config";
import { feedAd, type Placement } from "./advertising";
import { nextRecommendation } from "./recommendations";
import "./motion.css";

type Direction = "open" | "return" | "up" | "down";
type Neighbor = { direction: number; entry: Entry; ad?: Placement };
type Host = RefObject<HTMLDivElement | null>;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = "cubic-bezier(.22,.68,.25,1)";
const position = (entry: Entry) => [entry.show.id, entry.episode, entry.seconds].join(":");

function frameOf(video: HTMLVideoElement) {
  if (!video.videoWidth || video.readyState < 2) return;
  const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
  const frame = document.createElement("canvas");
  frame.width = Math.round(video.videoWidth * scale);
  frame.height = Math.round(video.videoHeight * scale);
  frame.getContext("2d")?.drawImage(video, 0, 0, frame.width, frame.height);
  frame.className = "frame";
  return frame;
}

// Seek only. These detached, muted thumbnails never play, write progress,
// consume a recommendation, or count as an ad impression.
function prepare(entry: Entry, ready: (image: string) => void) {
  const node = document.createElement("video");
  node.muted = true;
  node.playsInline = true;
  node.preload = "auto";
  node.src = entry.show.sources?.[entry.episode] ?? entry.show.video;
  const release = () => {
    node.onloadedmetadata = node.onseeked = node.onerror = null;
    if (node.hasAttribute("src")) {
      node.removeAttribute("src");
      node.load();
    }
  };
  node.onloadedmetadata = () => {
    node.currentTime = entry.seconds < node.duration ? entry.seconds : 0;
  };
  node.onseeked = () => {
    const frame = frameOf(node);
    if (frame) ready(frame.toDataURL("image/jpeg", .86));
    release();
  };
  node.onerror = release;
  return release;
}

// The outgoing controls and one video frame move together. Never clone an
// active media element or give a temporary page a second set of handlers.
function freeze(page: HTMLElement, video: HTMLVideoElement) {
  const copy = page.cloneNode(false) as HTMLElement;
  copy.removeAttribute("aria-label");
  copy.style.cssText = "height:" + page.offsetHeight + "px";
  const commercial = page.querySelector(".commercial");
  if (commercial) {
    const ad = commercial.cloneNode(true) as HTMLElement;
    ad.querySelector("audio")?.remove();
    copy.append(ad);
  } else {
    const frame = frameOf(video);
    if (frame) copy.append(frame);
    const controls = page.querySelector(".player-view");
    if (controls) copy.append(controls.cloneNode(true));
  }
  return copy;
}

type Slide = { direction: Direction; offset: number; snapshot: HTMLElement; animations: Animation[] };
export function useFeedMotion(host: Host, video: RefObject<HTMLVideoElement | null>,
  entry: Entry, feedShow: Show, enabled: boolean) {
  const [neighbor, setNeighbor] = useState<Neighbor>();
  const [frames, setFrames] = useState<Record<string, string>>({});
  const outgoing = useRef<HTMLDivElement>(null);
  const active = useRef<Slide>(undefined);
  const distance = useRef(0);
  const bounce = useRef<Animation[]>([]);
  const live = () => host.current?.querySelector<HTMLElement>(":scope > article");
  const image = (item: Entry) => frames[position(item)] ?? "./art/posters/" + item.show.id + ".jpg";

  useEffect(() => {
    if (!enabled || reduced()) return;
    const adjacent = [-1, 1].map(dir => nextRecommendation(feedShow, dir, true));
    const keys = new Set([...adjacent, entry].map(position));
    setFrames(old => Object.fromEntries(Object.entries(old).filter(([key]) => keys.has(key))));
    const dispose = adjacent.map(item => {
      const key = position(item);
      if (frames[key]) return;
      return prepare(item, url => setFrames(old => ({ ...old, [key]: url })));
    });
    return () => dispose.forEach(stop => stop?.());
  }, [entry, feedShow, enabled]);

  function reset() {
    active.current?.animations.forEach(animation => animation.cancel());
    active.current = undefined;
    outgoing.current?.replaceChildren();
    if (host.current) delete host.current.dataset.slide;
  }
  function clearDrag() {
    bounce.current.forEach(animation => animation.cancel());
    bounce.current = [];
    distance.current = 0;
    host.current?.style.removeProperty("--drag");
    setNeighbor(undefined);
  }
  useLayoutEffect(() => {
    if (!enabled) clearDrag();
  }, [enabled]);
  useLayoutEffect(() => () => reset(), []);

  function drag(pixels: number) {
    const box = host.current;
    if (!enabled || !box || active.current || bounce.current.length || reduced()) return;
    if (pixels === 0) {
      const page = live(), adjacent = box.querySelector<HTMLElement>(".adjacent");
      if (!distance.current || !adjacent || !page) return clearDrag();
      const direction = -Math.sign(distance.current);
      const snap = (el: HTMLElement, to: number) => el.animate(
        [{ translate: "0 " + (to + distance.current) + "%" }, { translate: "0 " + to + "%" }],
        { duration: 175, easing: ease, fill: "forwards" });
      bounce.current = [snap(page, 0), snap(adjacent, direction * 100)];
      bounce.current[0].onfinish = clearDrag;
      return;
    }
    const direction = -Math.sign(pixels);
    distance.current = Math.max(-100, Math.min(100, 100 * pixels / box.getBoundingClientRect().height));
    box.style.setProperty("--drag", distance.current + "%");
    if (direction !== neighbor?.direction) {
      setNeighbor({ direction, entry: nextRecommendation(feedShow, direction, true), ad: feedAd(direction) });
    }
  }

  function begin(direction: Direction) {
    const box = host.current, page = live();
    if (!box || !page || !video.current || !outgoing.current || reduced()) return;
    if (page.classList.contains("expanded") && (direction === "up" || direction === "down")) return;
    reset();
    const offset = distance.current;
    const snapshot = freeze(page, video.current);
    clearDrag();
    active.current = { direction, offset, snapshot, animations: [] };
  }

  useLayoutEffect(() => {
    const slide = active.current;
    const page = live(), old = outgoing.current;
    if (!slide || slide.animations.length || !page || !old) return;
    const { direction, offset, snapshot } = slide;
    old.replaceChildren(snapshot);
    host.current!.dataset.slide = direction;
    const horizontal = direction === "open" || direction === "return";
    const delta = direction === "down" || direction === "return" ? -100 : 100;
    const translate = (p: number) => horizontal ? p + "% 0" : "0 " + p + "%";
    const move = (node: HTMLElement, from: number, to: number) => node.animate(
      [{ translate: translate(from) }, { translate: translate(to) }],
      { duration: horizontal ? 300 : Math.max(145, 275 - Math.abs(offset) * 1.5), easing: ease, fill: "both" });
    // Both pages travel the same remaining distance after a partial drag.
    slide.animations.push(move(page, delta + offset, 0), move(old, offset, -delta));
    const nav = host.current?.closest("#root")?.querySelector<HTMLElement>(".bottom-nav");
    if (horizontal && nav) {
      slide.animations.push(direction === "open" ? move(nav, 0, -100) : move(nav, -100, 0));
    }
    slide.animations[0].onfinish = () => { if (active.current === slide) reset(); };
  });

  return { drag, begin, neighbor, outgoing, image,
    busy: () => !!active.current || !!bounce.current.length,
    dragging: () => !!distance.current };
}
