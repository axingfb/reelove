import { FlipCount } from "../FlipCount";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  GiftIcon, CaretLeftIcon, CaretRightIcon, PlayIcon, ShareFatIcon,
} from "@phosphor-icons/react";
import { seasonsFor } from "./series";
import { appConfig } from "../app.config";
import { useAccount } from "../auth/Account";
import { partnerFor } from "../commerce/config";
import { Gifts } from "../commerce/Gifts";
import { currentProfile } from "../auth/device";
import { useCommerce } from "../commerce/routes";
import { Cover, IconButton } from "../components";
import { dramas, type Drama } from "../data";
import { useCovered, useHub } from "../hub/Hub";
import { Carousel } from "../mobile/Carousel";
import { EpisodeSheet } from "../player/EpisodeSheet";
import { detailPlayback, progressFor, seriesViews, subscribe } from "../player/progress";
import { SaveButton, useSavedList } from "../SavedList";
import { BoostButton } from "../social/BoostButton";
import { recordShare, useSupport } from "../social/reactions";
import { RequestButton } from "../social/RequestButton";
import { ShareSheet } from "../social/Share";
import { Cast } from "./Actors";
import { DramaCard } from "./DramaCard";
import { Synopsis } from "./Synopsis";
import "./drama-page.css";

function Episodes({ drama, episode, watched, open, select }: {
  drama: Drama; episode?: number; watched: number[]; open: (index: number) => void; select: (n: number) => void;
}) {
  const covered = useCovered();
  const section = useRef<HTMLElement>(null);
  const last = useRef<{ episode: number; item: HTMLElement; width: number }>(undefined);
  const seasons = seasonsFor(drama);
  const [season, setSeason] = useState(() => Math.max(0, seasons.findIndex(s => (episode ?? 1) <= s.end)));
  const { start, end, count, ongoing } = seasons[season];

  // A trip to Cast or the share sheet should not move a manually scrolled
  // rail. Only a new playback position needs locating when the page returns.
  useLayoutEffect(() => {
    if (covered || !episode) return;
    if (episode < start || episode > end) {
      if (last.current?.episode !== episode) setSeason(seasons.filter(n => n.start <= episode).length - 1);
      return;
    }
    const rail = section.current!.querySelector<HTMLElement>(".series-rail")!;
    const item = rail.querySelector<HTMLElement>("[aria-current]")!;
    const align = () => {
      const width = rail.clientWidth;
      if (!width || (last.current?.item === item && last.current.width === width)) return;
      rail.scrollLeft = item.offsetLeft - (width - item.offsetWidth) / 2;
      last.current = { episode, item, width };
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [covered, episode, season]);

  return (
    <section ref={section} className="series-episodes">
      <button className="series-episode-header" aria-haspopup="dialog" onClick={() => open(season)}>
        <h2>Episodes</h2>
        <span>{ongoing ? `Ongoing · Up to Ep. ${count}` : `Completed · ${count} Episodes`}</span>
        <CaretRightIcon size={16} />
      </button>
      {seasons.length > 1 &&
        <Carousel className="series-seasons" ariaLabel="Seasons">
          {seasons.map((n, i) =>
            <button key={n.start} aria-pressed={i === season} onClick={() => setSeason(i)}>Season {i + 1}</button>)}
        </Carousel>}
      <Carousel key={season} ariaLabel="Episodes" className="series-rail">
        {Array.from({ length: end - start + 1 }, (_, index) => {
          const number = start + index;
          const unavailable = drama.unavailable?.includes(number);
          return (
            <button key={number} aria-label={`Episode ${index + 1}${unavailable ? ", unavailable" : ""}`}
              data-watched={watched.includes(number)} data-unavailable={unavailable || undefined}
              aria-current={episode === number || undefined} onClick={() => select(number)}>
              {episode === number && <PlayIcon weight="fill" size={12} />}{index + 1}
            </button>
          );
        })}
      </Carousel>
    </section>
  );
}

export function DramaPage({ drama }: { drama: Drama }) {
  const { play, push, back, dismiss } = useHub();
  const { notify } = useAccount();
  const { ids } = useSavedList();
  const [scrolled, setScrolled] = useState(false);
  const header = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    header.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);

  const progress = useSyncExternalStore(subscribe, () => progressFor(drama));
  const { entry, replay } = detailPlayback(drama);
  const views = useSyncExternalStore(subscribe, () => seriesViews(drama));
  const episode = progress?.episode;
  const seasons = seasonsFor(drama);
  const recent = seasons.find(s => (episode ?? 1) <= s.end) ?? seasons[0];
  const { boostCount } = useSupport(drama);
  const { checkout } = useCommerce();
  function giftPicker() {
    if (!partnerFor(drama.id)) return notify("Gifts are unavailable for this series.");
    push(<Gifts drama={drama} initial="coffee" direct close={back} send={gift => {
      const pay = () => checkout({ kind: "tip", showId: drama.id, gift });
      if (currentProfile()) dismiss(pay);
      else pay();
    }} />, { modal: true });
  }
  const watched = progress?.watched ?? [];
  const themes = Array.from(new Set([drama.genre, ...(appConfig.seriesDetails[drama.id]?.themes ?? [])]));
  const related = dramas.filter(other => other.id !== drama.id)
    .sort((a, b) => Number(b.genre === drama.genre) - Number(a.genre === drama.genre)).slice(0, 6);

  function start(number: number, seconds = 0, fromSheet = false) {
    if (drama.unavailable?.includes(number)) return notify(`Episode ${number} is unavailable.`);
    const launch = () => play({ show: entry.show, episode: number, seconds });
    if (fromSheet) dismiss(launch);
    else launch();
  }

  function episodes(seasonIndex: number) {
    push(<EpisodeSheet seasonIndex={seasonIndex} drama={drama} episode={episode} watched={watched}
      onSelect={number => start(number, 0, true)} onClose={back} />, { modal: true });
  }

  function share() {
    const source = { ...entry, episode: episode ?? entry.episode };
    push(<ShareSheet entry={source} initialScope="drama" close={back} onShared={scope => recordShare(source, scope)} />, { modal: true });
  }

  return (
    <section className="series-page" aria-label={drama.title}>
      <div className="series-backdrop" aria-hidden="true"><Cover drama={drama} /></div>
      <header ref={header} className="series-nav" data-scrolled={scrolled}>
        <IconButton label="Back" icon={CaretLeftIcon} size={23} weight="bold" onClick={back} />
        {scrolled && <strong>{drama.title}</strong>}
        <IconButton label="Share" icon={ShareFatIcon} size={24} onClick={share} />
      </header>
      <div className="scroll" onScroll={event => setScrolled(event.currentTarget.scrollTop > 100)}>
        <div className="series-summary">
          <Cover drama={drama} />
          <div>
            <h1>{drama.title}</h1>
            <p className="series-state">{progress
              ? `Season ${recent.number} · Episode ${progress.episode - recent.start + 1}`
              : `${seasons.length} Season${seasons.length > 1 ? "s" : ""} · ${drama.episodes} Episodes`}</p>
            <button className="series-play" onClick={() => start(entry.episode, entry.seconds)}>
              {replay ? "Watch Again" : progress ? "Continue Watching" : "Watch Now"}
            </button>
          </div>
        </div>
        <div className="series-stats">
          <span><strong>{views}</strong>Views</span>
          <span><FlipCount value={entry.show.counts[2] + Number(ids.includes(drama.id))} />Saves</span>
          <span><FlipCount value={boostCount} />Boosts</span>
        </div>
        <section className="series-about">
          <h2>About</h2>
          <Synopsis text={drama.synopsis} />
          <ul className="series-tags">{themes.map(theme => <li key={theme}>{theme}</li>)}</ul>
        </section>
        <Episodes drama={drama} episode={episode} watched={watched} open={episodes} select={number => start(number)} />
        <Cast drama={drama} />
        <section className="series-related">
          <h2>You May Also Like</h2>
          <ul className="drama-grid">
            {related.map(other =>
              <li key={other.id}>
                <DramaCard drama={other} onClick={() => push(<DramaPage drama={other} />)} />
              </li>)}
          </ul>
        </section>
      </div>
      <footer className="series-footer">
        <SaveButton id={drama.id} notify={notify} label />
        <button onClick={giftPicker}><GiftIcon size={24} />Send Gift</button>
        <RequestButton drama={drama} />
        <BoostButton showId={drama.id} />
      </footer>
    </section>
  );
}
