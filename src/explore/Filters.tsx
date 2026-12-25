import { useState } from "react";
import { XIcon } from "@phosphor-icons/react";
import { genres } from "../data";
import { useHub } from "../hub/Hub";
import { BottomSheet } from "../player/EpisodeSheet";

const statuses = ["All", "Ongoing", "Completed"] as const;
type Filters = { genre: string; status: typeof statuses[number] };
export const allFilters: Filters = { genre: "All", status: "All" };

export function FilterSheet({ initial, apply }: { initial: Filters; apply: (value: Filters) => void }) {
  const { back } = useHub();
  const [draft, setDraft] = useState(initial);
  return (
    <BottomSheet label="Filters" className="explore-sheet filter-sheet" onClose={back}>
      <h2>Filters</h2>
      <button className="sheet-close" aria-label="Close filters" onClick={back}><XIcon size={21} /></button>
      <div className="sheet-scroll">
        <h3>Genres</h3>
        <div className="filter-options" role="group" aria-label="Genres">
          {genres.map(genre =>
            <button key={genre} aria-pressed={draft.genre === genre} onClick={() => setDraft({ ...draft, genre })}>
              {genre}
            </button>)}
        </div>
        <h3>Status</h3>
        <div className="filter-options" role="group" aria-label="Status">
          {statuses.map(status =>
            <button key={status} aria-pressed={draft.status === status} onClick={() => setDraft({ ...draft, status })}>
              {status}
            </button>)}
        </div>
      </div>
      <footer>
        <button onClick={() => setDraft(allFilters)}>Reset</button>
        <button onClick={() => { apply(draft); back(); }}>Apply</button>
      </footer>
    </BottomSheet>
  );
}
