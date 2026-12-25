import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CaretRightIcon, CheckIcon, UserMinusIcon } from "@phosphor-icons/react";
import { PermissionSettings } from "../alerts/Alerts";
import { useAccount } from "../auth/Account";
import { deviceSettings, participants, socialVersion, subscribe, updateDeviceSettings } from "../auth/device";
import { Management } from "../auth/Management";
import { speeds } from "../player/config";
import { BottomSheet } from "../player/EpisodeSheet";
import { deleteHistory, watchHistory } from "../player/progress";
import { Avatar } from "../social/Comments";
import { social, updateSocial } from "../social/reactions";
import { viewerProfile } from "../social/threads";
import { HubPage, Switch, useHub } from "./Hub";
import { About, policies, Reader } from "./Reader";
import { isApp, setPreference, usePermission, usePreferences } from "./preferences";
import "./settings.css";

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return <section className="settings-group">{title && <h3>{title}</h3>}<div>{children}</div></section>;
}

function Row({ label, value, open, action = false, disabled }: {
  label: string; value?: string; open: () => void; action?: boolean; disabled?: boolean;
}) {
  return <button className="settings-row" onClick={open} aria-label={label} aria-description={value} disabled={disabled}>
    {label}<span>{value}{!action && <CaretRightIcon size={15} />}</span>
  </button>;
}

function Options({ title, choices, selected, choose }: {
  title: string; choices: string[]; selected: string; choose: (value: string) => void;
}) {
  const { back } = useHub();
  return (
    <BottomSheet label={title} onClose={back} className="settings-sheet">
      <h2>{title}</h2>
      <div className="sheet-scroll" role="radiogroup" aria-label={title}>
        {choices.map(value =>
          <button key={value} role="radio" aria-checked={value === selected}
            onClick={() => { choose(value); back(); }}>
            {value}{value === selected && <CheckIcon weight="bold" size={19} />}
          </button>)}
      </div>
    </BottomSheet>
  );
}

function Confirm({ logout = false }: { logout?: boolean }) {
  const { back, leave } = useHub();
  const { logOut, notify } = useAccount();
  const title = logout ? "Log out?" : "Clear watch history?";
  function confirm() {
    if (logout) return leave(logOut);
    deleteHistory(watchHistory().map(item => item.drama.id));
    back();
    notify("Watch history cleared");
  }
  return (
    <BottomSheet className="account-confirm settings-confirm" label={title} onClose={back}>
      <div className="sheet-scroll">
        <h2>{title}</h2>
        {!logout && <p>This clears your viewing history and playback progress. Your saved dramas and notification preferences will stay.</p>}
        <div>
          <button onClick={back}>Cancel</button>
          <button onClick={confirm}>{logout ? "Log out" : "Clear"}</button>
        </div>
      </div>
    </BottomSheet>
  );
}

function ManageAccount() {
  const { requestLogin } = useAccount();
  const { push } = useHub();
  return <Row label="Account management" open={() => requestLogin(() => push(<Management />))} />;
}

function ClearData() {
  const { push } = useHub();
  const { notify } = useAccount();
  const { cacheMB } = useSyncExternalStore(subscribe, deviceSettings);
  const [clearing, setClearing] = useState(false);
  useEffect(() => {
    if (!clearing) return;
    const timer = setTimeout(() => {
      updateDeviceSettings({ cacheMB: 0 });
      setClearing(false);
      notify("Cache cleared");
    }, 750);
    return () => clearTimeout(timer);
  }, [clearing]);
  return <>
    <Row label="Clear watch history" action open={() => push(<Confirm />, { modal: true })} />
    {isApp && <Row label="Clear cache" value={clearing ? "Clearing…" : cacheMB + " MB"} disabled={clearing || !cacheMB}
      action open={() => setClearing(true)} />}
  </>;
}

function Privacy() {
  return (
    <HubPage title="Privacy settings">
      <article className="policy-reader privacy-intro">
        <section><h3>On this device</h3>
          <p>As a guest, your watch history, saved dramas, notification preferences and feedback stay on this device.</p></section>
        <section><h3>When you log in</h3>
          <p>A new account takes over your guest library and alerts. An existing account restores its own data. Guest feedback stays on this device.</p></section>
        <section><h3>Manage your data</h3>
          <p>Review your login methods or request account deletion in Account management. Clearing your watch history also resets playback positions.</p></section>
      </article>
      <Group><ManageAccount /><ClearData /></Group>
    </HubPage>
  );
}

function BlockedUsers() {
  useSyncExternalStore(subscribe, socialVersion);
  const { notify } = useAccount();
  const ids = social().blocked ?? [];
  const people = participants();
  return (
    <HubPage title="Blocked users">
      {!ids.length ? <div className="blocked-empty"><UserMinusIcon size={48} weight="duotone" />No blocked users</div> :
        <ul className="blocked-list">{ids.map(id => {
          const author = people.find(person => person.profile?.id === id)?.profile ?? viewerProfile(id.replace(/^viewer-/, ""));
          return <li key={id}>
            <Avatar author={author} /><strong>{author.name}</strong>
            <button onClick={() => {
              updateSocial({ blocked: ids.filter(other => other !== id) });
              notify("User unblocked");
            }}>Unblock</button>
          </li>;
        })}</ul>}
    </HubPage>
  );
}

export function Notifications() {
  const { push } = useHub();
  const permission = usePermission();
  const prefs = usePreferences();
  return (
    <HubPage title="Notifications">
      <Group title="Push notifications">
        <Switch label="New Episodes" checked={prefs.episodes} change={value => setPreference("episodes", value)} />
        <p className="episode-preference">Get notified when your saved series release new episodes.</p>
        <Switch label="Comment replies" checked={prefs.replies} change={value => setPreference("replies", value)} />
        <Switch label="System notifications" checked={prefs.system} change={value => setPreference("system", value)} />
      </Group>
      <Group title="On this device">
        <Row label="Notification access" value={{ granted: "Allowed", denied: "Denied", default: "Not requested" }[permission]}
          open={() => push(<PermissionSettings />)} />
      </Group>
    </HubPage>
  );
}

export function Settings() {
  const { profile } = useAccount();
  const { push } = useHub();
  const { speed, language, warnOnMobile } = usePreferences();
  const speedLabel = speed + "x";
  return (
    <HubPage title="Settings">
      <Group title="Account">
        <ManageAccount />
        <Row label="Blocked users" open={() => push(<BlockedUsers />)} />
      </Group>
      <Group title="Playback">
        <Row label="Default playback speed" value={speedLabel} open={() =>
          push(<Options title="Default playback speed" selected={speedLabel} choices={speeds.map(rate => rate + "x")}
            choose={value => setPreference("speed", parseFloat(value))} />, { modal: true })} />
        <Switch label="Mobile data warning" checked={warnOnMobile} change={value => setPreference("warnOnMobile", value)} />
      </Group>
      <Group title="Preferences">
        <Row label="Language" value={language} open={() =>
          push(<Options title="Language" selected={language} choices={["English", "Filipino"]}
            choose={value => setPreference("language", value === "English" ? "English" : "Filipino")} />, { modal: true })} />
        <Row label="Notifications" open={() => push(<Notifications />)} />
      </Group>
      <Group title="Privacy & data">
        <Row label="Privacy settings" open={() => push(<Privacy />)} />
        <ClearData />
      </Group>
      <Group title="About">
        {policies.map(title => <Row key={title} label={title} open={() => push(<Reader title={title} />)} />)}
        <Row label="About ShortDrama" open={() => push(<About />)} />
      </Group>
      {profile && <button className="log-out" onClick={() => push(<Confirm logout />, { modal: true })}>Log out</button>}
    </HubPage>
  );
}
