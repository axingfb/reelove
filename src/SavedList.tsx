import { useSyncExternalStore } from "react";
import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { catalog } from "./data";
import { savedDramas, subscribe, toggleSaved } from "./player/progress";

export function useSavedList() {
  const saved = useSyncExternalStore(subscribe, savedDramas);
  return {
    ids: saved.map(item => item.id),
    hasUpdate: (id: string) => saved.some(item => item.id === id && item.released < catalog[id].episodes),
    toggle: toggleSaved,
  };
}

export function SaveButton({ id, count, player, notify, onRemove }: {
  id: string;
  count?: number;
  player?: boolean;
  notify?: (message: string) => void;
  onRemove?: (undo: () => void) => void;
}) {
  const { ids, toggle } = useSavedList();
  const saved = ids.includes(id);
  const total = count === undefined ? undefined : (count + Number(saved)).toLocaleString("en-US");
  return (
    <button className="icon-button save-button" aria-label={saved ? "Remove from My List" : "Save to My List"}
      aria-pressed={saved} aria-description={total && `${total} saves`} onClick={event => {
        const icon = event.currentTarget.querySelector("svg");
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          icon?.animate([{ scale: 1 }, { scale: .83 }, { scale: 1.14 }, { scale: 1 }], 260);
        }
        const undo = toggle(id);
        if (undo) onRemove?.(undo);
        notify?.(saved ? "Removed from My List" : "Saved to My List");
      }}>
      <BookmarkSimpleIcon weight={saved || player ? "fill" : "regular"} size={player ? "var(--action-icon)" : 25} />
      {total}
    </button>
  );
}
