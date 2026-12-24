import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import { FilmSlateIcon, XIcon } from "@phosphor-icons/react";
import { Cover } from "../components";
import { episodeCount, timestamp } from "../data";
import { Details } from "../Explore";
import { Player } from "../ForYou";
import { sessionVersion, subscribe } from "../auth/device";
import { feed, type Entry } from "../player/config";
import { BottomSheet } from "../player/EpisodeSheet";
import { progressFor, resumeEntry } from "../player/progress";
import { copyText, sharedContent, shareURL, type ShareScope } from "./shareLinks";
import "./share.css";

function canShare(data: ShareData) {
  try {
    return typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare(data));
  } catch {
    return false;
  }
}

type ShareProps = {
  entry: Entry;
  previewTime?: number;
  finished: boolean;
  close: () => void;
  onShared: () => void;
};

export function ShareSheet({ entry, previewTime, finished, close, onShared }: ShareProps) {
  const { show, episode } = entry;
  const clip = feed.find(item => item.id === show.id && item.highlight.episode === episode)?.highlight;
  const highlight = clip && previewTime !== undefined && previewTime >= clip.start && previewTime < clip.end;
  const [scope, select] = useState<ShareScope>(finished ? "drama" : highlight ? "highlight" : "episode");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const ep = `Ep ${episode}`;
  const detail = scope === "drama" ? episodeCount(show) : scope === "highlight" && clip
    ? `${ep} · ${timestamp(clip.start)}–${timestamp(clip.end)}` : ep;
  const data = { title: `${show.title} · ${detail}`, url: shareURL(scope, entry) };

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 1800);
    return () => window.clearTimeout(timer);
  }, [message]);

  async function copy(parent: HTMLElement) {
    setBusy(true);
    const ok = await copyText(data.url, parent);
    setBusy(false);
    if (ok) onShared();
    setMessage(ok ? "Link copied" : "Couldn’t copy link. Try again.");
  }

  async function share(trigger: HTMLButtonElement) {
    setBusy(true);
    try {
      await navigator.share(data);
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") setMessage("Couldn’t share. Try copying the link.");
      return;
    } finally {
      setBusy(false);
    }
    onShared();
    // Android Back can dismiss this sheet before the system chooser resolves.
    if (trigger.isConnected) close();
  }

  function option(id: ShareScope, label: string) {
    return (
      <button disabled={busy} aria-pressed={scope === id} onClick={() => { select(id); setMessage(""); }}>
        {label}
      </button>
    );
  }

  return (
    <BottomSheet label="Share" className="share-sheet" onClose={close}>
      <div className="sheet-scroll">
        <div className="episode-details">
          <Cover drama={show} />
          <div>
            <h2>{show.title}</h2>
            <p>{detail}</p>
          </div>
          <button aria-label="Close share" onClick={close}><XIcon size={21} /></button>
        </div>
        <div className="share-options" role="group" aria-label="Share scope">
          {clip && option("highlight", "Highlight")}
          {option("episode", "Episode")}
          {option("drama", "Full drama")}
        </div>
        <div className="share-actions">
          <button disabled={busy} onClick={event => void copy(event.currentTarget.parentElement!)}>Copy link</button>
          {canShare(data) && <button disabled={busy} onClick={event => void share(event.currentTarget)}>Share via…</button>}
        </div>
      </div>
      {message && <div className="share-feedback" role="status">{message}</div>}
    </BottomSheet>
  );
}

export function ShareLanding({ explore }: { explore: () => void }) {
  const [content] = useState(sharedContent);
  const [start, setStart] = useState(content?.entry);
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
    // details sheet one Back step, just like a tap in Explore.
    if (!history.state?.shareLanding) {
      history.pushState({ shareLanding: true, playerDepth: start ? 1 : 0 }, "");
    }
  }, [start]);

  useEffect(() => {
    if (start) return; // Player owns Back, including its own sheets.
    const back = () => explore();
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.repeat) history.back();
    }
    window.addEventListener("popstate", back);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("keydown", escape);
    };
  }, [start, explore]);

  if (!content) return (
    <div className="share-unavailable">
      <FilmSlateIcon size={54} weight="duotone" />
      <h2>This content is unavailable</h2>
      <button onClick={() => history.back()}>Explore dramas</button>
    </div>
  );
  if (start) return <Player active start={start} resumeFrom={resumeFrom} onExit={explore} />;
  return (
    <div className="share-drama">
      <Cover drama={content.drama} />
      <Details drama={content.drama} close={() => history.back()} play={entry => {
        history.replaceState({ ...history.state, playerDepth: 1 }, "");
        setStart(entry);
      }} />
    </div>
  );
}
