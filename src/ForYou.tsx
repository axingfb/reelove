import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type WheelEvent } from "react";
import { PlayIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { Gifts, Thanks } from "./commerce/Gifts";
import { scenario, type GiftId } from "./commerce/config";
import { useCommerce } from "./commerce/routes";
import { useToast } from "./Toast";
import { timestamp } from "./data";
import { useAccount } from "./auth/Account";
import { useMembership } from "./commerce/model";
import { Commercial } from "./player/Commercial";
import { consumeAd, episodeAd, episodeDue, feedAd, initialAd, recordEpisode, recordImpression, type Placement } from "./player/advertising";
import { firstRecommendation, ignoreDrama, nextRecommendation, recordCompletion } from "./player/recommendations";
import { countdownSeconds, feed, type Entry, type Show } from "./player/config";
import { feedEntry, progressFor, resumeEntry } from "./player/progress";
import { Controls, Ending, SpeedMenu } from "./player/Controls";
import { EpisodeSheet } from "./player/EpisodeSheet";
import { GestureView } from "./player/Gestures";
import { useLayers, type Layer } from "./player/useLayers";
import { usePlayback } from "./player/usePlayback";
import { useFeedMotion } from "./player/useFeedMotion";
import { Comments } from "./social/Comments";
import { ShareSheet } from "./social/Share";
import { recordShare } from "./social/reactions";
import { useCovered, useHub } from "./hub/Hub";
import { DramaPage } from "./details/DramaPage";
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
  const [entry, setEntry] = useState(() => start ?? firstRecommendation());
  const [feedShow, setFeedShow] = useState(entry.show);
  const { push } = useHub();
  const detailsAfterExit = useRef(false);
  const returnPlaying = useRef(false);
  const [skipClip, setSkipClip] = useState(false);
  const [placement, setPlacement] = useState(() => initialAd(start));
  const { active: vip } = useMembership();
  const { loggingIn } = useAccount();
  const interrupted = useCovered(true) || loggingIn;
  const advancing = useRef(false);
  const consumed = useRef<Placement>(undefined);
  const watchedToEnd = useRef(false);
  const upgrade = useRef<Entry>(undefined);
  const automaticOffer = useRef(scenario.demo === "ad-upgrade" && !!start);
  const [offerPending, setOfferPending] = useState(false);
  const [clear, setClear] = useState(false);
  const { toast, notify: setNotice } = useToast();
  const resumeOnClose = useRef(false);
  const skipDrama = useRef(false);
  function lockRate(rate: number) {
    playback.setSpeed(rate);
    setNotice(rate === 1 ? "Normal speed restored" : rate + "x speed locked");
  }
  const lastWheel = useRef(0);
  const { show, episode } = entry;
  const wide = show.format === "landscape";
  const layers = useLayers(dismiss, !!start);
  const { dedicated, expanded, top, back, open } = layers;
  const { checkout, details, goVip } = useCommerce();
  const [thanks, setThanks] = useState<GiftId>();
  const receipt = useRef<string>(undefined);
  const comments = top === "comments";
  const modal = top === "gift" || top === "episodes" || top === "speed" || top === "share" || comments;
  // Comments unmount the controls and sharing covers them. Animate the net
  // change when the viewer can see the action rail again.
  const [beforeComments, setBeforeComments] = useState<number>();
  const [beforeShare, setBeforeShare] = useState<number>();
  useEffect(() => {
    if (!comments) setBeforeComments(undefined);
    if (top !== "share") setBeforeShare(undefined);
  }, [comments, top]);
  const [targetComment, setTargetComment] = useState(focusComment);
  const hasNext = episode < show.episodes && !show.unavailable?.includes(episode + 1);
  const playback = usePlayback(entry, active && !placement, finish,
    () => { resumeOnClose.current = false; },
    dedicated ? undefined : seconds => setSkipClip(seconds >= (entry.previewUntil ?? 0)));
  const { video, phase, manual, time, duration, target, holding, pause, play, cancelIfEnding } = playback;
  const covered = useCovered();
  const motion = useFeedMotion(layers.host, video, entry, feedShow,
    active && !dedicated && !expanded && !interrupted && !modal && !placement);
  const adjacent = motion.neighbor;
  const resumeAfterPage = useRef(false);
  const beforePage = useRef<Entry>(undefined);
  // Keep the same decoder and comments mounted when opening a support form
  // or reading the guidelines. Only resume a video that had been playing.
  useLayoutEffect(() => {
    if (placement || upgrade.current) return;
    if (covered && active) {
      resumeAfterPage.current ||= !video.current?.paused || (phase === "loading" && !entry.paused);
      beforePage.current = feedEntry(show);
      pause();
    } else if (beforePage.current) {
      const resume = resumeAfterPage.current && active;
      resumeAfterPage.current = false;
      const latest = feedEntry(show);
      // A player opened from this series may have changed the episode while
      // we were covered. Do not overwrite it with the old decoder's clock.
      if (active && !modal && latest !== beforePage.current && latest.previewUntil === undefined &&
        (latest.episode !== episode || Math.abs(latest.seconds - video.current!.currentTime) > .1)) {
        change({ ...latest, paused: !resume });
      } else if (resume) play();
      beforePage.current = undefined;
    }
  }, [covered, active]);
  // Only re-rank on a new feed visit. A payment sheet, login, or landing
  // page must leave both the decoder and the ad at exactly the same place.
  const visited = useRef(false);
  const refreshFeed = useEffectEvent(() => {
    if (start || dedicated || placement) return;
    const latest = firstRecommendation(true);
    if (latest.show.id !== show.id || latest.episode !== episode || playback.needsRefresh(latest)) {
      setFeedShow(latest.show);
      change({ ...latest, paused: true });
    }
  });
  useLayoutEffect(() => {
    if (active && visited.current) refreshFeed();
    if (active) visited.current = true;
  }, [active]);

  const playing = phase === "playing" || phase === "waiting";
  const remaining = Math.ceil(duration - time);
  const inTail = hasNext && !manual && playing && remaining > 0 && remaining <= countdownSeconds
    && target === undefined && !placement && !modal;
  const highlight = feed.find(item => item.id === show.id)?.highlight;
  const clipEnd = !dedicated && !skipClip && entry.previewUntil !== undefined &&
    entry.seconds < entry.previewUntil && highlight?.episode === episode ? entry.previewUntil : undefined;
  const full = clipEnd !== undefined && time >= (highlight?.start ?? 0);
  const seconds = Math.ceil((full ? clipEnd : duration) - time);
  const feedReady = !dedicated && active && !placement && !interrupted && !modal && target === undefined;
  const countdown = feedReady && !manual && (playing || phase === "paused") &&
    (full || hasNext) && seconds > 0 && seconds <= countdownSeconds;
  useLayoutEffect(() => {
    if (clipEnd === undefined || time < clipEnd || target !== undefined ||
      (video.current?.currentTime ?? 0) < clipEnd) return;
    setSkipClip(true);
    if (feedReady && playing && !manual && !video.current?.paused && !motion.dragging()) episodes();
  }, [clipEnd, time, target, feedReady, playing, manual]);
  const adNotice = dedicated && inTail && !vip && (offerPending || episodeDue(true));
  const ended = phase === "ended" && target === undefined;
  useLayoutEffect(() => {
    if (!dedicated && active && !placement && !vip) recordImpression(show.id);
  }, [show.id, active, dedicated, placement, vip]);
  useLayoutEffect(() => {
    if (active && !interrupted && placement && vip) leaveAd();
    if (!upgrade.current || interrupted || !active) return;
    const destination = upgrade.current;
    upgrade.current = undefined;
    if (vip) change(destination);
    else playback.resumeAfterCheckout();
  }, [interrupted, vip, active, placement]);
  useEffect(() => {
    if (adNotice && automaticOffer.current) {
      automaticOffer.current = false;
      buyFromNotice();
    }
  }, [adNotice]);
  function buyFromNotice() {
    if (upgrade.current) return;
    upgrade.current = { show, episode: episode + 1, seconds: 0 };
    setOfferPending(true);
    playback.pauseForOverlay();
    goVip();
  }


  useEffect(() => {
    if (phase === "ended" || phase === "error" || phase === "blocked" || !active) setClear(false);
    if (!active) setNotice("");
  }, [phase, active]);

  function dismiss(layer: Layer) {
    if (layer === "player") {
      if (!start) motion.begin("return");
      const resume = !start && returnPlaying.current && active;
      if (!resume) pause();
      if (!start && (show !== feedShow || placement)) {
        change({ ...feedEntry(feedShow), paused: !resume });
      } else if (resume && phase === "paused") play();
      cancelIfEnding();
      setClear(false);
      setNotice("");
      if (placement) {
        setPlacement(undefined);
        advancing.current = false;
      }
      onExit?.();
    } else if (layer === "comments") {
      cancelIfEnding();
      setTargetComment(undefined);
    } else if (layer === "gift" || layer === "episodes" || layer === "speed" || layer === "share") {
      if (layer === "speed") playback.closeSpeedMenu();
      if (layer === "speed" && skipDrama.current) {
        skipDrama.current = false;
        resumeOnClose.current = false;
        ignoreDrama(show.id);
        motion.begin("up");
        switchDrama(1);
        setNotice("We'll show you fewer dramas like this.");
        return;
      }
      // The picker can link to details. Keep the video paused across both
      // layers and resume only after returning from the detail page.
      if (layer === "episodes" && detailsAfterExit.current) resumeAfterPage.current = resumeOnClose.current;
      else if (resumeOnClose.current) play();
      if (receipt.current) {
        details(receipt.current);
        receipt.current = undefined;
      }
      resumeOnClose.current = false;
    }
  }

  function panel(layer: "episodes" | "speed" | "share") {
    resumeOnClose.current = !video.current!.paused || phase === "loading";
    if (layer === "speed") playback.pauseForOverlay();
    else {
      cancelIfEnding();
      pause();
    }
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
    enterPlayer();
  }

  function enterPlayer() {
    motion.begin("open");
    returnPlaying.current = playing || phase === "ended" || phase === "loading";
    setSkipClip(true);
    playback.enterPlayer();
    open("player");
  }

  function showDetails() {
    if (top === "episodes" || expanded) {
      detailsAfterExit.current = true;
      back();
      return;
    }
    push(<DramaPage drama={show} />);
  }

  // Unwind the picker and fullscreen in order before pushing details.
  useLayoutEffect(() => {
    if (!detailsAfterExit.current || top === "episodes") return;
    if (expanded) return back();
    const ready = () => {
      if (document.fullscreenElement) return;
      detailsAfterExit.current = false;
      showDetails();
    };
    ready();
    if (!detailsAfterExit.current) return;
    document.addEventListener("fullscreenchange", ready);
    return () => document.removeEventListener("fullscreenchange", ready);
  }, [expanded, top]);

  function cancelCountdown() {
    if (full) setSkipClip(true);
    else playback.cancel();
  }

  function playCountdownTarget() {
    if (!full) return nextEpisode();
    enterPlayer();
    if (phase === "paused") play();
  }

  function change(next: Entry) {
    advancing.current = false;
    watchedToEnd.current = false;
    setOfferPending(false);
    setNotice("");
    setSkipClip(false);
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
    if (!dedicated) enterPlayer();
    resumeOnClose.current = false;
    change({ show, episode: number, seconds: 0 });
    return true;
  }

  function finish(autoplay: boolean) {
    if (watchedToEnd.current || placement || upgrade.current) return;
    watchedToEnd.current = true;
    recordCompletion(entry);
    recordEpisode();
    if (autoplay && !modal && hasNext && !motion.dragging() && !interrupted) nextEpisode();
  }

  function nextEpisode() {
    if (advancing.current || !hasNext || placement) return;
    // For You always gets one uninterrupted transition into the player.
    // A cancelled countdown may also arrive here via the manual Next button.
    if (dedicated && watchedToEnd.current && !vip && (offerPending || episodeDue())) {
      advancing.current = true;
      pause();
      setPlacement(episodeAd({ show, episode: episode + 1, seconds: 0 }));
    } else choose(episode + 1);
  }

  function switchDrama(direction: number) {
    const next = nextRecommendation(feedShow, direction);
    setFeedShow(next.show);
    change(next);
  }

  function leaveAd(direction?: number) {
    if (!placement || consumed.current === placement) return;
    if (placement.kind === "feed") motion.begin((direction ?? placement.direction) > 0 ? "up" : "down");
    consumed.current = placement;
    consumeAd(placement);
    setPlacement(undefined);
    if (placement.kind === "episode") change(placement.target);
    else if (direction && direction !== placement.direction) change(feedEntry(feedShow));
    else switchDrama(placement.direction);
  }

  function step(direction: number) {
    if (holding || modal || interrupted || target !== undefined || motion.busy()) return;
    if (placement) {
      if (placement.kind === "feed") leaveAd(direction);
      return;
    }
    cancelIfEnding();
    if (dedicated) {
      if (direction === 1 && watchedToEnd.current && hasNext) return nextEpisode();
      if (!choose(episode + direction)) return;
    } else {
      motion.begin(direction > 0 ? "up" : "down");
      const slot = feedAd(direction);
      if (slot) {
        pause();
        setPlacement(slot);
        return;
      }
      switchDrama(direction);
    }
    if (dedicated && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.current!.animate([{ translate: `0 ${direction * 16}%`, opacity: .45 }, { translate: "0 0", opacity: 1 }], 210);
    }
  }

  function watchRelated(next: Show) {
    if (!dedicated) enterPlayer();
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
    holding && "accelerating", top === "episodes" && "picking", clear && "clear", ended && "finished", target !== undefined && "seeking"].filter(Boolean).join(" ");

  const feedback = !holding && !clear && !placement && !modal && toast;

  return (
    <div className="player-host" ref={layers.host}>
      <article className={classes} aria-label={dedicated ? "Episode player" : show.title} onWheel={wheel}
        onKeyDown={event => {
          if (modal) return;
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            step(event.key === "ArrowUp" ? -1 : 1);
          }
        }}>
        <video ref={video} className="frame" hidden={!!placement} playsInline preload="auto" muted={playback.muted}
          poster={motion.image(entry)}
          aria-label={`${show.title} · Ep ${episode}`} disablePictureInPicture />
        {placement && <Commercial placement={placement} active={active && !interrupted && !vip}
          onFinish={leaveAd} onBack={back} onUpgrade={goVip} />}
        {!placement && !comments && <GestureView key={`${show.id}-${episode}-${dedicated}-${expanded}`} playback={playback}
          disabled={!active || modal || interrupted} clear={clear} label={clear ? "Show controls" : playing ? "Pause" : "Play"}
          onMenu={() => panel("speed")} onLock={lockRate} onStep={step} onTap={toggle} onDrag={!dedicated && !expanded ? motion.drag : undefined}>
          <Controls entry={entry} layers={layers} playback={playback} notify={setNotice} clear={clear} onClear={() => setClear(!clear)}
              onDetails={showDetails} countdown={countdown ? {
                seconds, full, go: playCountdownTarget, cancel: cancelCountdown,
              } : undefined}
              beforeComments={beforeComments} beforeShare={top === "share" ? beforeShare : undefined}
              onComments={count => { setBeforeComments(count); discuss(); }}
              onShare={count => { setBeforeShare(count); panel("share"); }}
              resetSpeed={() => lockRate(1)} onEpisodes={episodes} />
          {!clear && <>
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
                <Ending entry={entry} replay={() => change({ show, episode, seconds: 0 })}
                  next={nextEpisode} watch={watchRelated} share={() => panel("share")}
                  onDetails={showDetails} />}
              {adNotice &&
                <div className="tail-action campaign-notice">
                  <span>Ad before Ep {episode + 1}</span>
                  <button onClick={buyFromNotice}>Go VIP</button>
                </div>}
              {playback.seekedToEnd && hasNext && !ended &&
                <button className="tail-action manual-next" onClick={() => choose(episode + 1)}>Next episode</button>}
            </>}
          </>}
          {target !== undefined &&
            <output className="seek-feedback">{timestamp(target)} <span>/ {timestamp(duration)}</span></output>}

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
            onShared={scope => recordShare(entry, scope)} />}
        {top === "speed" &&
          <SpeedMenu rate={playback.rate} dismiss={back}
            ignore={dedicated ? undefined : () => { skipDrama.current = true; back(); }}
            select={rate => {
              if (rate !== playback.rate) lockRate(rate);
              back();
            }} />}

        {expanded && feedback}
        {top === "gift" && <Gifts drama={show} initial={start?.panel === "gift" ? scenario.gift : "coffee"}
          close={back} send={send} />}
        {thanks && <Thanks gift={thanks} done={() => setThanks(undefined)} />}
        {top === "episodes" &&
          <EpisodeSheet drama={show} episode={episode} watched={progressFor(show)?.watched ?? []}
            onClose={back} onDetails={showDetails}
            onSelect={number => { if (number !== episode) choose(number); back(); }} />}
      </article>
      {adjacent &&
        <div aria-hidden="true" inert className={["player adjacent", adjacent.direction < 0 && "previous",
          adjacent.entry.show.format === "landscape" && "wide"].filter(Boolean).join(" ")}>
          {adjacent.ad ? <img className="campaign-art" src={adjacent.ad.creative.image} alt="" /> : <>
            <img className="frame" src={motion.image(adjacent.entry)} alt="" />
            <div className="player-view">
              <Controls entry={adjacent.entry} layers={layers}
                playback={{ ...playback, time: adjacent.entry.seconds, duration: adjacent.entry.show.duration ?? 0 }}
                notify={setNotice} onClear={() => {}} onDetails={showDetails} onEpisodes={episodes}
                onShare={() => {}} onComments={discuss} />
            </div>
          </>}
        </div>}
      <div aria-hidden="true" inert className="outgoing" ref={motion.outgoing} />
      {!expanded && feedback}
    </div>
  );
}
