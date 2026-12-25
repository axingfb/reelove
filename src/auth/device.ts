import { appConfig } from "../app.config";
import { formatDate, membership, sampleOrders, scenario, type Order } from "../commerce/config";
import { catalog, sharedRelease } from "../data";
import { demoAccounts, guestLibrary, type Library, type Profile, type Provider } from "./demo";
import { initialIdentities, loginOwner, type Identities, type Login } from "./identities";
export { accountKey } from "./identities";

type Member = { orders: Order[]; profile: Profile; library: Library; deletionRequested?: boolean };
export type DeviceSettings = { permission: "default" | "denied" | "granted"; cacheMB: number };
type Device = { signedOut?: boolean; guest: Library; members: Record<string, Member>; active: string | null; settings?: DeviceSettings; identities: Identities };

const url = new URL(location.href);
const params = url.searchParams;
const feedScene = scenario.demo?.startsWith("feed-") ? scenario.demo.slice(5)
  : !scenario.demo && !params.has("share") ? appConfig.recommendations.firstScreen : "auto";
const key = "shortdrama.device.v1";
// Scenario links always start from their fixtures and leave normal playback alone.
const preview = feedScene !== "auto" || ["regular", "vip", "expired", "guest"].includes(scenario.profile ?? "") ||
  ["demo", "sms", "auth", "permission", "episodes", "payment", "restore", "resolve"].some(name => params.has(name));
const permission = params.get("permission") ?? (params.get("demo") === "push" ? "granted" : "default");
const defaults: DeviceSettings = {
  permission: permission === "granted" || permission === "denied" ? permission : "default",
  cacheMB: 256,
};
function syncExpiry(account: Member) {
  const { active, expiresAt } = membership(account.orders);
  const expires = active && expiresAt ? formatDate(expiresAt) : undefined;
  if (expires === account.profile.expires) return false;
  // Entering or leaving an ad-free period starts both counters afresh.
  if (account.library.advertising) {
    account.library.advertising = { ...account.library.advertising, completed: 0, seen: [] };
  }
  account.profile = { ...account.profile, expires };
  return true;
}
function fresh(): Device {
  const members: Device["members"] = {};
  for (const [id, { profile, library }] of Object.entries(demoAccounts)) {
    if (library) {
      members[id] = { profile, library: structuredClone(library), orders: sampleOrders(profile.id, profile.expires) };
      syncExpiry(members[id]);
    }
  }
  if (params.get("demo") === "inbox-unavailable") {
    const vip = members.vip.library;
    vip.social = { ...vip.social, blocked: ["viewer-caloy"] };
  }
  const guest = guestLibrary(feedScene === "new" ? "empty" : feedScene === "updates" ? "updates" : scenario.demo);
  if (guest.history.length && (feedScene === "updates" || feedScene === "resume")) guest.history[0].sample = false;
  return {
    guest, members,
    identities: initialIdentities(Object.keys(members)),
    active: scenario.profile === "regular" ? "returning" :
      scenario.profile === "vip" || scenario.profile === "expired" || scenario.demo?.startsWith("comment-") ||
      scenario.demo?.startsWith("refund-") ? "vip" : preview ? null : appConfig.account.defaultMember,
  };
}

function decode(value: string | null): Device {
  if (value) {
    try {
      const saved: Device = JSON.parse(value, (name, item) => name === "drama" ? catalog[item] : item);
      if (saved.guest && saved.members && (!saved.active || saved.members[saved.active])) {
        saved.identities ??= initialIdentities(Object.keys(saved.members));
        for (const member of Object.values(saved.members)) {
          member.orders ??= sampleOrders(member.profile.id, member.profile.expires);
          syncExpiry(member);
        }
        if (!saved.active && !saved.signedOut && saved.members[appConfig.account.defaultMember]) {
          saved.active = appConfig.account.defaultMember;
        }
        return saved;
      }
    } catch { /* An unreadable local demo can be seeded again. */ }
  }
  return fresh();
}

let storage: Storage | undefined;
let snapshot: string | null = null;
try {
  if (params.get("reset") === "1") localStorage.removeItem(key);
  if (!preview) {
    snapshot = localStorage.getItem(key);
    // Read the recipient's own progress, but keep the sample 13th episode
    // out of the normal 12-episode library.
    if (!sharedRelease) storage = localStorage;
  }
} catch { storage = undefined; }
if (params.get("reset") === "1") {
  params.delete("reset");
  history.replaceState(history.state, "", url);
}

let device = decode(snapshot);
let session = 0;
let navigation = 0;
let socialRevision = 0;
const listeners = new Set<() => void>();
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const sessionVersion = () => session;
// A login initiated by the player changes ownership without
// discarding the screen that requested it.
export const navigationVersion = () => navigation;
export const socialVersion = () => socialRevision;
export const participants = () => [
  { profile: null, social: device.guest.social, seriesViews: device.guest.seriesViews },
  ...Object.values(device.members).map(account => ({ profile: account.profile, social: account.library.social, seriesViews: account.library.seriesViews })),
];
function member() {
  return device.active ? device.members[device.active] : null;
}
export const currentProfile = () => member()?.profile ?? null;
export const currentLibrary = () => member()?.library ?? device.guest;
export const deviceSettings = () => device.settings ?? defaults;
export function updateDeviceSettings(changes: Partial<DeviceSettings>) {
  device.settings = { ...deviceSettings(), ...changes };
  commit();
}

function publish() {
  for (const listener of listeners) listener();
}

// A second tab can reset the device or claim the guest library. Never write
// an older tab's player state back over the newer snapshot.
function refresh() {
  if (!storage) return false;
  const latest = storage.getItem(key);
  if (latest === snapshot) return false;
  snapshot = latest;
  const next = decode(latest);
  if (!latest || device.active !== next.active) {
    session++;
    navigation++;
  }
  socialRevision++;
  device = next;
  publish();
  return true;
}
if (storage) {
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) refresh();
  });
  window.addEventListener("pageshow", () => refresh());
}

function commit() {
  if (storage) {
    try {
      if (refresh()) return;
      // One atomic write includes both sides of a transfer. Store only catalog IDs.
      const json = JSON.stringify(device, (name, item) => name === "drama" ? item.id : item);
      storage.setItem(key, json);
      snapshot = json;
    } catch { storage = undefined; } // Storage disabled or full: keep the live demo usable.
  }
  publish();
}

export function updateLibrary(changes: Partial<Library>) {
  if (changes.social) socialRevision++;
  Object.assign(currentLibrary(), changes);
  commit();
}

const noLogins: Login[] = [];
export const currentLogins = () => device.active ? device.identities[device.active] : noLogins;

export function providerChoice(provider: Provider, linking: boolean) {
  const connected = Object.values(device.identities).flat().filter(item => item.method === provider)
    .sort((a, b) => (b.linkedAt ?? 0) - (a.linkedAt ?? 0));
  // Offer a free identity for linking and the last linked identity for login.
  const alternate = linking ? connected.some(item => item.key === provider) :
    !!connected.length && connected[0].key !== provider;
  return { alternate, canSwitch: linking || connected.length > 1 };
}

export function linkLogin(login: Login, expectedSession: number) {
  refresh();
  if (!device.active || session !== expectedSession) return "stale";
  const owner = loginOwner(device.identities, login);
  if (owner && owner !== device.active) return "conflict";
  if (currentLogins().some(item => item.method === login.method)) return "stale";
  device.identities[device.active] = [...currentLogins(), { ...login, linkedAt: Date.now() }];
  commit();
  return "linked";
}

export function unlinkLogin(login: Login, expectedSession: number) {
  refresh();
  if (!device.active || session !== expectedSession) return false;
  const remaining = currentLogins().filter(item => item.key !== login.key);
  if (!remaining.length || remaining.length === currentLogins().length) return false;
  device.identities[device.active] = remaining;
  commit();
  return true;
}

export const deletionRequested = () => !!member()?.deletionRequested;
export function requestDeletion(expectedSession: number) {
  refresh();
  const account = member();
  if (!account || session !== expectedSession) return;
  account.deletionRequested = true;
  commit();
}

export function signIn(login: Login, expectedSession: number, preservePlayback = false) {
  refresh();
  if (device.active || expectedSession !== session) return false;
  const id = loginOwner(device.identities, login) ?? "viewer-" + Object.keys(device.members).length;
  device.identities[id] ??= [login];
  const method = device.identities[id].find(item => item.key === login.key);
  if (method && login.masked) method.masked = login.masked;
  // The account's existence is permanent, independent of the current history
  // or saves. Never rebuild the watched/completed episode sets during transfer.
  if (!device.members[id]) {
    const localId = String(100000000 + Object.keys(device.members).length);
    const profile = demoAccounts[id]?.profile ?? { id: localId, name: "Viewer " + localId, avatar: null };
    // Support tickets, message read state and switches stay with the guest.
    // History, saves, social interactions and preferences transfer exactly once.
    const { support, preferences, ...library } = device.guest;
    device.members[id] = { profile, library, orders: [] };
    device.guest = { history: [], saved: [], support, preferences };
  }
  device.signedOut = false;
  device.active = id;
  session++;
  if (!preservePlayback) navigation++;
  socialRevision++;
  commit();
  return device.active === id;
}

export function signOut() {
  device.signedOut = true;
  device.active = null;
  session++;
  navigation++;
  socialRevision++;
  commit();
}

export function updateProfile(patch: Pick<Profile, "name" | "avatar">) {
  const account = member();
  if (!account) return;
  account.profile = { ...account.profile, ...patch };
  socialRevision++;
  commit();
}


const noOrders: Order[] = [];
export const currentOrders = () => member()?.orders ?? noOrders;
export const accountOrders = () => Object.values(device.members).map(account => account.orders);

// A provider callback may arrive after logout. Always look up the original
// owner again inside the latest snapshot, never grant to the current viewer.
export function changeOrders(owner: string, change: (orders: Order[]) => Order[]) {
  refresh();
  const account = Object.values(device.members).find(item => item.profile.id === owner);
  if (!account) return;
  const next = change(account.orders);
  if (next !== account.orders) {
    account.orders = next;
    syncExpiry(account);
    socialRevision++;
    commit();
  }
  return account.orders;
}

export function checkExpiry() {
  let changed = false;
  for (const account of Object.values(device.members)) {
    if (syncExpiry(account)) changed = true;
  }
  if (changed) {
    socialRevision++;
    commit();
  }
}
