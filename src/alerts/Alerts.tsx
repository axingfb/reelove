import { useEffect, useState, useSyncExternalStore } from "react";
import { BellIcon, BellSlashIcon, XIcon } from "@phosphor-icons/react";
import type { Library } from "../auth/demo";
import { currentLibrary, sessionVersion, subscribe, updateLibrary } from "../auth/device";
import { Cover, IconButton, ListRow } from "../components";
import { catalog, type Drama } from "../data";
import { DramaRow } from "../DramaRow";
import { HubPage, Switch, useHub } from "../hub/Hub";
import { setPermission, setPreference, usePermission, usePreferences } from "../hub/preferences";
import { showFor } from "../player/config";
import { BottomSheet } from "../player/EpisodeSheet";
import { progressFor, resumeEntry, watchHistory } from "../player/progress";
import "./alerts.css";

type Subscription = NonNullable<Library["alerts"]>[number];
const empty: Subscription[] = [];
const subscriptions = () => currentLibrary().alerts ?? empty;

function remove(id: string) {
  updateLibrary({ alerts: subscriptions().filter(item => item.id !== id) });
}

function PermissionPrompt() {
  const { back } = useHub();
  function choose(allow: boolean) {
    setPermission(allow ? "granted" : "denied");
    back();
  }
  return (
    <BottomSheet className="account-confirm alert-prompt" label="Allow notifications?" onClose={back}>
      <div className="sheet-scroll">
        <h2>Allow ShortDrama to send you notifications?</h2>
        <p>Get notified when new episodes are available.</p>
        <div>
          <button onClick={() => choose(false)}>Don’t allow</button>
          <button onClick={() => choose(true)}>Allow</button>
        </div>
      </div>
    </BottomSheet>
  );
}

export function AlertButton({ drama }: { drama: Drama }) {
  const { push } = useHub();
  const permission = usePermission();
  const active = useSyncExternalStore(subscribe, subscriptions).some(item => item.id === drama.id);
  if (!drama.ongoing) return null;
  function toggle() {
    if (active) return remove(drama.id);
    const item = { id: drama.id, at: Date.now(), released: drama.episodes };
    updateLibrary({ alerts: [item, ...subscriptions()] });
    // Choosing not to receive pushes never rolls back the subscription.
    if (permission === "default") push(<PermissionPrompt />, { modal: true });
  }
  return (
    <button className="alert-button" aria-pressed={active} onClick={toggle}>
      {active ? <><BellIcon weight="fill" size={17} />Alerts on</> : "Notify me"}
    </button>
  );
}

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

// Resume the active episode, then fill gaps left by jumps in the episode grid.
// For a fully watched show, keep the existing player’s replay behavior.
function watchFrom(drama: Drama) {
  const show = showFor(drama);
  const item = progressFor(drama);
  if (item && item.seconds >= item.duration) {
    for (let episode = 1; episode <= drama.episodes; episode++) {
      if (!item.completed.includes(episode) && !drama.unavailable?.includes(episode)) {
        return { show, episode, seconds: 0 };
      }
    }
  }
  return resumeEntry(show);
}

export function Alerts() {
  const { push, play, explore } = useHub();
  const { episodes } = usePreferences();
  const permission = usePermission();
  const alerts = useSyncExternalStore(subscribe, subscriptions);
  useSyncExternalStore(subscribe, watchHistory);
  const [undo, setUndo] = useState<{ item: Subscription; session: number }>();
  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(undefined), 4500);
    return () => clearTimeout(timeout);
  }, [undo]);

  function restore() {
    setUndo(undefined);
    if (!undo || undo.session !== sessionVersion() || subscriptions().some(item => item.id === undo.item.id)) return;
    updateLibrary({ alerts: [undo.item, ...subscriptions()].sort((a, b) => b.at - a.at) });
  }
  return (
    <HubPage title="Episode alerts" className="alerts-page">
      <div className="alert-preferences">
        <Switch label="New episode notifications" checked={episodes} change={value => setPreference("episodes", value)} />
      </div>
      {permission !== "granted" &&
        <div className="permission-hint">
          <BellSlashIcon size={17} />
          <span>Device notifications are off.</span>
          <button onClick={() => push(<PermissionSettings />)}>Open Settings</button>
        </div>}
      {alerts.length ?
        <ul className="saved alert-list">
          {[...alerts].sort((a, b) => b.at - a.at).map(item => {
            const drama = catalog[item.id];
            return (
              <ListRow key={item.id}>
                <DramaRow alerts drama={drama} item={progressFor(drama)}
                  updated={!!drama.ongoing && item.released < drama.episodes}
                  onClick={() => { setUndo(undefined); play(watchFrom(drama)); }} />
                <IconButton label={`Remove alert for ${drama.title}`} icon={BellIcon} weight="fill" size={24}
                  onClick={() => {
                    setUndo({ item, session: sessionVersion() });
                    remove(item.id);
                  }} />
              </ListRow>
            );
          })}
        </ul> :
        <div className="saved-empty">
          <BellIcon size={56} weight="duotone" />
          <h2>No episode alerts yet</h2>
          <p>Turn on alerts to know when new episodes are released.</p>
          <button onClick={explore}>Explore dramas</button>
        </div>}
      {undo && undo.session === sessionVersion() &&
        <div role="status" className="saved-undo alert-undo">
          Episode alert removed
          <button onClick={restore}>Undo</button>
        </div>}
    </HubPage>
  );
}

// The preview represents one release event. Toggling the switch or granting
// permission after that event must not retroactively deliver it.
export function PushNotice() {
  const { play } = useHub();
  const { episodes } = usePreferences();
  const permission = usePermission();
  const drama = catalog.vow;
  const item = useSyncExternalStore(subscribe, subscriptions).find(alert => alert.id === drama.id);
  const eligible = episodes && permission === "granted" && drama.ongoing && item && item.released < drama.episodes;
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
