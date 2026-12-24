import { useEffect, useEffectEvent, useRef, useState } from "react";

export type Layer = "player" | "fullscreen" | "episodes" | "speed" | "comments" | "share" | "gift";

export function useLayers(onDismiss: (layer: Layer) => void, startInPlayer = false) {
  const host = useRef<HTMLDivElement>(null);
  const [layers, setLayers] = useState<Layer[]>(startInPlayer ? ["player"] : []);
  const top = layers.at(-1);
  const expanded = layers.includes("fullscreen");
  const dedicated = layers.includes("player");

  // Keep the preview URL (including readmode and any demo) unchanged. A player
  // opened in fullscreen sits below that layer so Back always exits it first.
  function open(layer: Layer) {
    if (layers.includes(layer)) return;
    if (layer === "gift" && top === "episodes") {
      // One sheet, one Back step. Preserve the pause state captured by Episodes.
      setLayers([...layers.slice(0, -1), layer]);
      return;
    }
    if (layer === "comments" && top === "fullscreen") {
      // Comments replace the fullscreen history step. Closing them must
      // return to the portrait player, including with inline fullscreen.
      setLayers([...layers.slice(0, -1), layer]);
      if (document.fullscreenElement === host.current) void document.exitFullscreen().catch(() => {});
      return;
    }
    history.pushState({ ...history.state, playerDepth: layers.length + 1 }, "");
    setLayers(layer === "player" ? [layer, ...layers] : [...layers, layer]);
    if (layer === "fullscreen") {
      // CSS also handles blocked fullscreen requests and iOS inline playback.
      host.current?.requestFullscreen?.().catch(() => {});
    }
  }

  function back() {
    if (top) history.back();
  }

  const pop = useEffectEvent((event: PopStateEvent) => {
    // Login and comment dialogs keep the underlying player's history depth.
    // Their Back event must not also dismiss the comments or the episode.
    if (!top || event.state?.playerDepth >= layers.length) return;
    if (top === "fullscreen" && document.fullscreenElement === host.current) {
      void document.exitFullscreen().catch(() => {});
    }
    setLayers(layers.slice(0, -1));
    onDismiss(top);
  });
  const escape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || !top || event.repeat || history.state?.login || history.state?.commentDialog) return;
    if (top === "fullscreen" && document.fullscreenElement) return;
    event.preventDefault();
    back();
  });
  const exited = useEffectEvent(() => {
    if (expanded && !document.fullscreenElement) back();
  });
  useEffect(() => {
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", escape);
    document.addEventListener("fullscreenchange", exited);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", escape);
      document.removeEventListener("fullscreenchange", exited);
    };
  }, []);

  return { host, dedicated, expanded, top, open, back };
}
