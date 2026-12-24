import { useEffect, useState } from "react";
import {
  CaretLeftIcon, CheckCircleIcon, CircleIcon, ClockCounterClockwiseIcon, MinusCircleIcon,
} from "@phosphor-icons/react";
import { IconButton, ListRow, PageHeader } from "./components";
import type { Drama } from "./data";
import { DramaRow } from "./DramaRow";
import { useSavedList } from "./SavedList";
import { BottomSheet } from "./player/EpisodeSheet";
import type { Progress } from "./player/progress";
import "./watch-history.css";

type Props = {
  items: Progress[];
  onBack: () => void;
  onOpen: (drama: Drama) => void;
  onDelete: (ids: string[]) => void;
};

type EditStep = "edit" | "confirm";

export function WatchHistory({ items, onBack, onOpen, onDelete }: Props) {
  const { hasUpdate } = useSavedList();
  const [step, setStep] = useState<EditStep>();
  const [selected, setSelected] = useState<string[]>([]);
  const count = selected.length;
  const all = count > 0 && count === items.length;
  const confirming = step === "confirm" && count > 0;
  const SelectIcon = all ? CheckCircleIcon : count ? MinusCircleIcon : CircleIcon;

  function enter(next: EditStep) {
    history.pushState({ ...history.state, watchEdit: next }, "");
    setStep(next);
  }

  useEffect(() => {
    function restore(event: PopStateEvent) {
      setStep(event.state?.watchEdit);
      if (!event.state?.watchEdit) setSelected([]);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat || !history.state?.watchEdit) return;
      event.preventDefault();
      history.back();
    }
    window.addEventListener("popstate", restore);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("keydown", escape);
    };
  }, []);

  function toggle(id: string) {
    setSelected(ids => ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]);
  }

  function remove() {
    onDelete(selected);
    setSelected([]);
    setStep(undefined);
    // Leave both confirmation and selection in one step, keeping the list mounted.
    history.go(-2);
  }

  const title = all ? "Delete all watch history?" : count === 1 ? "Delete this entry?" : `Delete ${count} entries?`;

  return (
    <>
      <div className="watch-history" inert={confirming}>
        <PageHeader>
          <IconButton icon={CaretLeftIcon} label="Back" weight="bold" size={23}
            onClick={step ? () => history.back() : onBack} />
          <h2>Watch History</h2>
          <button className="history-edit" disabled={!items.length}
            onClick={() => step ? history.back() : enter("edit")}>
            {step ? "Done" : "Edit"}
          </button>
        </PageHeader>
        {items.length ?
          <div className="scroll history-scroll">
            <ul className="saved history-rows">
              {items.map(item => {
                const { drama } = item;
                return (
                  <ListRow key={drama.id}>
                    <DramaRow drama={drama} item={item} history updated={hasUpdate(drama.id)}
                      selected={step ? selected.includes(drama.id) : undefined}
                      onClick={() => step ? toggle(drama.id) : onOpen(drama)} />
                  </ListRow>
                );
              })}
            </ul>
          </div> :
          <div className="history-empty" role="status">
            <ClockCounterClockwiseIcon size={52} weight="duotone" />
            No watch history yet
          </div>}
        {step && items.length > 0 &&
          <div className="history-actions">
            <button role="checkbox" aria-checked={count && !all ? "mixed" : all}
              onClick={() => setSelected(all ? [] : items.map(item => item.drama.id))}>
              <SelectIcon size={23} weight={count ? "fill" : "regular"} />Select all
            </button>
            <button className="history-delete" disabled={!count} onClick={() => enter("confirm")}>
              Delete ({count})
            </button>
          </div>}
      </div>
      {confirming &&
        <BottomSheet className="history-confirm" label={title} onClose={() => history.back()}>
          <div className="sheet-scroll">
            <h2>{title}</h2>
            <p>
              This will also clear your watch progress for {count === 1 ? "this drama" : "the selected dramas"}.
              {" "}Your saved dramas will stay in My List.
            </p>
            <div className="history-confirm-actions">
              <button onClick={() => history.back()}>Cancel</button>
              <button className="history-delete" onClick={remove}>Delete</button>
            </div>
          </div>
        </BottomSheet>}
    </>
  );
}
