import { updateLibrary } from "./auth/device";
import { Toast } from "./Toast";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { appConfig } from "./app.config";
import { BookmarkSimpleIcon, CaretRightIcon } from "@phosphor-icons/react";
import { Badge, Cover, EpisodeProgress, ListRow, PageHeader } from "./components";
import { Carousel } from "./mobile/Carousel";
import { DramaRow } from "./DramaRow";
import { DramaPage } from "./details/DramaPage";
import { useCovered, useHub } from "./hub/Hub";
import { Player } from "./ForYou";
import { SaveButton, useSavedList } from "./SavedList";
import { WatchHistory } from "./WatchHistory";
import { catalog, type Drama } from "./data";
import type { Entry } from "./player/config";
import {
  detailPlayback, progressFor, savedDramas, subscribe, watchHistory,
} from "./player/progress";

const inactive = () => () => {};

export function MyList({ active, explore }: { active: boolean; explore: () => void }) {
  const { ids, hasUpdate } = useSavedList();
  const saved = savedDramas();
  const [fullHistory, setFullHistory] = useState(false);
  const { push } = useHub();
  const covered = useCovered();
  const [player, setPlayer] = useState<Entry>();
  const [undoId, setUndoId] = useState(0);
  const [undo, setUndo] = useState<() => void>();
  const library = useRef<HTMLDivElement>(null);
  const items = useSyncExternalStore(active && !player && !covered ? subscribe : inactive, watchHistory);

  useEffect(() => {
    if (!undo) return;
    if (!active || fullHistory || covered || player) {
      setUndo(undefined);
      return;
    }
    const timer = window.setTimeout(() => setUndo(undefined), appConfig.library.undoMs);
    return () => window.clearTimeout(timer);
  }, [undo, active, fullHistory, covered, player]);

  // The underlying lists stay mounted. Let the player own Back until it
  // exits, including when it has its own episode or fullscreen layer.
  useEffect(() => {
    if (player || covered || !fullHistory) return;
    function restore(event: PopStateEvent) {
      setFullHistory(!!event.state?.watchHistory);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.repeat) history.back();
    }
    window.addEventListener("popstate", restore);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("keydown", escape);
    };
  }, [player, fullHistory, covered]);

  function open(drama: Drama) {
    const { entry, showDetails } = detailPlayback(drama);
    if (showDetails) return push(<DramaPage drama={drama} />);
    history.pushState({ ...history.state, playerDepth: 1 }, "");
    setPlayer(entry);
  }

  function remove(restore: () => void) {
    const top = library.current!.scrollTop;
    setUndoId(id => id + 1);
    setUndo(() => () => {
      restore();
      setUndo(undefined);
      requestAnimationFrame(() => { if (library.current) library.current.scrollTop = top; });
    });
  }

  return (
    <>
      <div className="scroll library" ref={library} hidden={fullHistory || !!player || covered}>
        {items.length > 0 && <>
          <PageHeader>
            <h2>History</h2>
            <button className="view-all" onClick={() => {
              history.pushState({ ...history.state, watchHistory: true }, "");
              setFullHistory(true);
            }}>View all<CaretRightIcon size={14} /></button>
          </PageHeader>
          <Carousel ariaLabel="Watch history">
            {items.slice(0, appConfig.library.historyLimit).map(item =>
              <figure key={item.drama.id}>
                <button className="history-card" onClick={() => open(item.drama)}>
                  <Cover drama={item.drama}>
                    {hasUpdate(item.drama.id) && <Badge>New episodes</Badge>}
                    <EpisodeProgress item={item} />
                  </Cover>
                  <span className="cover-title">{item.drama.title}</span>
                </button>
              </figure>
            )}
          </Carousel>
        </>}
        {(items.length > 0 || ids.length > 0) && <PageHeader><h2>Saved</h2></PageHeader>}
        {ids.length > 0 ?
          <ul className="saved">
            {saved.map(({ id, viewedRelease }) => {
              const drama = catalog[id];
              const updated = hasUpdate(id) && viewedRelease !== drama.episodes;
              return (
                <ListRow key={id}>
                  <DramaRow drama={drama} item={progressFor(drama)} updated={updated} onClick={() => {
                    if (updated) {
                      // Saved reads an update on open. History still tracks completion.
                      updateLibrary({ saved: saved.map(row => row.id === id
                        ? { ...row, viewedRelease: drama.episodes } : row) });
                    }
                    open(drama);
                  }} />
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
        {undo && <Toast key={undoId} action duration={appConfig.library.undoMs}>
          Removed from My List
          <button onClick={undo}>Undo</button>
        </Toast>}
      </div>
      {fullHistory &&
        <div className="history-host" hidden={!!player || covered}>
          <WatchHistory items={items} onBack={() => history.back()} onOpen={open} />
        </div>}
      {player && <Player active start={player} onExit={() => setPlayer(undefined)} />}
    </>
  );
}
