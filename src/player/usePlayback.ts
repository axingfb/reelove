import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { countdownSeconds, holdSpeed, type Entry } from "./config";
import { progressVersion, remember } from "./progress";
import { sessionVersion, subscribe } from "../auth/device";
import { useCovered } from "../hub/Hub";

// A detail page can launch a second decoder for the same drama. Only the
// visible title owns this session value. Never write it to account settings.
let speedSession = { id: "", rate: 1 };

type Phase = "loading" | "playing" | "waiting" | "paused" | "ended" | "error" | "blocked";

export function hidden() {
  return document.hidden || (document.body.dataset.review === "document" && matchMedia("(width < 860px)").matches);
}

export function usePlayback(entry: Entry, active: boolean, onEnded: (autoplay: boolean) => void,
  onSuspend: () => void, onFeedSeek?: (seconds: number) => void) {
  const inFeed = !!onFeedSeek;
  const video = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [muted, setMuted] = useState(true);
  const [rate, setRate] = useState(1);
  const selected = useRef(1);
  const covered = useCovered();
  const [holding, setHolding] = useState(false);
  const [time, setTime] = useState(entry.seconds);
  const [duration, setDuration] = useState(entry.show.duration ?? 0);
  const [manual, setManual] = useState(false);
  const [seekedToEnd, setSeekedToEnd] = useState(false);
  const [target, setTarget] = useState<number>();
  const { show, episode } = entry;
  const preview = useRef(false);
  const started = useRef(false);
  const version = useRef(0);
  const session = useSyncExternalStore(subscribe, sessionVersion);
  useLayoutEffect(() => {
    // Only a preserved, visible decoder can continue recording after a
    // comment login. Hidden players must still discard the old position.
    if (active) version.current = progressVersion(show.id);
  }, [session]);

  // End events can arrive before React commits a cancellation or a drag.
  const auto = useRef(true);
  const dragging = useRef(false);
  const jumpedToEnd = useRef(false);
  const overlayPause = useRef(false);
  const playRequest = useRef(0);
  const pending = useRef(false);
  // A deferred tap can outlive the render that scheduled it. Check the actual
  // mounted screen too, so it cannot restart audio behind a different tab.
  const live = () => active && !hidden() && !!video.current && !video.current.closest("[hidden]");

  function allowAdvance(value: boolean) {
    auto.current = value;
    setManual(!value);
  }

  function pause() {
    pending.current = false;
    playRequest.current++;
    video.current?.pause();
  }

  function play() {
    const node = video.current!;
    if (!live() || !node.src || node.error) return;
    if (!started.current && entry.paused && (inFeed || node.duration - node.currentTime > countdownSeconds)) allowAdvance(true);
    pending.current = true;
    if (!node.readyState) return;
    const request = ++playRequest.current;
    node.play().catch(error => {
      if (request !== playRequest.current || error.name === "AbortError") return;
      pending.current = false;
      setPhase(error.name === "NotAllowedError" ? "blocked" : "error");
    });
  }

  function cancelIfEnding() {
    const node = video.current!;
    if (node.duration - node.currentTime <= countdownSeconds) allowAdvance(false);
  }

  function setSpeed(value: number) {
    speedSession = { id: show.id, rate: value };
    selected.current = value;
    setRate(value);
    video.current!.playbackRate = value;
  }

  useLayoutEffect(() => {
    if (active && !covered) setSpeed(speedSession.id === show.id ? speedSession.rate : 1);
  }, [show.id, active, covered]);

  function hold(value: boolean) {
    const node = video.current;
    if (value && (!node || node.paused || node.ended || !live())) return false;
    if (node) node.playbackRate = value ? holdSpeed : selected.current;
    setHolding(value);
    return true;
  }

  function seekStart(seconds: number) {
    dragging.current = true;
    cancelIfEnding();
    pause();
    setTarget(seconds);
  }

  function seekEnd(seconds?: number) {
    const node = video.current!;
    setTarget(undefined);
    dragging.current = false;
    if (seconds === undefined || !live()) return;
    // For You re-evaluates the inline action at the drop position. The
    // episode player still treats a jump into its last seconds as manual.
    const inLastSeconds = seconds >= duration || (!inFeed && duration - seconds <= countdownSeconds);
    onFeedSeek?.(seconds);
    allowAdvance(!inLastSeconds);
    jumpedToEnd.current = inLastSeconds;
    setSeekedToEnd(inLastSeconds);
    node.currentTime = seconds;
    setTime(seconds);
    if (seconds >= duration) {
      if (started.current && !preview.current) remember(entry, seconds, duration, false, version.current);
      setPhase("ended");
    } else {
      setPhase("waiting");
      play();
    }
  }

  const suspend = useEffectEvent(() => {
    onSuspend();
    cancelIfEnding();
    if (holding) hold(false);
    dragging.current = false;
    setTarget(undefined);
    pause();
  });

  useLayoutEffect(() => {
    if (!active) suspend();
  }, [active]);

  useEffect(() => {
    const check = () => { if (hidden()) suspend(); };
    const pageHide = () => suspend();
    const review = new MutationObserver(check);
    review.observe(document.body, { attributes: true, attributeFilter: ["data-review"] });
    window.addEventListener("resize", check);
    window.addEventListener("pagehide", pageHide);
    document.addEventListener("visibilitychange", check);
    return () => {
      review.disconnect();
      window.removeEventListener("resize", check);
      window.removeEventListener("pagehide", pageHide);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  const advance = useEffectEvent(() => {
    if (live() && !dragging.current && !jumpedToEnd.current) onEnded(auto.current);
  });
  const paused = useEffectEvent(() => {
    if (!inFeed && !overlayPause.current) cancelIfEnding();
  });

  // Switching layouts does not change entry. The same decoder and clock keep
  // running across the end of a highlight, Episodes, clear mode and fullscreen.
  useLayoutEffect(() => {
    const node = video.current!;
    const { seconds, state } = entry;
    version.current = progressVersion(show.id);
    started.current = false;
    preview.current = entry.previewUntil !== undefined;
    dragging.current = false;
    jumpedToEnd.current = false;
    overlayPause.current = false;
    setSeekedToEnd(false);
    allowAdvance(!entry.paused);
    setTarget(undefined);
    setTime(seconds);
    setDuration(show.duration ?? 0);
    setPhase(state === "error" ? "error" : "loading");
    setHolding(false);
    pending.current = live() && !entry.paused && !state;
    if (state === "error") {
      node.removeAttribute("src");
      node.load();
      return;
    }

    let ready = false;
    let played = false;
    let counted = false;
    function save() {
      if (!ready || dragging.current || !Number.isFinite(node.duration)) return;
      setTime(node.currentTime);
      // Metadata, blocked autoplay and preloading an inactive tab are not views.
      if (!played) return;
      if (node.currentTime >= (entry.previewUntil ?? 0)) preview.current = false;
      // Count one actual episode playback per load, excluding clips, seeks and resumes.
      const newView = !counted && !preview.current && !node.paused && !node.seeking;
      remember(entry, node.currentTime, node.duration, preview.current, version.current, newView);
      if (newView) counted = true;
    }
    function metadata() {
      setDuration(node.duration);
      node.playbackRate = selected.current;
      // Decide whether to replay a finished episode using this file's own clock.
      node.currentTime = !entry.paused && seconds >= node.duration ? 0 : Math.min(seconds, node.duration);
      ready = true;
      save();
      if (pending.current) play();
      else if (node.currentTime >= node.duration) setPhase("ended");
      else setPhase(state === "blocked" ? "blocked" : "paused");
    }
    function ended() {
      if (!node.ended || !ready || dragging.current || !played) return;
      save();
      played = false;
      hold(false);
      setPhase("ended");
      advance();
    }
    const events: Partial<Record<keyof HTMLMediaElementEventMap, () => void>> = {
      loadedmetadata: metadata,
      timeupdate: save,
      ended,
      playing: () => {
        if (node.paused || !live()) return pause();
        played = true;
        started.current = true;
        save();
        setPhase("playing");
      },
      waiting: () => { if (!node.paused && ready) setPhase("waiting"); },
      pause: () => {
        if (ready && node.paused && !node.ended && !node.error) {
          paused();
          save();
          played = false;
          setPhase("paused");
        }
      },
      error: () => { if (node.error) setPhase("error"); },
    };
    for (const [name, fn] of Object.entries(events)) node.addEventListener(name, fn);
    const load = () => {
      node.muted = muted;
      node.src = show.sources?.[episode] ?? show.video;
      node.load();
    };
    let delay: number | undefined;
    if (state === "loading") {
      pending.current = live();
      node.removeAttribute("src");
      node.load();
      delay = window.setTimeout(load, 2500);
    } else load();
    return () => {
      window.clearTimeout(delay);
      save();
      for (const [name, fn] of Object.entries(events)) node.removeEventListener(name, fn);
      pause();
    };
  }, [entry]);

  return {
    video, phase, time, duration, manual, seekedToEnd, target, muted, rate, holding, hold, setSpeed,
    play, pause, cancelIfEnding, seekStart, seekMove: setTarget, seekEnd,
    pauseForOverlay() {
      overlayPause.current = true;
      pause();
    },
    closeSpeedMenu() { overlayPause.current = false; },
    resumeAfterCheckout() {
      overlayPause.current = false;
      allowAdvance(true);
      play();
    },
    needsRefresh(latest: Entry) {
      if (version.current !== progressVersion(show.id)) return true;
      if (preview.current && latest.previewUntil === undefined) return true;
      return (started.current || entry.paused) && !preview.current && latest.previewUntil === undefined
        && (latest.episode !== episode || Math.abs(latest.seconds - time) > .05);
    },
    toggleMute() {
      video.current!.muted = !muted;
      setMuted(!muted);
    },
    cancel: () => allowAdvance(false),
    enterPlayer() {
      // The feed gesture surface is replaced, so it won't receive pointerup.
      hold(false);
      preview.current = false;
      // Returning to the feed cancels that visit's auto-transition. A fresh
      // visit to the episode player can continue the series normally.
      if (duration - time > countdownSeconds) allowAdvance(true);
    },
  };
}
