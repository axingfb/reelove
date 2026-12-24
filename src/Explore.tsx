import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  MagnifyingGlassIcon, SquaresFourIcon, XCircleIcon, XIcon,
} from "@phosphor-icons/react";
import { Badge, Cover, PageHeader, Tabs } from "./components";
import { collections, episodeCount, genres, type Category, type Drama } from "./data";
import { Player } from "./ForYou";
import { SaveButton } from "./SavedList";
import { BottomSheet, EpisodeGrid } from "./player/EpisodeSheet";
import type { Entry } from "./player/config";
import { detailPlayback } from "./player/progress";
import { navigationVersion } from "./auth/device";
import { RequestButton } from "./social/RequestButton";
import { AlertButton } from "./alerts/Alerts";
import { formatCount } from "./social/reactions";
import { useSupporters } from "./commerce/model";
import "./explore.css";

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[’']/g, "").replace(/[-\s]+/g, " ");
}

function Synopsis({ text }: { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);

  useLayoutEffect(() => {
    if (expanded) return;
    const node = paragraph.current!;
    const check = () => setLong(node.scrollHeight > node.clientHeight);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded, text]);

  return (
    <div className="synopsis" data-expanded={expanded}>
      <p ref={paragraph}>{text}</p>
      {long &&
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Less" : "More"}
        </button>}
    </div>
  );
}

export function Details({ drama, play, close }: {
  drama: Drama;
  play: (entry: Entry) => void;
  close: () => void;
}) {
  const { progress, entry, label, restart, caughtUp } = detailPlayback(drama);
  const supporters = useSupporters(drama.id, drama.supporters);
  const blocked = drama.unavailable?.includes(entry.episode) ? entry.episode : undefined;
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 1800);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function unavailable(episode: number) {
    setNotice(`Episode ${episode} is unavailable.`);
  }

  function start(episode: number, seconds = 0) {
    if (drama.unavailable?.includes(episode)) return unavailable(episode);
    play({ show: entry.show, episode, seconds });
  }

  return (
    <BottomSheet className="drama-details" label={drama.title} onClose={close}>
      <div className="sheet-scroll">
        <div className="drama-info">
          <button className="sheet-close" aria-label="Close details" onClick={close}><XIcon size={21} /></button>
          <Cover drama={drama} />
          <div className="drama-meta">
            <h2>{drama.title}</h2>
            <p>{drama.genre}</p>
            <p>{drama.ongoing ? "Ongoing" : "Completed"} · {episodeCount(drama)}</p>
            <div className="supporters">
              {formatCount(supporters)} supporters
              <SaveButton id={drama.id} count={entry.show.counts[2]} notify={setNotice} />
            </div>
          </div>
        </div>
        <Synopsis text={drama.synopsis} />
        <div className="detail-episodes">
          <h3>Episodes</h3>
          {caughtUp && <span>Caught up</span>}
        </div>
        <EpisodeGrid drama={drama} episode={blocked ?? progress?.episode} watched={progress ? [...progress.watched] : []}
          onSelect={start} onUnavailable={unavailable} />
      </div>
      <div className="detail-actions">
        {blocked !== undefined ?
          <p role="status">Episode {blocked} is unavailable.<br />Choose another episode.</p> :
          <button onClick={() => start(entry.episode, entry.seconds)}>{label}</button>}
        {restart && !drama.unavailable?.includes(1) && <button onClick={() => start(1)}>Watch from Ep 1</button>}
      </div>
      {caughtUp &&
        <div className="episode-extras">
          <RequestButton drama={drama} />
          <AlertButton drama={drama} />
        </div>}
      {notice && <div role="status" className="detail-notice">{notice}</div>}
    </BottomSheet>
  );
}

export function Explore() {
  const [category, setCategory] = useState<Category>("Trending");
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("All");
  const [sheet, setSheet] = useState<"genres" | Drama>();
  const [playback, setPlayback] = useState<{ entry: Entry; session: number }>();
  // Keep the current query and filters, but drop a player owned by a previous identity.
  const player = playback?.session === navigationVersion() ? playback.entry : undefined;
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const keyword = normalize(query);
  const results = collections[category].filter(drama =>
    (genre === "All" || drama.genre === genre) &&
    (!keyword || [drama.title, ...drama.aliases].some(name => normalize(name).includes(keyword)))
  );

  useLayoutEffect(() => {
    list.current!.scrollTop = 0;
  }, [category, genre, keyword]);

  // A detail sheet and the player share one history step. Back from playback
  // goes straight to the still-mounted filtered list, including on mobile.
  function open(next: "genres" | Drama) {
    history.pushState({ ...history.state, exploreSheet: true }, "");
    setSheet(next);
  }
  function close() {
    history.back();
  }
  useEffect(() => {
    if (!sheet) return;
    const dismiss = () => setSheet(undefined);
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.repeat) close();
    };
    window.addEventListener("popstate", dismiss);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", dismiss);
      window.removeEventListener("keydown", escape);
    };
  }, [sheet]);

  return (
    <>
      <div className="explore-browser" hidden={!!player} inert={!!sheet}>
        <div className="explore-header">
          <PageHeader>
            <div className="search" onClick={() => input.current?.focus()}>
              <MagnifyingGlassIcon size={18} />
              <input ref={input} type="search" autoComplete="off" spellCheck={false} enterKeyHint="search"
                placeholder="Search dramas" aria-label="Search dramas" value={query}
                onChange={event => setQuery(event.target.value)}
                onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
              {query &&
                <button aria-label="Clear search" onClick={() => setQuery("")}>
                  <XCircleIcon size={18} weight="fill" />
                </button>}
            </div>
            <button className="icon-button genre-toggle" aria-haspopup="dialog" aria-expanded={sheet === "genres"}
              data-selected={genre !== "All"} onClick={() => open("genres")}>
              <SquaresFourIcon size={20} weight={genre === "All" ? "regular" : "fill"} />
              {genre === "All" ? "Genres" : genre}
            </button>
          </PageHeader>
          <Tabs current={category} select={setCategory} />
        </div>
        <div className="scroll" ref={list}>
          {results.length ?
            <ul className="catalog">
              {results.map(drama =>
                <li key={drama.id}>
                  <button className="drama-card" aria-haspopup="dialog" onClick={() => open(drama)}>
                    <Cover drama={drama}>
                      {drama.ongoing && <Badge>Ongoing</Badge>}
                    </Cover>
                    <span className="cover-title">{drama.title}</span>
                    <span className="caption">
                      <span>{drama.genre}</span><span>{episodeCount(drama)}</span>
                    </span>
                  </button>
                </li>
              )}
            </ul> :
            <div className="empty-results">
              <h2 role="status">No dramas found</h2>
              <p>Try another keyword or genre.</p>
              <button onClick={() => { setGenre("All"); setQuery(""); }}>Clear filters</button>
            </div>}
        </div>
      </div>
      {sheet === "genres" &&
        <BottomSheet label="Genres" className="genre-sheet" onClose={close}>
          <h2>Genres</h2>
          <button className="sheet-close" aria-label="Close genres" onClick={close}><XIcon size={21} /></button>
          <div className="sheet-scroll genre-options">
            {genres.map(item =>
              <button key={item} aria-pressed={genre === item} onClick={() => { setGenre(item); close(); }}>
                {item}
              </button>
            )}
          </div>
        </BottomSheet>}
      {sheet && sheet !== "genres" &&
        <Details drama={sheet} close={close}
          play={entry => {
            history.replaceState({ ...history.state, exploreSheet: false, playerDepth: 1 }, "");
            setSheet(undefined);
            setPlayback({ entry, session: navigationVersion() });
          }} />}
      {player && <Player active start={player} onExit={() => setPlayback(undefined)} />}
    </>
  );
}
