import { PlayIcon } from "@phosphor-icons/react";
import { Badge, Cover } from "./components";
import type { Drama } from "./data";
import { seasonsFor } from "./details/series";
import type { Progress } from "./player/progress";

type RowProps = {
  drama: Drama;
  item?: Progress;
  updated: boolean;
  onClick: () => void;
};

export function DramaRow({ drama, item, updated, onClick }: RowProps) {
  const seasons = seasonsFor(drama);
  const latest = seasons[seasons.length - 1];
  function position(episode: number) {
    const season = seasons.find(s => episode <= s.end);
    return seasons.length > 1 && season
      ? `S${season.number} E${episode - season.start + 1}`
      : `Ep ${episode}`;
  }
  const finished = !latest.ongoing && item?.completed.length === latest.end;
  const status = latest.ongoing
    ? `Ongoing · Up to ${position(latest.end)}`
    : `Completed · ${seasons.length > 1 ? seasons.length + " seasons · " : ""}${latest.end} episodes`;

  return (
    <button className="drama-row" onClick={onClick}>
      <Cover drama={drama} />
      <div className="saved-info">
        <h3>{drama.title}</h3>
        <div className="saved-progress">
          <p className="position">
            {!item ? "Not started" : finished ? "Finished" :
              <><PlayIcon weight="fill" size={13} />{position(item.episode)}</>}
          </p>
          {updated && <Badge>New episodes</Badge>}
        </div>
        <p className="caption">{status.replace(/(\d+) (seasons|episodes)/g, "$1\u00a0$2")}</p>
      </div>
    </button>
  );
}
