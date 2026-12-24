import { CheckCircleIcon, CircleIcon, PlayIcon } from "@phosphor-icons/react";
import { Badge, Cover } from "./components";
import { episodeCount, type Drama } from "./data";
import { watchLabel, type Progress } from "./player/progress";

function watchTime(ms: number) {
  const date = new Date(ms);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const day = date.toDateString() === today.toDateString() ? "Today"
    : date.toDateString() === yesterday.toDateString() ? "Yesterday"
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${day}, ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

type RowProps = {
  drama: Drama;
  item?: Progress;
  updated: boolean;
  history?: boolean;
  alerts?: boolean;
  selected?: boolean;
  onClick: () => void;
};

export function DramaRow({ drama, item, updated, history, alerts, selected, onClick }: RowProps) {
  const editing = selected !== undefined;
  const Check = selected ? CheckCircleIcon : CircleIcon;
  return (
    <button className="drama-row" onClick={onClick}
      role={editing ? "checkbox" : undefined} aria-checked={selected}>
      {editing && <Check size={23} weight={selected ? "fill" : "regular"} />}
      <Cover drama={drama}>{history && updated && <Badge>New episodes</Badge>}</Cover>
      <div className="saved-info">
        <h3>{drama.title}</h3>
        <p className="position">
          {item && item.seconds < item.duration && <PlayIcon weight="fill" size={13} />}
          {watchLabel(item)}
        </p>
        {updated && !history && <Badge>New episodes</Badge>}
        <p className="caption">
          <span>{episodeCount(drama)}</span>
          {alerts ? !drama.ongoing && <span>Completed</span> : history && item
            ? <time dateTime={new Date(item.watchedAt).toISOString()}>{watchTime(item.watchedAt)}</time>
            : <span>{drama.views} views</span>}
        </p>
      </div>
    </button>
  );
}
