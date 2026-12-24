import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type WheelEvent } from "react";
import { FastForwardIcon, PlayIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { Gifts, Thanks } from "./commerce/Gifts";
import { partnerFor, scenario, type GiftId } from "./commerce/config";
import { useCommerce } from "./commerce/routes";
import { timestamp } from "./data";
import { countdownSeconds, feed, firstEntry, type Entry, type Show } from "./player/config";
import { feedEntry, progressFor, resumeEntry } from "./player/progress";
import { Controls, Ending, SpeedMenu } from "./player/Controls";
import { EpisodeSheet } from "./player/EpisodeSheet";
import { GestureView } from "./player/Gestures";
import { useLayers, type Layer } from "./player/useLayers";
import { usePlayback } from "./player/usePlayback";
import { Comments } from "./social/Comments";
import { ShareSheet } from "./social/Share";
import { recordShare } from "./social/reactions";
import { useCovered } from "./hub/Hub";
import { mobileNetwork, usePreferences } from "./hub/preferences";
import { MobileWarning } from "./player/MobileWarning";

type PlayerProps = {
  active: boolean;
  start?: Entry;
  onExit?: () => void;
  focusComment?: string;
  resumeFrom?: Entry;
};

// Explore and My List open this player directly at an episode. Only For You can
// transition back to the recommendation feed when the player layer closes.
export function Player(props: PlayerProps) {
  const [approved, setApproved] = useState(false);
  const { warnOnMobile } = usePreferences();
  if (mobileNetwork && warnOnMobile && !approved) {
    return props.active ? <MobileWarning start={props.start} onExit={props.onExit} accept={() => setApproved(true)} /> : null;
  }
  return <VideoPlayer {...props} />;
}

function VideoPlayer({ active, start, onExit, focusComment, resumeFrom }: PlayerProps) {
  const [entry, setEntry] = useState(() => start ?? firstEntry());
  const [feedShow, setFeedShow] = useState(() => feed.find(item => item.id === entry.show.id) ?? feed[0]);
  const [clear, setClear] = useState(false);
  const [notice, setNotice] = useState("");
  const resumeOnClose = useRef(false);
  const lastWheel = useRef(0);
  const { show, episode } = entry;
  const wide = show.format === "landscape";
  const layers = useLayers(dismiss, !!start);
  const { dedicated, expanded, top, back, open } = layers;
  const { checkout, details } = useCommerce();
  const [thanks, setThanks] = useState<GiftId>();
  const receipt = useRef<string>(undefined);
  const comments = top === "comments";
  const modal = top === "gift" || top === "episodes" || top === "speed" || top === "share" || comments;
  const [targetComment, setTargetComment] = useState(focusComment);
  const hasNext = episode < show.episodes && !show.unavailable?.includes(episode + 1);
  const playback = usePlayback(entry, active, finish, () => { resumeOnClose.current = false; });
  const { video, phase, manual, time, duration, target, holding, pause, play, cancelIfEnding } = playback;
  const covered = useCovered();
  const resumeAfterPage = useRef(false);
  // Keep the same decoder and comments mounted when opening a support form
  // or reading the guidelines. Only resume a video that had been playing.
  useLayoutEffect(() => {
    if (covered && active) {
      resumeAfterPage.current = !video.current?.paused || (phase === "loading" && !entry.paused);
      pause();
    } else if (resumeAfterPage.current) {
      resumeAfterPage.current = false;
      if (active) play();
    }
  }, [covered, active]);
  // Refresh a stale, paused episode when returning from a different player.
  // A highlight keeps its own clock unless the drama's history was deleted.
  const refreshFeed = useEffectEvent(() => {
    if (start || dedicated) return;
    const latest = feedEntry(feedShow);
    if (playback.needsRefresh(latest)) setEntry({ ...latest, paused: true });
  });
  useLayoutEffect(() => {
    if (active) refreshFeed();
  }, [active]);

  const playing = phase === "playing" || phase === "waiting";
  const remaining = Math.ceil(duration - time);
  const countdown = !dedicated && hasNext && !manual && playing && remaining > 0
    && remaining <= countdownSeconds && target === undefined;
  const ended = phase === "ended" && target === undefined;

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 2000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (phase === "ended" || phase === "error" || phase === "blocked" || !active) setClear(false);
    if (!active) setNotice("");
  }, [phase, active]);

  function dismiss(layer: Layer) {
    if (layer === "player") {
      pause();
      playback.cancel();
      setClear(false);
      setNotice("");
      if (onExit) onExit();
      else if (show !== feedShow) setEntry({ ...feedEntry(feedShow), paused: true });
    } else if (layer === "comments") {
      cancelIfEnding();
      setTargetComment(undefined);
    } else if (layer === "gift" || layer === "episodes" || layer === "speed" || layer === "share") {
      if (resumeOnClose.current) play();
      if (receipt.current) {
        details(receipt.current);
        receipt.current = undefined;
      }
      resumeOnClose.current = false;
    }
  }

  function panel(layer: "episodes" | "speed" | "share" | "gift") {
    cancelIfEnding();
    resumeOnClose.current = !video.current!.paused || phase === "loading";
    pause();
    open(layer);
  }

  function discuss() {
    // While open, the modal guards finish(). Cancel an active countdown
    // without disabling normal autoplay after an early read and close.
    cancelIfEnding();
    setNotice("");
    open("comments");
  }

  useLayoutEffect(() => {
    if (focusComment) discuss();
    else if (start?.panel) open(start.panel);
  }, [focusComment]);

  function send(gift: GiftId) {
    checkout({ kind: "tip", showId: show.id, gift }, (order, view) => {
      if (view) receipt.current = order.id;
      else if (order.status === "Successful") setThanks(gift);
      back();
    });
  }

  function episodes() {
    if (dedicated) return panel("episodes");
    playback.enterPlayer();
    open("player");
  }

  function change(next: Entry) {
    setNotice("");
    setEntry(next);
    if (expanded && next.show.format === "portrait") back();
  }

  function choose(number: number) {
    if (number < 1 || number > show.episodes) {
      setNotice(number < 1 ? "First episode" : show.ongoing ? "Latest episode" : "Last episode");
      return false;
    }
    if (show.unavailable?.includes(number)) {
      setNotice(`Episode ${number} is unavailable.`);
      return false;
    }
    if (!dedicated) open("player");
    resumeOnClose.current = false;
    change({ show, episode: number, seconds: 0 });
    return true;
  }

  function finish() {
    if (hasNext && !modal) choose(episode + 1);
  }

  function step(direction: number) {
    if (modal || target !== undefined) return;
    cancelIfEnding();
    if (dedicated) {
      if (!choose(episode + direction)) return;
    } else {
      const next = feed[(feed.indexOf(feedShow) + direction + feed.length) % feed.length];
      setFeedShow(next);
      change(feedEntry(next));
    }
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.current!.animate([{ translate: `0 ${direction * 16}%`, opacity: .45 }, { translate: "0 0", opacity: 1 }], 210);
    }
  }

  function watchRelated(next: Show) {
    if (!dedicated) open("player");
    const entry = resumeEntry(next);
    // Related recommendations have no detail sheet. Replay the previous
    // episode at a gap, never jump past the unavailable one.
    if (next.unavailable?.includes(entry.episode)) {
      const last = progressFor(next)?.episode;
      if (!last || next.unavailable.includes(last)) {
        setNotice(`Episode ${entry.episode} is unavailable.`);
        return;
      }
      change({ show: next, episode: last, seconds: 0 });
    } else change(entry);
  }

  function wheel(event: WheelEvent) {
    if (!active || modal || Math.abs(event.deltaY) < 3 || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const now = performance.now();
    if (!lastWheel.current || now - lastWheel.current > 300) step(Math.sign(event.deltaY));
    lastWheel.current = now;
  }

  function toggle() {
    if (clear) setClear(false);
    else if (playing) pause();
    else if (phase === "paused" || phase === "blocked") play();
  }

  const classes = ["player", wide && "wide", dedicated && "dedicated", expanded && "expanded", comments && "discussing",
    clear && "clear", ended && "finished", target !== undefined && "seeking"].filter(Boolean).join(" ");

  return (
    <div className="player-host" ref={layers.host}>
      <article className={classes} aria-label={dedicated ? "Episode player" : show.title} onWheel={wheel}
        onPointerDownCapture={() => { if (countdown) playback.cancel(); }}
        onKeyDown={event => {
          if (modal) return;
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            step(event.key === "ArrowUp" ? -1 : 1);
          }
        }}>
        <video ref={video} className="frame" playsInline preload="auto" muted={playback.muted}
          aria-label={`${show.title} · Ep ${episode}`} disablePictureInPicture />
        {!comments && <GestureView key={`${show.id}-${episode}-${dedicated}-${expanded}`} playback={playback}
          disabled={!active || modal} clear={clear} label={clear ? "Show controls" : playing ? "Pause" : "Play"}
          onStep={step} onTap={toggle}>
          {!clear && <>
            <Controls entry={entry} layers={layers} playback={playback} notify={setNotice} onClear={() => setClear(true)}
              onComments={discuss} onShare={() => panel("share")}
              onEpisodes={episodes} onSpeed={() => panel("speed")} />
            {resumeFrom && entry === start && !expanded && !ended &&
              <button className="recipient-resume" onClick={() => change(resumeFrom)}>
                Resume Ep {resumeFrom.episode} · {timestamp(resumeFrom.seconds)}
              </button>}
            {target === undefined && <>
              {phase === "paused" && !modal && <PlayIcon className="paused-symbol" weight="fill" size={54} />}
              {(phase === "loading" || phase === "waiting") &&
                <div className="busy" role="status" aria-label="Loading video"><SpinnerGapIcon size={32} /></div>}
              {phase === "blocked" && <button className="tap-to-play" onClick={play}>Tap to play</button>}
              {phase === "error" &&
                <div className="playback-error">
                  <p role="alert">Couldn’t load this episode.</p>
                  <button onClick={() => change({ show, episode, seconds: time })}>Retry</button>
                </div>}
              {ended &&
                <Ending entry={entry} tip={partnerFor(show.id) ? () => panel("gift") : undefined} replay={() => change({ show, episode, seconds: 0 })}
                  next={() => choose(episode + 1)} watch={watchRelated} share={() => panel("share")} />}
              {countdown &&
                <div className="tail-action countdown">
                  <span>Next episode in {remaining}s</span>
                  <button onClick={playback.cancel}>Cancel</button>
                </div>}
              {playback.seekedToEnd && hasNext && !ended &&
                <button className="tail-action manual-next" onClick={() => choose(episode + 1)}>Next episode</button>}
            </>}
          </>}
          {target !== undefined &&
            <output className="seek-feedback">{timestamp(target)} <span>/ {timestamp(duration)}</span></output>}
          {holding && <div className="hold-feedback"><FastForwardIcon size={16} weight="fill" />2x</div>}
          {notice && <div className="player-notice" role="status">{notice}</div>}
        </GestureView>}
        {comments && <>
          <button className="mini-video" aria-label={playing ? "Pause" : "Play"} onClick={toggle} disabled={ended}>
            {(phase === "paused" || phase === "blocked") && <PlayIcon weight="fill" size={31} />}
          </button>
          <Comments entry={entry} focusId={targetComment} close={back} />
        </>}
        {top === "share" &&
          <ShareSheet entry={entry} previewTime={entry.previewUntil !== undefined && (!dedicated || !!start?.previewUntil) ? time : undefined}
            finished={ended && !show.ongoing && episode === show.episodes} close={back}
            onShared={() => recordShare(entry)} />}
        {top === "speed" &&
          <SpeedMenu rate={playback.rate} select={rate => { playback.setSpeed(rate); back(); }} dismiss={back} />}
        {top === "gift" && <Gifts drama={show} initial={start?.panel === "gift" ? scenario.gift : "coffee"}
          close={back} send={send} />}
        {thanks && <Thanks gift={thanks} done={() => setThanks(undefined)} />}
        {top === "episodes" &&
          <EpisodeSheet drama={show} onTip={partnerFor(show.id) ? () => open("gift") : undefined} episode={episode} watched={Array.from(progressFor(show)?.watched ?? [])} seconds={time}
            onClose={back} onSelect={number => { if (number !== episode) choose(number); back(); }}
            onRestart={() => { choose(1); back(); }}
            onResume={() => {
              if (ended) choose(episode);
              else resumeOnClose.current = true;
              back();
            }} />}
      </article>
    </div>
  );
}
