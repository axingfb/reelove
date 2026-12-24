import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BookmarkSimpleIcon, CaretRightIcon } from "@phosphor-icons/react";
import { Badge, Cover, EpisodeProgress, ListRow, PageHeader } from "./components";
import { Carousel } from "./mobile/Carousel";
import { DramaRow } from "./DramaRow";
import { Details } from "./Explore";
import { Player } from "./ForYou";
import { SaveButton, useSavedList } from "./SavedList";
import { WatchHistory } from "./WatchHistory";
import { catalog, type Drama } from "./data";
import type { Entry } from "./player/config";
import {
  deleteHistory, detailPlayback, progressFor, subscribe, watchHistory, watchLabel,
} from "./player/progress";

const inactive = () => () => {};

export function MyList({ active, explore }: { active: boolean; explore: () => void }) {
  const { ids, hasUpdate } = useSavedList();
  const [fullHistory, setFullHistory] = useState(false);
  const [details, setDetails] = useState<Drama>();
  const [player, setPlayer] = useState<Entry>();
  const [undo, setUndo] = useState<() => void>();
  const library = useRef<HTMLDivElement>(null);
  const items = useSyncExternalStore(active && !player ? subscribe : inactive, watchHistory);

  useEffect(() => {
    if (!undo) return;
    if (!active || fullHistory || details || player) {
      setUndo(undefined);
      return;
    }
    const timer = window.setTimeout(() => setUndo(undefined), 4500);
    return () => window.clearTimeout(timer);
  }, [undo, active, fullHistory, details, player]);

  // The underlying lists stay mounted. Let the player own Back until it
  // exits, including when it has its own episode or fullscreen layer.
  useEffect(() => {
    if (player || (!fullHistory && !details)) return;
    function restore(event: PopStateEvent) {
      setDetails(undefined);
      setFullHistory(!!event.state?.watchHistory);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.repeat && !history.state?.watchEdit) history.back();
    }
    window.addEventListener("popstate", restore);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("keydown", escape);
    };
  }, [player, fullHistory, details]);

  function play(entry: Entry) {
    const state = { ...history.state, playerDepth: 1 };
    if (details) history.replaceState(state, "");
    else history.pushState(state, "");
    setDetails(undefined);
    setPlayer(entry);
  }

  function open(drama: Drama) {
    const { entry, showDetails } = detailPlayback(drama);
    if (!showDetails) return play(entry);
    history.pushState({ ...history.state }, "");
    setDetails(drama);
  }

  function remove(restore: () => void) {
    const top = library.current!.scrollTop;
    setUndo(() => () => {
      restore();
      setUndo(undefined);
      requestAnimationFrame(() => { if (library.current) library.current.scrollTop = top; });
    });
  }

  return (
    <>
      <div className="scroll library" ref={library} hidden={fullHistory || !!player} inert={!!details}>
        {items.length > 0 && <>
          <PageHeader>
            <h2>History</h2>
            <button className="view-all" onClick={() => {
              history.pushState({ ...history.state, watchHistory: true }, "");
              setFullHistory(true);
            }}>View all<CaretRightIcon size={14} /></button>
          </PageHeader>
          <Carousel ariaLabel="Watch history">
            {items.slice(0, 10).map(item =>
              <figure key={item.drama.id}>
                <button className="history-card" onClick={() => open(item.drama)}>
                  <Cover drama={item.drama}>
                    {hasUpdate(item.drama.id) && <Badge>New episodes</Badge>}
                    <EpisodeProgress item={item} />
                  </Cover>
                  <span className="cover-title">{item.drama.title}</span>
                  <span className="caption">{watchLabel(item)}</span>
                </button>
              </figure>
            )}
          </Carousel>
        </>}
        {(items.length > 0 || ids.length > 0) && <PageHeader><h2>Saved</h2></PageHeader>}
        {ids.length > 0 ?
          <ul className="saved">
            {ids.map(id => {
              const drama = catalog[id];
              return (
                <ListRow key={id}>
                  <DramaRow drama={drama} item={progressFor(drama)} updated={hasUpdate(id)} onClick={() => open(drama)} />
                  <SaveButton id={id} onRemove={remove} />
                </ListRow>
              );
            })}
          </ul> :
          <div className="saved-empty">
            <BookmarkSimpleIcon size={56} weight="duotone" />
            <h2>No saved dramas yet</h2>
            <p>Save your favorite dramas to watch later.</p>
            <button onClick={explore}>Explore dramas</button>
          </div>}
        {undo && <div className="saved-undo" role="status">
          Removed from My List
          <button onClick={undo}>Undo</button>
        </div>}
      </div>
      {fullHistory &&
        <div className="history-host" hidden={!!player} inert={!!details}>
          <WatchHistory items={items} onBack={() => history.back()} onOpen={open} onDelete={deleteHistory} />
        </div>}
      {details && <Details drama={details} close={() => history.back()} play={play} />}
      {player && <Player active start={player} onExit={() => setPlayer(undefined)} />}
    </>
  );
}
