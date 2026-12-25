import { useToast } from "../Toast";
import { useState } from "react";
import { episodeLabel } from "../details/series";
import { XIcon } from "@phosphor-icons/react";
import { sessionVersion } from "../auth/device";
import { Cover } from "../components";
import { episodeCount, timestamp } from "../data";
import { feed, type Entry } from "../player/config";
import { BottomSheet } from "../player/EpisodeSheet";
import { copyText, shareURL, type ShareScope } from "./shareLinks";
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
  finished?: boolean;
  initialScope?: ShareScope;
  close: () => void;
  onShared: (scope: ShareScope) => void;
};

export function ShareSheet({ entry, previewTime, finished, initialScope, close, onShared }: ShareProps) {
  const { show, episode } = entry;
  const clip = feed.find(item => item.id === show.id && item.highlight.episode === episode)?.highlight;
  const highlight = clip && previewTime !== undefined && previewTime >= clip.start && previewTime < clip.end;
  const [scope, select] = useState<ShareScope>(initialScope ?? (finished ? "drama" : highlight ? "highlight" : "episode"));
  const [busy, setBusy] = useState(false);
  const { toast, notify: setMessage } = useToast();
  const ep = episodeLabel(show, episode);
  const detail = scope === "drama" ? episodeCount(show) : scope === "highlight" && clip
    ? `${ep} · ${timestamp(clip.start)}–${timestamp(clip.end)}` : ep;
  const data = { title: `${show.title} · ${detail}`, url: shareURL(scope, entry) };


  async function copy(parent: HTMLElement) {
    const session = sessionVersion();
    setBusy(true);
    const ok = await copyText(data.url, parent);
    setBusy(false);
    if (session !== sessionVersion()) return;
    if (ok) onShared(scope);
    setMessage(ok ? "Link copied" : "Couldn’t copy link. Try again.");
  }

  async function share(trigger: HTMLButtonElement) {
    const session = sessionVersion();
    setBusy(true);
    try {
      await navigator.share(data);
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") setMessage("Couldn’t share. Try copying the link.");
      return;
    } finally {
      setBusy(false);
    }
    // Android Back can dismiss the sheet and allow an account switch before
    // the system chooser resolves. Never credit the next viewer's library.
    if (session !== sessionVersion()) return;
    onShared(scope);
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
    <BottomSheet feedback={toast} label="Share" className="share-sheet" onClose={close}>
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
    </BottomSheet>
  );
}
