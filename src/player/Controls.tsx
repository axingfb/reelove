import {
  GaugeIcon, HeartBreakIcon, CaretLeftIcon, CaretRightIcon, CaretUpIcon, ChatCircleDotsIcon,
  CornersInIcon, CornersOutIcon, EyeSlashIcon, HeartIcon, PlayCircleIcon,
  ShareFatIcon, EyeIcon, XCircleIcon,
} from "@phosphor-icons/react";
import { Cover, IconButton } from "../components";
import { FlipCount } from "../FlipCount";
import { SaveButton } from "../SavedList";
import { feed, speeds, type Entry, type Show } from "./config";
import { BottomSheet } from "./EpisodeSheet";
import { Timeline } from "./Gestures";
import type { useLayers } from "./useLayers";
import type { usePlayback } from "./usePlayback";

import { BoostButton } from "../social/BoostButton";
import { useComments } from "../social/community";
import { formatCount, toggleLike, useReactions } from "../social/reactions";
import { episodeLabel } from "../details/series";

type ControlsProps = {
  entry: Entry;
  layers: ReturnType<typeof useLayers>;
  playback: ReturnType<typeof usePlayback>;
  notify: (message: string) => void;
  onComments: (count: number) => void;
  onShare: (count: number) => void;
  beforeComments?: number;
  beforeShare?: number;
  onClear: () => void;
  onDetails: () => void;
  onEpisodes: () => void;
  clear?: boolean;
  resetSpeed?: () => void;
  countdown?: { seconds: number; full: boolean; go: () => void; cancel: () => void };
};

function WatchSeries({ episodes, watch, countdown }: {
  episodes: number; watch: () => void; countdown?: ControlsProps["countdown"];
}) {
  const label = episodes === 1 ? "1 Episode" : episodes + " Episodes";
  const arrow = <CaretRightIcon weight="bold" size={15} />;
  return (
    <div className="watch-series" data-counting={!!countdown || undefined}>
      <button className="watch-all" aria-label={`Watch Full Series · ${label}`} onClick={watch}>
        <PlayCircleIcon weight="fill" size={20} />
        <span><span className="watch-prefix">Watch </span>Full Series<span className="series-length"> · {label}</span></span>
        {!countdown && arrow}
      </button>
      {countdown && <>
        <button className="cancel-countdown" aria-label="Cancel countdown" onClick={countdown.cancel}>
          <XCircleIcon size={18} />
        </button>
        <button className="countdown" onClick={countdown.go}>
          {countdown.full ? "Full episode" : "Next episode"} in {countdown.seconds}s{arrow}
        </button>
      </>}
    </div>
  );
}

export function Controls({ entry, playback, layers, notify, onComments, onShare, onClear, onDetails,
  onEpisodes, clear, resetSpeed, countdown, beforeComments, beforeShare }: ControlsProps) {
  const { show, episode } = entry;
  const { rate } = playback;
  const { expanded, dedicated, back, open } = layers;
  const { liked, likes, shares, support } = useReactions(entry);
  const { count } = useComments(entry);
  const footer = (
    <div className="episode-bar">
      <button className="episodes" aria-label="Episodes" aria-haspopup="dialog" onClick={onEpisodes}
        aria-description={`${show.episodes} episodes, free to watch`}>
        <span>{show.episodes} {show.episodes === 1 ? "Episode" : "Episodes"}</span>
        <span>· Free to watch</span>
        <CaretUpIcon size={16} weight="bold" />
      </button>
      <IconButton label={clear ? "Restore controls" : "Clear screen"}
        icon={clear ? EyeIcon : EyeSlashIcon} size={23} onClick={onClear} />
    </div>
  );
  if (clear) return <div className="episode">{footer}</div>;

  const title =
    <h1 className="show-title">
      <button onClick={onDetails} aria-description="Drama details">
        <span>{show.title}</span><CaretRightIcon size={18} weight="bold" />
      </button>
    </h1>;
  const exitFullscreen = expanded &&
    <IconButton label="Exit full screen" icon={CornersInIcon} size={23} onClick={back} />;

  return (
    <>
      {dedicated &&
        <header className="player-header">
          <IconButton label="Back" icon={CaretLeftIcon} weight="bold" onClick={back} />
          <strong>{episodeLabel(show, episode)}</strong>
        </header>}
      {expanded && <div className="player-tools">{exitFullscreen}</div>}
      {rate !== 1 && resetSpeed &&
        <button className="rate-badge" onClick={resetSpeed} aria-label={rate + "x · Restore normal speed"}>{rate}x</button>}
      <div className="actions">
        <BoostButton key={show.id} showId={show.id} count={support.boostCount} />
        <button className="icon-button like" aria-label={liked ? "Unlike" : "Like"} aria-pressed={liked}
          aria-description={formatCount(likes) + " likes"} onClick={event => {
            if (!liked && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
              event.currentTarget.querySelector("svg")?.animate([{ scale: .74 }, { scale: 1.23 }, { scale: 1 }], 310);
            }
            toggleLike(show.id, episode);
          }}>
          <HeartIcon weight="fill" size="var(--action-icon)" /><FlipCount value={likes} />
        </button>
        <IconButton label="Comments" icon={ChatCircleDotsIcon} weight="fill" size="var(--action-icon)" onClick={() => onComments(count)}>
          <FlipCount value={count} initial={beforeComments} />
        </IconButton>
        <SaveButton id={show.id} count={show.counts[2]} player notify={notify} />
        <IconButton label="Share" icon={ShareFatIcon} weight="fill" size="var(--action-icon)" onClick={() => onShare(shares)}>
          <FlipCount value={beforeShare ?? shares} />
        </IconButton>
      </div>
      {show.format === "landscape" && !expanded &&
        <div className="full-screen">
          <IconButton label="Full screen" icon={CornersOutIcon} size={18} onClick={() => open("fullscreen")}>
            Full screen
          </IconButton>
        </div>}
      <div className="episode">
        {dedicated ? title : <>
          <div className="feed-caption">{title}<strong>{episodeLabel(show, episode)}</strong></div>
          <WatchSeries episodes={show.episodes} watch={onEpisodes} countdown={countdown} />
        </>}
        <Timeline playback={playback} />
        {dedicated && footer}
      </div>
    </>
  );
}

export function SpeedMenu({ rate, select, dismiss, ignore }: {
  rate: number; select: (speed: number) => void; dismiss: () => void; ignore?: () => void;
}) {
  return (
    <BottomSheet label="Playback options" className="playback-options" onClose={dismiss} focusPanel>
      {ignore && <button className="ignore-drama" onClick={ignore}>
        <HeartBreakIcon size={22} />Not Interested
      </button>}
      <div className="speed-row">
        <span><GaugeIcon size={22} />Playback Speed</span>
        <div className="speed-menu" role="group" aria-label="Playback speed">
          {speeds.map(speed =>
            <button key={speed} aria-pressed={rate === speed} onClick={() => select(speed)}>{speed}x</button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}

type EndingProps = {
  entry: Entry;
  replay: () => void;
  next: () => void;
  watch: (show: Show) => void;
  share: () => void;
  onDetails?: () => void;
};

export function Ending({ entry: { show, episode }, replay, next, watch, share, onDetails }: EndingProps) {
  const last = episode === show.episodes;
  const blocked = show.unavailable?.includes(episode + 1);
  const related = feed.filter(item => item.id !== show.id)
    .sort((a, b) => Number(b.genre === show.genre) - Number(a.genre === show.genre)).slice(0, 2);

  return (
    <div className="ending">
      {last && <h2>{show.ongoing ? "You’re all caught up" : "The End"}</h2>}
      {!last && blocked && <p>Episode {episode + 1} is unavailable.</p>}
      <div className="end-buttons">
        {last && show.ongoing ? (
          onDetails && <button onClick={onDetails}>Drama details</button>
        ) :
          <>
            {!last && !blocked && <button onClick={next}>Next episode</button>}
            <button onClick={replay}>Replay</button>
            {last && <button onClick={share}>Share</button>}
          </>}
      </div>
      {last && show.ongoing && <button className="replay-link" onClick={replay}>Replay</button>}
      {last && !show.ongoing &&
        <div className="related" aria-label="Recommended dramas">
          {related.map(drama =>
            <button key={drama.id} onClick={() => watch(drama)}>
              <Cover drama={drama} />
              {drama.title}
            </button>
          )}
        </div>}
    </div>
  );
}
