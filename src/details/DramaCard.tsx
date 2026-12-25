import type { ReactNode } from "react";
import { FireIcon } from "@phosphor-icons/react";
import { Badge, Cover } from "../components";
import { episodeCount, type Drama } from "../data";
import "./drama-card.css";

type Props = { drama: Drama; onClick: () => void; explore?: boolean; children?: ReactNode };

export function DramaCard({ drama, onClick, explore, children }: Props) {
  return (
    <button className="drama-card" onClick={onClick}>
      <Cover drama={drama}>
        {children}
        {drama.ongoing && <Badge>Ongoing</Badge>}
        {!explore && <span className="card-views" aria-label={drama.views + " views"}>
          <FireIcon size={13} weight="fill" />{drama.views}
        </span>}
      </Cover>
      <span className="cover-title">{drama.title}</span>
      <span className="caption">
        {explore && <span>{drama.genre}</span>}<span>{episodeCount(drama)}</span>
      </span>
    </button>
  );
}
