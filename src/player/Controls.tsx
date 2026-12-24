import {
  CaretLeftIcon, CaretRightIcon, ChatCircleDotsIcon,
  CornersInIcon, CornersOutIcon, EyeSlashIcon, HeartIcon, RocketLaunchIcon,
  ShareFatIcon, SpeakerHighIcon, SpeakerSlashIcon, SquaresFourIcon,
} from "@phosphor-icons/react";
import { Cover, IconButton } from "../components";
import { timestamp } from "../data";
import { SaveButton } from "../SavedList";
import { feed, speeds, type Entry, type Show } from "./config";
import { Timeline } from "./Gestures";
import type { useLayers } from "./useLayers";
import type { usePlayback } from "./usePlayback";

import { useComments } from "../social/community";
import { formatCount, toggleBoost, toggleLike, useReactions } from "../social/reactions";
import { RequestButton } from "../social/RequestButton";
import { AlertButton } from "../alerts/Alerts";

type ControlsProps = {
  entry: Entry;
  layers: ReturnType<typeof useLayers>;
  playback: ReturnType<typeof usePlayback>;
  notify: (message: string) => void;
  onComments: () => void;
  onShare: () => void;
  onClear: () => void;
  onEpisodes: () => void;
  onSpeed: () => void;
};

export function Controls({ entry, playback, layers, notify, onComments, onShare, onClear, onEpisodes, onSpeed }: ControlsProps) {
  const { show, episode } = entry;
  const { muted, rate, duration, target, time, toggleMute } = playback;
  const { expanded, dedicated, back, open } = layers;
  const { support, liked, likes, shares } = useReactions(entry);
  const { count } = useComments(entry);
  const title =
    <div className="show-title">
      <h1>{show.title}</h1>
      <button className="icon-button boost" aria-pressed={support.boosted}
        aria-label={support.boosted ? "Boosted" : "Boost"} aria-description={formatCount(support.boostCount) + " viewers boosted this drama"}
        onClick={event => {
          if (!support.boosted && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
            event.currentTarget.querySelector("svg")?.animate(
              [{ translate: "0" }, { translate: "-2px 2px" }, { translate: "3px -4px" }, { translate: "0" }], 400);
          }
          notify(toggleBoost(show.id) ? "You’re helping more people discover this drama!" : "");
        }}>
        <RocketLaunchIcon weight="fill" size={16} />
        {support.boosted ? "Boosted" : "Boost"} <span>{formatCount(support.boostCount)}</span>
      </button>
    </div>;
  const exitFullscreen = expanded &&
    <IconButton label="Exit full screen" icon={CornersInIcon} size={23} onClick={back} />;

  return (
    <>
      {dedicated &&
        <header className="player-header">
          <IconButton label="Back" icon={CaretLeftIcon} weight="bold" onClick={back} />
          <div>{title}<strong>Ep {episode}</strong></div>
        </header>}
      {!dedicated && expanded && <div className="player-tools">{exitFullscreen}</div>}
      <div className="actions">
        <button className="icon-button like" aria-label={liked ? "Unlike" : "Like"} aria-pressed={liked}
          aria-description={formatCount(likes) + " likes"} onClick={event => {
            if (!liked && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
              event.currentTarget.querySelector("svg")?.animate([{ scale: .74 }, { scale: 1.23 }, { scale: 1 }], 310);
            }
            toggleLike(show.id, episode);
          }}>
          <HeartIcon weight="fill" size="var(--action-icon)" />{formatCount(likes)}
        </button>
        <IconButton label="Comments" icon={ChatCircleDotsIcon} weight="fill" size="var(--action-icon)" onClick={onComments}>
          {formatCount(count)}
        </IconButton>
        <SaveButton id={show.id} count={show.counts[2]} player notify={notify} />
        <IconButton label="Share" icon={ShareFatIcon} weight="fill" size="var(--action-icon)" onClick={onShare}>
          {formatCount(shares)}
        </IconButton>
      </div>
      {show.format === "landscape" && !expanded &&
        <div className="full-screen">
          <IconButton label="Full screen" icon={CornersOutIcon} size={18} onClick={() => open("fullscreen")}>
            Full screen
          </IconButton>
        </div>}
      <div className="episode">
        {!dedicated && title}
        <div className="episode-info">
          {!dedicated && <strong>Ep {episode}</strong>}
          <button className="episodes" onClick={onEpisodes}>
            <SquaresFourIcon size={15} weight="fill" />Episodes<CaretRightIcon size={13} weight="bold" />
          </button>
          <span>{timestamp(target ?? time)} / {duration ? timestamp(duration) : "--:--"}</span>
          {dedicated &&
            <div className="player-tools">
              <IconButton label={muted ? "Unmute" : "Mute"} icon={muted ? SpeakerSlashIcon : SpeakerHighIcon}
                size={22} weight="fill" onClick={toggleMute} />
              <button aria-label="Playback speed" onClick={onSpeed}>{rate}x</button>
              <IconButton label="Clear screen" icon={EyeSlashIcon} size={22} onClick={onClear} />
              {exitFullscreen}
            </div>}
        </div>
      </div>
      <Timeline playback={playback} />
    </>
  );
}

export function SpeedMenu({ rate, select, dismiss }: {
  rate: number; select: (speed: number) => void; dismiss: () => void;
}) {
  return (
    <div className="speed-overlay" onClick={dismiss} onWheel={event => event.stopPropagation()}>
      <div className="speed-menu" role="dialog" aria-label="Playback speed" aria-modal="true"
        onClick={event => event.stopPropagation()}>
        {speeds.map(speed =>
          <button key={speed} autoFocus={rate === speed} aria-pressed={rate === speed}
            onClick={() => select(speed)}>{speed}x</button>
        )}
      </div>
    </div>
  );
}

type EndingProps = {
  entry: Entry;
  replay: () => void;
  next: () => void;
  watch: (show: Show) => void;
  share: () => void;
  tip?: () => void;
};

export function Ending({ entry: { show, episode }, replay, next, watch, share, tip }: EndingProps) {
  const last = episode === show.episodes;
  const blocked = show.unavailable?.includes(episode + 1);
  const related = feed.filter(item => item.id !== show.id)
    .sort((a, b) => Number(b.genre === show.genre) - Number(a.genre === show.genre)).slice(0, 2);

  return (
    <div className="ending">
      {last && <h2>{show.ongoing ? "You’re all caught up" : "The End"}</h2>}
      {!last && blocked && <p>Episode {episode + 1} is unavailable.</p>}
      <div className="end-buttons">
        {last && show.ongoing ?
          <>
            <RequestButton drama={show} />
            <AlertButton drama={show} />
          </> :
          <>
            {!last && !blocked && <button onClick={next}>Next episode</button>}
            <button onClick={replay}>Replay</button>
            {last && <><button onClick={share}>Share</button>{tip && <button onClick={tip}>Tip</button>}</>}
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
