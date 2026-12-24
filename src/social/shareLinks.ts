import { catalog, type Drama } from "../data";
import { clipEntry, feed, showFor, type Entry } from "../player/config";

export type ShareScope = "highlight" | "episode" | "drama";

export function isShareLink() {
  return new URLSearchParams(location.search).has("share");
}

export function shareURL(scope: ShareScope, { show, episode }: Entry) {
  // Start from the current deployment path only. The recipient never inherits
  // the sender's preview options, credentials, playback time or account.
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set("share", scope);
  url.searchParams.set("drama", show.id);
  if (scope === "episode") url.searchParams.set("ep", String(episode));
  return url.href;
}

export function sharedContent(): { drama: Drama; entry?: Entry } | undefined {
  const params = new URLSearchParams(location.search);
  const id = params.get("drama");
  if (!id || !Object.hasOwn(catalog, id)) return;
  const drama = catalog[id];
  if (drama.episodes < 1) return;

  switch (params.get("share")) {
    case "drama":
      return { drama };
    case "highlight": {
      const clip = feed.find(item => item.id === id);
      if (!clip || clip.highlight.episode > drama.episodes || drama.unavailable?.includes(clip.highlight.episode)) return;
      return { drama, entry: clipEntry(clip) };
    }
    case "episode": {
      const value = params.get("ep");
      if (!value || !/^[1-9]\d*$/.test(value)) return;
      const episode = Number(value);
      if (episode > drama.episodes || drama.unavailable?.includes(episode)) return;
      return { drama, entry: { show: showFor(drama), episode, seconds: 0 } };
    }
  }
}

export async function copyText(text: string, parent: HTMLElement = document.body) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is unavailable on some local HTTP previews. Select the
    // text inside the active sheet so the fallback also works in fullscreen.
    if (!parent.isConnected) return false;
    const trigger = document.activeElement;
    const field = document.createElement("textarea");
    field.readOnly = true;
    field.value = text;
    field.style.cssText = "position:absolute;opacity:0;top:0;left:0";
    parent.append(field);
    try {
      field.select();
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    }
  }
}
