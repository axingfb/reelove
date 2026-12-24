import { platform } from "../commerce/config";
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
const defaults: Preferences = {
  speed: 1, warnOnMobile: true, language: "English",
  episodes: params.get("episodes") !== "off", replies: true, system: true,
};
export const isApp = platform !== "h5";
export const mobileNetwork = params.get("network") === "mobile";

export const preferences = () => currentLibrary().preferences ?? defaults;
export const usePreferences = () => useSyncExternalStore(subscribe, preferences);
export function setPreference<K extends keyof Preferences>(name: K, value: Preferences[K]) {
  updateLibrary({ preferences: { ...preferences(), [name]: value } });
}

export const usePermission = () => useSyncExternalStore(subscribe, deviceSettings).permission;
export const setPermission = (permission: DeviceSettings["permission"]) => updateDeviceSettings({ permission });
