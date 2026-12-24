import { lazy } from "react";

// Keep secondary pages out of the player bundle. Each group shares its styles.
const settings = () => import("./Settings");
const support = () => import("../support/Support");

export const Settings = lazy(() => settings().then(module => ({ default: module.Settings })));
export const Notifications = lazy(() => settings().then(module => ({ default: module.Notifications })));
export const Inbox = lazy(() => support().then(module => ({ default: module.Inbox })));
export const Help = lazy(() => support().then(module => ({ default: module.Help })));
export const FeedbackForm = lazy(() => support().then(module => ({ default: module.FeedbackForm })));
