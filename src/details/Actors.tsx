import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { CaretLeftIcon, UserCheckIcon } from "@phosphor-icons/react";
import { appConfig } from "../app.config";
import { participants, socialVersion, subscribe } from "../auth/device";
import { IconButton } from "../components";
import { dramas, type Drama } from "../data";
import { HubPage, useHub } from "../hub/Hub";
import { Carousel } from "../mobile/Carousel";
import { formatCount, social, updateSocial } from "../social/reactions";
import { headshots, type Actor } from "./casting";
import { DramaCard } from "./DramaCard";
import { Synopsis } from "./Synopsis";
import { DramaPage } from "./DramaPage";
import "./actors.css";

const { actors, cast } = appConfig;

// One local contact sheet supplies eight 3:4 headshots. The same crop is used
// in all three sizes. A single replacement photo only needs its path.
function Portrait({ actor }: { actor: Actor }) {
  const { portrait } = actor;
  const index = typeof portrait === "number" ? portrait - 1 : 0;
  const left = -(index % 4) * 100 + "%";
  const top = -Math.floor(index / 4) * 100 + "%";
  return (
    <span className="actor-portrait" aria-hidden="true">
      <img src={typeof portrait === "string" ? portrait : headshots} alt="" draggable={false}
        style={typeof portrait === "number" ? { width: "400%", height: "200%", left, top } : undefined} />
    </span>
  );
}

function followerCount(id: string) {
  return actors[id].followers + participants().filter(viewer => viewer.social?.following?.includes(id)).length;
}

function filmography(id: string) {
  return dramas.filter(drama => Object.hasOwn(cast[drama.id] ?? {}, id));
}

export function useFollowing() {
  useSyncExternalStore(subscribe, socialVersion);
  return (social().following ?? []).filter(id => Object.hasOwn(actors, id));
}

export function Following() {
  const { push } = useHub();
  const following = useFollowing();
  // Keep row positions for this visit only. Follow buttons always read live state.
  const [rows, setRows] = useState(following);
  const added = following.filter(id => !rows.includes(id));
  if (added.length) setRows([...added, ...rows]);
  return (
    <HubPage title="Following" className="following-page">
      {rows.length ? <ul>
        {rows.map(id => {
          const actor = actors[id];
          const works = filmography(id).length;
          return <li key={id}>
            <button className="following-profile" onClick={() => push(<ActorPage id={id} />)}>
              <span className="cast-picture"><Portrait actor={actor} /></span>
              <span><strong>{actor.name}</strong>
                <span>{formatCount(followerCount(id))} followers · {works} {works === 1 ? "drama" : "dramas"}</span>
              </span>
            </button>
            <Follow id={id} />
          </li>;
        })}
      </ul> : <div className="following-empty">
        <UserCheckIcon size={48} weight="duotone" />
        <h3>You're not following any actors yet.</h3>
        <p>Follow actors to discover more of their dramas.</p>
      </div>}
    </HubPage>
  );
}

function Follow({ id }: { id: string }) {
  useSyncExternalStore(subscribe, socialVersion);
  const following = social().following ?? [];
  const active = following.includes(id);
  const label = active ? "Following" : "Follow";
  return (
    <button className="actor-follow" aria-pressed={active} aria-label={label + " " + actors[id].name}
      onClick={() => updateSocial({ following: active ? following.filter(other => other !== id) : [id, ...following] })}>
      <span>{label}</span>
    </button>
  );
}

export function Cast({ drama }: { drama: Drama }) {
  const { push } = useHub();
  const credits = Object.entries(cast[drama.id] ?? {}).filter(([id]) => actors[id]);
  if (!credits.length) return null;
  return (
    <section className="cast-section">
      <h2>Cast</h2>
      <Carousel className="cast-list" ariaLabel="Cast">
        {credits.map(([id, role]) =>
          <div className="cast-member" key={id}>
            <button className="cast-identity" onClick={() => push(<ActorPage id={id} />)}>
              <span className="cast-picture"><Portrait actor={actors[id]} /></span>
              <strong>{actors[id].name}</strong>
              <span className="cast-role">as {role}</span>
            </button>
            <Follow id={id} />
          </div>
        )}
      </Carousel>
    </section>
  );
}

function views({ views }: Drama) {
  const scale = views.endsWith("M") ? 1_000_000 : views.endsWith("K") ? 1_000 : 1;
  return parseFloat(views) * scale;
}

export function ActorPage({ id }: { id: string }) {
  const { push, back } = useHub();
  const header = useRef<HTMLElement>(null);
  const [sort, select] = useState("Latest");
  const [scrolled, setScrolled] = useState(false);
  useSyncExternalStore(subscribe, socialVersion);
  useLayoutEffect(() => {
    header.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);
  if (!Object.hasOwn(actors, id)) return (
    <section className="hub-page">
      <header ref={header} className="hub-header">
        <IconButton icon={CaretLeftIcon} label="Back" size={23} weight="bold" onClick={back} />
        <h2>Actor unavailable</h2>
      </header>
    </section>
  );
  const actor = actors[id];
  const count = followerCount(id);
  const works = filmography(id)
    .sort((a, b) => sort === "Latest" ? b.premiered.localeCompare(a.premiered) : views(b) - views(a));
  return (
    <section className="actor-page" aria-label={actor.name}>
      <header ref={header} data-scrolled={scrolled}>
        <IconButton icon={CaretLeftIcon} label="Back" size={23} weight="bold" onClick={back} />
        {scrolled && <strong>{actor.name}</strong>}
      </header>
      <div className="scroll" onScroll={event => setScrolled(event.currentTarget.scrollTop > 100)}>
        <div className="actor-background"><Portrait actor={actor} /></div>
        <div className="actor-info">
          <div className="actor-photo"><Portrait actor={actor} /></div>
          <div>
            <h1>{actor.name}</h1>
            <div className="actor-stats">
              <div><strong>{formatCount(count)}</strong>Followers</div>
              <div><strong>{works.length}</strong>{works.length === 1 ? "Drama" : "Dramas"}</div>
            </div>
            <Follow id={id} />
          </div>
        </div>
        <Synopsis text={actor.bio} />
        <div className="filmography-header">
          <h2>Filmography</h2>
          <div role="group" aria-label="Sort filmography">
            {["Latest", "Popular"].map(option =>
              <button key={option} aria-pressed={sort === option} onClick={() => select(option)}>{option}</button>
            )}
          </div>
        </div>
        <ul className="drama-grid">
          {works.map(drama =>
            <li key={drama.id}>
              <DramaCard drama={drama} onClick={() => push(<DramaPage drama={drama} />)} />
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}
