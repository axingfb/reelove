import { useSyncExternalStore } from "react";
import { appConfig } from "../app.config";
import {
  accountOrders, changeOrders, checkExpiry, currentOrders, currentProfile, socialVersion, subscribe,
} from "../auth/device";
import {
  addMonth, day, gifts, membership, partnerFor, paymentFailure, platform, restoredPlan, scenario, vip,
  type Method, type Order, type Product,
} from "./config";

export const useOrders = () => useSyncExternalStore(subscribe, currentOrders);
export function useMembership() {
  const orders = useOrders();
  // Re-evaluate when an active plan expires even though the receipt stays put.
  useSyncExternalStore(subscribe, currentProfile);
  return membership(orders);
}
export const isAdFree = () => membership(currentOrders()).active;

export function useSupporters(showId: string, baseline: number) {
  useSyncExternalStore(subscribe, socialVersion);
  return baseline + accountOrders().filter(orders => orders.some(order =>
    order.kind === "tip" && order.showId === showId &&
    (order.status === "Successful" || order.status === "Refunding"))).length;
}

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));
type Ref = Pick<Order, "owner" | "id">;
function revise({ owner, id }: Ref, transform: (current: Order) => Order) {
  return changeOrders(owner, orders => {
    const current = orders.find(order => order.id === id);
    if (!current) return orders;
    const next = transform(current);
    return next === current ? orders : orders.map(order => order === current ? next : order);
  })?.find(order => order.id === id);
}

export function createOrder(product: Product, method: Method) {
  const owner = currentProfile()?.id;
  const partner = product.kind === "tip" ? partnerFor(product.showId) : undefined;
  if (!owner || (product.kind === "tip" && !partner)) return;
  const createdAt = Date.now();
  const suffix = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  const id = ("SD-" + createdAt.toString(36) + "-" + suffix).toUpperCase();
  const offer = product.kind === "vip" ? vip : gifts[product.gift];
  const order: Order = {
    ...product, owner, id, method, partner, createdAt, status: "Processing",
    amount: offer.price, productName: offer.name, months: product.kind === "vip" ? vip.months : undefined,
  };
  return changeOrders(owner, orders => currentProfile()?.id === owner ? [order, ...orders] : orders)?.find(o => o.id === id);
}

export function cancelOrder(order: Order) {
  revise(order, item => item.status === "Processing" && !item.authorized ? { ...item, status: "Cancelled" } : item);
}

// Only a transition out of Processing can issue an entitlement. Resolve the
// start date from this owner's current receipts, even if results arrive late.
function settle({ owner, id }: Ref, result: NonNullable<Order["resolution"]>) {
  return changeOrders(owner, orders => {
    const order = orders.find(item => item.id === id);
    if (!order || order.status !== "Processing" || !order.authorized) return orders;
    const now = Date.now();
    const next: Order = { ...order, status: result, settleAt: undefined, resolution: undefined };
    if (result === "Successful") {
      next.paidAt = now;
      if (order.kind === "vip") {
        const plan = membership(orders, now);
        next.startsAt = plan.startsAt;
        next.expiresAt = addMonth(plan.startsAt, order.months);
      }
    } else if (result === "Failed") next.failure = order.failure ?? paymentFailure;
    return orders.map(item => item === order ? next : item);
  })?.find(order => order.id === id);
}

let attempted = false;
export function giftBalance(orders: readonly Order[]) {
  if (scenario.payment === "insufficient" && !attempted) return 0;
  const spent = orders.reduce((sum, order) =>
    order.kind === "tip" && order.status === "Successful" ? sum + order.amount : sum, 0);
  return Math.max(0, appConfig.seriesInteractions.giftBalance - spent);
}
export async function authorizeOrder(order: Order) {
  // The error scenario affects the first attempt. A deliberate retry can succeed.
  const mode = attempted ? "success" : scenario.payment;
  const manual = mode === "processing";
  const insufficient = order.kind === "tip" && order.amount > giftBalance(currentOrders());
  const result = mode === "failed" || insufficient ? "Failed" : mode === "cancelled" ? "Cancelled" : "Successful";
  const delay = mode === "late" ? appConfig.payment.lateMs : appConfig.payment.authorizationMs;
  const accepted = revise(order, item => {
    if (item.status !== "Processing" || item.authorized) return item;
    attempted = true;
    return { ...item, authorized: true, settleAt: manual ? undefined : Date.now() + delay,
      failure: insufficient ? "Insufficient balance. Add funds or choose another payment method." : undefined,
      resolution: manual ? undefined : result };
  });
  if (!accepted?.authorized || accepted.status !== "Processing") return accepted;
  await wait(appConfig.payment.authorizationMs);
  if (!accepted.settleAt || mode === "late") return revise(order, item => item);
  const updated = settle(accepted, accepted.resolution ?? result);
  if (mode === "duplicate") settle(accepted, result);
  return updated;
}

export async function refreshOrder(id: string) {
  const order = currentOrders().find(item => item.id === id);
  if (!order) return;
  await wait(appConfig.payment.refreshMs);
  if (order.status === "Processing") {
    settle(order, order.resolution ?? (scenario.refreshFails ? "Failed" : "Successful"));
  } else if (order.status === "Refunding") {
    changeOrders(order.owner, orders => {
      const target = orders.find(item => item.id === id && item.status === "Refunding");
      if (!target) return orders;
      const now = Date.now();
      const replacements = new Map<string, Order>();
      replacements.set(id, { ...target, status: "Refunded", refundedAt: now, refundAmount: target.amount });
      // The sample refund removes an unused month. If another extension was
      // bought while it was pending, give that month its full term without a gap.
      if (target.kind === "vip" && target.startsAt && target.expiresAt) {
        let start = Math.max(now, target.startsAt);
        let boundary = target.expiresAt;
        const extensions = orders.filter(item => item.kind === "vip" && item.status === "Successful")
          .sort((a, b) => (a.startsAt ?? 0) - (b.startsAt ?? 0));
        for (const next of extensions) {
          if (next.startsAt !== boundary || !next.expiresAt) continue;
          const expiresAt = addMonth(start, next.months);
          replacements.set(next.id, { ...next, startsAt: start, expiresAt });
          boundary = next.expiresAt;
          start = expiresAt;
        }
      }
      return orders.map(item => replacements.get(item.id) ?? item);
    });
  }
}

export async function restorePurchases(): Promise<"success" | "empty" | "failed"> {
  const owner = currentProfile()?.id;
  await wait(appConfig.payment.authorizationMs);
  if (!owner || scenario.restore === "failed") return "failed";
  if (scenario.restore === "empty") return "empty";
  const orders = changeOrders(owner, existing => {
    const id = "SD-RESTORE-" + owner;
    if (scenario.restore !== "success" || membership(existing).active || existing.some(item => item.id === id)) return existing;
    const startsAt = Date.now() - day;
    const receipt: Order = {
      id, owner, kind: "vip", ...restoredPlan, status: "Successful",
      method: platform === "ios" ? "Apple In-App Purchase" : "Google Play",
      createdAt: startsAt - 15_000, paidAt: startsAt, startsAt, expiresAt: addMonth(startsAt),
    };
    return [...existing, receipt].sort((a, b) => b.createdAt - a.createdAt);
  });
  return orders && membership(orders).active ? "success" : "empty";
}

// Resume confirmed payments across reloads and background tabs. This service
// never navigates or shows feedback on a different page or account.
export function watchPurchases() {
  let timer: number | undefined;
  let revision = -1;
  function check() {
    for (const orders of accountOrders()) {
      for (const order of orders) {
        if (order.settleAt && order.settleAt <= Date.now() && order.resolution) settle(order, order.resolution);
      }
    }
    checkExpiry();
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    let next = Infinity;
    const now = Date.now();
    for (const orders of accountOrders()) {
      const { expiresAt } = membership(orders, now);
      if (expiresAt && expiresAt > now) next = Math.min(next, expiresAt);
      for (const order of orders) if (order.settleAt) next = Math.min(next, order.settleAt);
    }
    if (isFinite(next)) timer = window.setTimeout(check, Math.min(Math.max(0, next - now), 2_000_000_000));
  }
  const unsubscribe = subscribe(() => {
    if (revision === socialVersion()) return;
    revision = socialVersion();
    schedule();
  });
  check();
  window.addEventListener("pageshow", check);
  return () => {
    window.removeEventListener("pageshow", check);
    clearTimeout(timer);
    unsubscribe();
  };
}
