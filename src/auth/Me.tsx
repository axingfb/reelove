import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import {
  BellIcon, CaretLeftIcon, CaretRightIcon, CloudCheckIcon, CopySimpleIcon, UserIcon, XCircleIcon,
} from "@phosphor-icons/react";
import { IconButton, ListRow, PageHeader } from "../components";
import { BottomSheet } from "../player/EpisodeSheet";
import { VipCard } from "../VipCard";
import { useAccount } from "./Account";
import type { Profile } from "./demo";
import { appConfig } from "../app.config";
import { navigationVersion } from "./device";
import { MyActivity, type ActivityPage } from "../social/MyActivity";
import { copyText } from "../social/shareLinks";
import { Following } from "../details/Actors";
import { Help, Inbox, Settings } from "../hub/screens";
import { useUnread } from "../support/model";
import { useHub } from "../hub/Hub";
import { useCommerce } from "../commerce/routes";
import "./me.css";

const { nicknameLimit } = appConfig.account;
const menu = [
  ["My comments", "My likes", "Following"],
  ["Purchases", "Help & feedback", "Settings"],
];
type Page = "Edit Profile";

function Avatar({ photo, name, vip }: { photo?: string | null; name?: string; vip?: boolean }) {
  const initial = name && Array.from(name.trim())[0];
  return (
    <span aria-hidden="true" className={vip ? "avatar vip-ring" : "avatar"}>
      {photo ? <img src={photo} alt="" /> : initial ? <span>{initial.toUpperCase()}</span> : <UserIcon weight="fill" />}
    </span>
  );
}

function UserId({ id, compact = false }: { id: string; compact?: boolean }) {
  const { notify } = useAccount();
  return (
    <button className="user-id" aria-label={`Copy User ID ${id}`}
      onClick={async () => notify(await copyText(id) ? "Copied" : "Couldn’t copy ID")}>
      {compact && "ID "}{id} <CopySimpleIcon size={15} />
    </button>
  );
}

// Store only a small square preview, never the original file or its metadata.
async function resizePhoto(file: File) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(size, 320);
    const context = canvas.getContext("2d");
    if (!context || !size) throw new Error("Invalid photo");
    context.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2,
      size, size, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

function AccountPage({ page, profile, close }: { page: Page; profile: Profile | null; close: () => void }) {
  const { saveProfile, notify } = useAccount();
  const [name, setName] = useState(profile?.name ?? "");
  const [avatar, setAvatar] = useState(profile?.avatar ?? null);
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const nickname = useRef<HTMLInputElement>(null);
  const dirty = name !== profile?.name || avatar !== profile?.avatar || loading;
  const canSave = !loading && name.trim() && (name.trim() !== profile?.name || avatar !== profile?.avatar);
  const prompt = "Discard changes?";

  function exit() {
    close();
    history.back();
  }

  // Keep a single navigation step for this page, including when browser Back
  // opens the discard prompt or dismisses a confirmation.
  const back = useEffectEvent(() => {
    if (!confirm && !dirty) return close();
    history.pushState({ ...history.state, accountPage: page }, "");
    setConfirm(!confirm);
  });
  useLayoutEffect(() => {
    content.current?.querySelector<HTMLButtonElement>(".page-header button")?.focus({ preventScroll: true });
    const field = nickname.current;
    const viewport = field?.closest(".profile-editor");
    const observer = new ResizeObserver(() => {
      if (field && field === document.activeElement) field.scrollIntoView({ block: "nearest" });
    });
    if (viewport) observer.observe(viewport);
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat) return;
      event.preventDefault();
      history.back();
    }
    window.addEventListener("popstate", back);
    window.addEventListener("keydown", escape);
    return () => {
      observer.disconnect();
      window.removeEventListener("popstate", back);
      window.removeEventListener("keydown", escape);
    };
  }, []);

  async function selectPhoto(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    input.value = "";
    setLoading(true);
    try {
      setAvatar(await resizePhoto(file));
    } catch {
      if (input.isConnected) notify("Couldn’t open this photo. Choose another image.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="account-page" ref={content} inert={confirm}>
        <PageHeader>
          <IconButton icon={CaretLeftIcon} weight="bold" size={23} label="Back"
            onClick={() => dirty ? setConfirm(true) : exit()} />
          <h2>{page}</h2>
        </PageHeader>
        {profile &&
          <>
            <div className="scroll profile-editor">
              <button className="change-photo" onClick={() => picker.current?.click()} disabled={loading}>
                <Avatar photo={avatar} name={name} vip={!!profile.expires} />
                {loading ? "Loading…" : "Change photo"}
              </button>
              <input hidden ref={picker} type="file" accept="image/*" aria-label="Select photo"
                onChange={event => void selectPhoto(event.currentTarget)} />
              <label htmlFor="nickname">Nickname</label>
              <div className="nickname-field">
                <input id="nickname" value={name} autoComplete="off" enterKeyHint="done" ref={nickname}
                  onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur(); }}
                  onChange={event => setName(Array.from(event.target.value).slice(0, nicknameLimit).join(""))} />
                {name && <button aria-label="Clear nickname" onClick={() => {
                  setName("");
                  nickname.current?.focus();
                }}><XCircleIcon weight="fill" size={18} /></button>}
                <span>{Array.from(name).length}/{nicknameLimit}</span>
              </div>
              <div className="profile-id">User ID<UserId id={profile.id} /></div>
            </div>
            <button className="save-profile" disabled={!canSave} onClick={() => {
              saveProfile({ name: name.trim(), avatar });
              exit();
            }}>Save</button>
          </>}
      </div>
      {confirm &&
        <BottomSheet label={prompt} className="account-confirm" onClose={() => setConfirm(false)}>
          <div className="sheet-scroll">
            <h2>{prompt}</h2>
            <div>
              <button onClick={() => setConfirm(false)}>Cancel</button>
              <button onClick={exit}>Discard</button>
            </div>
          </div>
        </BottomSheet>}
    </>
  );
}

export function Me({ explore }: { explore: () => void }) {
  const { push } = useHub();
  const unread = useUnread();
  const { membership, purchases } = useCommerce();
  const { profile, requestLogin } = useAccount();
  const [route, setRoute] = useState<{ page: Page | ActivityPage; session: number }>();
  const page = route?.session === navigationVersion() ? route.page : undefined;
  const trigger = useRef<HTMLElement>(null);
  function open(next: Page | ActivityPage) {
    if (document.activeElement instanceof HTMLElement) trigger.current = document.activeElement;
    function enter() {
      history.pushState({ ...history.state, accountPage: next }, "");
      setRoute({ page: next, session: navigationVersion() });
    }
    if (next === "My comments" && !profile) requestLogin(enter);
    else enter();
  }
  useLayoutEffect(() => {
    if (!page) trigger.current?.focus({ preventScroll: true });
  }, [page]);

  const login = () => requestLogin();
  const edit = profile ? () => open("Edit Profile") : login;
  function action(label: string) {
    if (label === "Following") return () => push(<Following />);
    if (label === "Help & feedback") return () => push(<Help />);
    if (label === "Settings") return () => push(<Settings />);
    if (label === "My comments" || label === "My likes") return () => open(label);
    if (label === "Purchases") return purchases;
  }

  return (
    <>
      <div className="scroll account" hidden={!!page}>
        <PageHeader>
          <button className="inbox-button" aria-label="Inbox" aria-description={unread ? "Unread messages" : undefined}
            onClick={() => push(<Inbox />)}>
            <BellIcon size={27} />{unread && <span className="inbox-dot" />}
          </button>
        </PageHeader>
        <div className="profile">
          <button aria-label={profile ? "Edit Profile" : "Log in from avatar"} onClick={edit}>
            <Avatar photo={profile?.avatar} name={profile?.name} vip={!!profile?.expires} />
          </button>
          <div className="profile-info">
            <h2>
              <button onClick={edit}>{profile?.name ?? "Guest"}</button>
              {profile?.expires && <span className="vip-badge">VIP</span>}
            </h2>
            {profile && <UserId id={profile.id} compact />}
          </div>
          {profile
            ? <span className="sync-status"><CloudCheckIcon size={17} />Synced</span>
            : <button className="me-login" onClick={login}>Log in</button>}
        </div>
        {!profile && <p className="device-hint">Your watch history and saved dramas are stored on this device.</p>}
        <VipCard expires={profile?.expires} onJoin={membership} />
        {menu.map(group =>
          <ul className="menu" key={group[0]}>
            {group.map(label => {
              const onClick = action(label);
              return onClick
                ? <ListRow key={label}><button onClick={onClick}>{label}<CaretRightIcon size={15} /></button></ListRow>
                : <ListRow key={label} label={label} />;
            })}
          </ul>
        )}
      </div>
      {page && (page === "My likes" || page === "My comments" ?
        <MyActivity page={page} close={() => setRoute(undefined)} explore={explore} /> :
        <AccountPage page={page} profile={profile} close={() => setRoute(undefined)} />)}
    </>
  );
}
