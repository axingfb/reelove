import { createRoot } from "react-dom/client";
import { Prototype } from "./Prototype";
import "./tokens.css";
import "./components.css";
import "./prototype.css";
import "./player/player.css";

// A hard refresh remounts the prototype without any of its open sheets.
// Do not treat their old history depth as the current player on Back.
if (history.state?.playerDepth || history.state?.login || history.state?.hub) history.replaceState({}, "");

createRoot(document.getElementById("root")!).render(<Prototype />);

// The prototype stays mounted, including during same-document history navigation.
let closeReview: (() => void) | undefined;
async function syncMode() {
  const reviewing = () => new URLSearchParams(location.search).get("readmode") === "2";
  if (!reviewing()) {
    closeReview?.();
    closeReview = undefined;
  } else if (!closeReview) {
    const { mountReview } = await import("./review");
    if (reviewing()) closeReview ??= mountReview();
  }
}

void syncMode();
window.addEventListener("popstate", syncMode);
