import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import { FilmSlateIcon } from "@phosphor-icons/react";
import { sessionVersion, subscribe } from "../auth/device";
import { DramaPage } from "../details/DramaPage";
import { Player } from "../ForYou";
import { useCovered } from "../hub/Hub";
import { progressFor, resumeEntry } from "../player/progress";
import { sharedContent } from "./shareLinks";

export function ShareLanding({ explore }: { explore: () => void }) {
  const [content] = useState(sharedContent);
  const start = content?.entry;
  const covered = useCovered(true);
  const session = useSyncExternalStore(subscribe, sessionVersion);
  // Snapshot the recipient's position before the shared episode starts writing
  // history. Never reuse this position after a change of account.
  const resumeFrom = useMemo(() => {
    if (!content?.entry || !progressFor(content.drama)) return;
    const entry = resumeEntry(content.entry.show);
    if (!entry.show.unavailable?.includes(entry.episode)) return entry;
  }, [content, session]);

  useLayoutEffect(() => {
    // Direct opens have no in-app history. Give the standalone player or
    // drama page one Back step, just like a tap in Explore.
    if (!history.state?.shareLanding) {
      history.pushState({ shareLanding: true, playerDepth: start ? 1 : 0 }, "");
    }
  }, [start]);

  useEffect(() => {
    if (start || covered) return; // Nested players and dialogs handle their own Back events.
    const back = () => explore();
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.repeat && !history.state?.login) history.back();
    }
    window.addEventListener("popstate", back);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("keydown", escape);
    };
  }, [start, covered, explore]);

  if (!content) return (
    <div className="share-unavailable">
      <FilmSlateIcon size={54} weight="duotone" />
      <h2>This content is unavailable</h2>
      <button onClick={() => history.back()}>Explore dramas</button>
    </div>
  );
  if (start) return <Player active start={start} resumeFrom={resumeFrom} onExit={explore} />;
  return <DramaPage drama={content.drama} />;
}
