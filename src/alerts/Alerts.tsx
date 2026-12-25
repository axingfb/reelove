import { useEffect, useState, useSyncExternalStore } from "react";
import { XIcon } from "@phosphor-icons/react";
import { sessionVersion, subscribe } from "../auth/device";
import { Cover, IconButton } from "../components";
import { catalog } from "../data";
import { HubPage, Switch, useHub } from "../hub/Hub";
import { setPermission, usePermission, usePreferences } from "../hub/preferences";
import { showFor } from "../player/config";
import { savedDramas } from "../player/progress";
import "./alerts.css";

export function PermissionSettings() {
  const permission = usePermission();
  return (
    <HubPage title="Notification access">
      <div className="alert-preferences">
        <Switch label="Allow notifications" checked={permission === "granted"}
          change={allowed => setPermission(allowed ? "granted" : "denied")} />
      </div>
      <p className="permission-summary">This setting applies to ShortDrama on this device.</p>
    </HubPage>
  );
}

// The preview represents one release event. Toggling the switch or granting
// permission after that event must not retroactively deliver it.
export function PushNotice() {
  const { play } = useHub();
  const { episodes } = usePreferences();
  const permission = usePermission();
  const drama = catalog[new URLSearchParams(location.search).get("drama") ?? "vow"] ?? catalog.vow;
  const item = useSyncExternalStore(subscribe, savedDramas).find(alert => alert.id === drama.id);
  const eligible = episodes && permission === "granted" && item && item.released < drama.episodes;
  const [delivery, setDelivery] = useState(() =>
    new URLSearchParams(location.search).get("demo") === "push" && eligible && item
      ? { session: sessionVersion(), first: item.released + 1 } : null);
  useEffect(() => {
    if (!eligible) setDelivery(null);
  }, [eligible]);
  if (!delivery || !eligible || delivery.session !== sessionVersion()) return null;
  return (
    <div className="episode-push" role="status">
      <button className="open-push" onClick={() => {
        setDelivery(null);
        play({ show: showFor(drama), episode: delivery.first, seconds: 0 });
      }}>
        <Cover drama={drama} />
        <span>
          <strong>{drama.title}</strong>
          Episodes {delivery.first}–{drama.episodes} are now available. Watch now!
        </span>
      </button>
      <IconButton icon={XIcon} size={17} label="Dismiss notification" onClick={() => setDelivery(null)} />
    </div>
  );
}
