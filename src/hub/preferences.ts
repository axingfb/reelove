import { platform } from "../commerce/config";
import { appConfig } from "../app.config";
import { useSyncExternalStore } from "react";
import { currentLibrary, deviceSettings, subscribe, updateDeviceSettings, updateLibrary, type DeviceSettings } from "../auth/device";

export type Preferences = {
  speed: number;
  warnOnMobile: boolean;
  language: "English" | "Filipino";
  episodes: boolean;
  replies: boolean;
  system: boolean;
};

const params = new URLSearchParams(location.search);
const { preferences: initial, player } = appConfig;
const defaults: Preferences = {
  ...initial,
  speed: player.defaultSpeed,
  language: initial.language === "Filipino" ? "Filipino" : "English",
  episodes: params.has("episodes") ? params.get("episodes") !== "off" : initial.episodes,
};
export const isApp = platform !== "h5";
export const mobileNetwork = params.get("network") === "mobile";

// Store only explicit choices. Changing notifications must not freeze the
// configured playback speed, and a removed speed cannot stay selected.
const overrides = () => currentLibrary().preferences;
function resolved(values?: Partial<Preferences>): Preferences {
  if (!values) return defaults;
  const speed = values.speed && player.speeds.includes(values.speed) ? values.speed : defaults.speed;
  return { ...defaults, ...values, speed };
}
export const preferences = () => resolved(overrides());
export const usePreferences = () => resolved(useSyncExternalStore(subscribe, overrides));
export function setPreference<K extends keyof Preferences>(name: K, value: Preferences[K]) {
  updateLibrary({ preferences: { ...overrides(), [name]: value } });
}

export const usePermission = () => useSyncExternalStore(subscribe, deviceSettings).permission;
export const setPermission = (permission: DeviceSettings["permission"]) => updateDeviceSettings({ permission });
