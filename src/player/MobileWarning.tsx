import { useEffect, useRef, useState } from "react";
import { PlayIcon } from "@phosphor-icons/react";
import { BottomSheet } from "./EpisodeSheet";
import { firstRecommendation } from "./recommendations";
import { type Entry } from "./config";

// The simulated mobile network never starts a decoder before consent.
// Standalone players already have a history entry. The feed needs its own
// step so Cancel can return to a paused poster with the tab bar available.
export function MobileWarning({ start, accept, onExit }: {
  start?: Entry; accept: () => void; onExit?: () => void;
}) {
  const [asking, setAsking] = useState(true);
  const proceed = useRef(false);
  const { show } = start ?? firstRecommendation();

  useEffect(() => {
    if (!asking) return;
    if (!start) history.pushState({ ...history.state, mobileWarning: true }, "");
    function dismiss() {
      if (start) return onExit?.();
      if (proceed.current) accept();
      else setAsking(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.repeat) history.back();
    }
    window.addEventListener("popstate", dismiss);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", dismiss);
      window.removeEventListener("keydown", escape);
    };
  }, [asking]);

  return (
    <>
      <div className={`player-host mobile-warning${start ? " dedicated" : ""}`}>
        <img src={`./art/posters/${show.id}.jpg`} alt={show.title} />
        {!asking && <button aria-label="Play" onClick={() => setAsking(true)}><PlayIcon size={54} weight="fill" /></button>}
      </div>
      {asking && <BottomSheet label="Use mobile data?" className="account-confirm settings-confirm" onClose={() => history.back()}>
        <div className="sheet-scroll">
          <h2>Use mobile data?</h2>
          <p>You’re on a mobile network. Streaming may use your data allowance.</p>
          <div>
            <button onClick={() => history.back()}>Cancel</button>
            <button onClick={() => {
              if (start) return accept();
              proceed.current = true;
              history.back();
            }}>Continue</button>
          </div>
        </div>
      </BottomSheet>}
    </>
  );
}
