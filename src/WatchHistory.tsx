import { CaretLeftIcon, ClockCounterClockwiseIcon } from "@phosphor-icons/react";
import { Badge, Cover, EpisodeProgress, IconButton, PageHeader } from "./components";
import type { Drama } from "./data";
import { useSavedList } from "./SavedList";
import type { Progress } from "./player/progress";
import "./watch-history.css";

type Props = {
  items: Progress[];
  onBack: () => void;
  onOpen: (drama: Drama) => void;
};

export function WatchHistory({ items, onBack, onOpen }: Props) {
  const { hasUpdate } = useSavedList();
  return (
    <div className="watch-history">
      <PageHeader>
        <IconButton icon={CaretLeftIcon} label="Back" weight="bold" size={23} onClick={onBack} />
        <h2>Watch History</h2>
      </PageHeader>
      {items.length ?
        <div className="scroll history-scroll">
          <ul className="catalog">
            {items.map(item => {
              const { drama } = item;
              return (
                <li key={drama.id}>
                  <button className="drama-card" onClick={() => onOpen(drama)}>
                    <Cover drama={drama}>
                      {hasUpdate(drama.id) && <Badge>New episodes</Badge>}
                      <EpisodeProgress item={item} />
                    </Cover>
                    <span className="cover-title">{drama.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div> :
        <div className="history-empty" role="status">
          <ClockCounterClockwiseIcon size={52} weight="duotone" />
          No watch history yet
        </div>}
    </div>
  );
}
