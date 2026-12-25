import { appConfig } from "../app.config";

export const [vip] = appConfig.vip.plans;
export const { gifts } = appConfig;
export const { feeNote } = appConfig.payment;
export type GiftId = keyof typeof gifts;
export const giftIds = (Object.keys(gifts) as GiftId[]).sort((a, b) => gifts[a].order - gifts[b].order);
export const planDuration = (months: number = vip.months) => months + (months === 1 ? " month" : " months");
export const benefitSummary = new Intl.ListFormat("en", { style: "long" }).format(
  vip.benefits.map(({ title }, index) => index && !title.startsWith("VIP")
    ? title.charAt(0).toLowerCase() + title.slice(1) : title),
);

// Only listed titles have a receiving partner. Married by Mistake has none.
const partners: Record<string, string> = {
  vow: "Lantern House Studios", heiress: "Sunset Reel Productions", manila: "Harbor Light Pictures",
  summer: "Lantern House Studios", moon: "Harbor Light Pictures", bride: "Sunset Reel Productions",
  prince: "Lantern House Studios", air: "Harbor Light Pictures", wife: "Sunset Reel Productions",
};
export const partnerFor = (showId: string): string | undefined => partners[showId];

export type Product = { kind: "vip" } | { kind: "tip"; gift: GiftId; showId: string };
export type Method = "GCash" | "Maya" | "Apple In-App Purchase" | "Google Play";
export type Order = Product & {
  id: string;
  owner: string;
  amount: number;
  productName?: string;
  months?: number;
  method: Method;
  status: "Successful" | "Processing" | "Failed" | "Cancelled" | "Refunding" | "Refunded";
  partner?: string;
  createdAt: number;
  paidAt?: number;
  startsAt?: number;
  expiresAt?: number;
  failure?: string;
  refundRequestedAt?: number;
  refundedAt?: number;
  refundAmount?: number;
  refundDenied?: boolean;
  authorized?: boolean;
  settleAt?: number;
  resolution?: "Successful" | "Failed" | "Cancelled";
};

const params = new URLSearchParams(location.search);
const target = params.get("platform") ?? params.get("app");
export const platform = target === "android" ? "android" : target === "ios" || target === "1" ? "ios" : "h5";
export const scenario = {
  payment: params.get("payment") ?? "success", // processing, failed, insufficient (gifts), cancelled, duplicate, late
  refreshFails: params.get("resolve") === "failed",
  restore: params.get("restore"), // success, empty, failed
  demo: params.get("demo"),
  profile: params.get("profile") ?? (params.get("demo") === "ad-vip" ? "vip"
    : params.get("demo") === "ad-expired" ? "expired" : null),
  gift: giftIds.find(id => id === params.get("gift")) ?? "coffee",
};
export const formatDate = (ms: number) => new Date(ms).toLocaleDateString("en-US", {
  month: "short", day: "numeric", year: "numeric",
});
export const formatTime = (ms: number) => new Date(ms).toLocaleString("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
});

// Calendar months clamp to the last available day, including leap February.
export function addMonth(ms: number, months = 1) {
  const date = new Date(ms);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, last));
  return date.getTime();
}

export const day = 86_400_000;
export const paymentFailure = "The payment provider couldn’t confirm this payment.";

// Historical receipts predate the editable catalog. The original names,
// prices and terms belong to the saved orders, including restored purchases.
const oldReceipts = {
  vip: { productName: "Monthly VIP", amount: 99, months: 1 },
  coffee: { productName: "Coffee", amount: 19 },
  flowers: { productName: "Flowers", amount: 49 },
  crown: { productName: "Crown", amount: 99 },
};
export const restoredPlan = oldReceipts.vip;
export const orderName = (order: Order) => order.productName ??
  oldReceipts[order.kind === "vip" ? "vip" : order.gift].productName;

export function sampleOrders(owner: string, previousExpiry?: string): Order[] {
  if (!previousExpiry) return [];
  const now = Date.now();
  const expired = scenario.profile === "expired";
  const savedExpiry = Date.parse(previousExpiry + " 23:59:59");
  const end = expired ? now - 3 * day : savedExpiry > now ? savedExpiry : now + 3 * day;
  const start = addMonth(end, -1);
  const plan: Order = {
    id: "SD-812401", owner, kind: "vip", method: "Apple In-App Purchase", ...oldReceipts.vip,
    createdAt: start - 30_000, paidAt: start, startsAt: start, expiresAt: end, status: "Successful",
  };
  if (expired) return [plan];
  const tip = (id: string, gift: GiftId, showId: string, days: number, method: Method): Order => ({
    kind: "tip", owner, id: "SD-" + id, gift, showId, partner: partnerFor(showId),
    createdAt: now - days * day, method, ...oldReceipts[gift], status: "Successful",
  });
  const orders: Order[] = [
    plan,
    { ...tip("812402", "coffee", "summer", 7, "GCash"), status: "Cancelled" },
    { ...tip("812403", "flowers", "moon", 6, "Maya"), status: "Failed", failure: paymentFailure },
    { ...tip("812404", "crown", "bride", 5, "Google Play"), paidAt: now - 5 * day + 20_000,
      status: "Refunded", refundRequestedAt: now - 4 * day, refundedAt: now - 3 * day, refundAmount: oldReceipts.crown.amount },
    { ...tip("812405", "coffee", "manila", 4, "GCash"), paidAt: now - 4 * day + 30_000,
      refundRequestedAt: now - 2 * day, refundDenied: true },
    { ...tip("812406", "flowers", "heiress", 1, "Maya"), paidAt: now - day + 15_000 },
    { ...tip("812407", "crown", "moon", 0.4, "GCash"), status: "Processing", authorized: true },
  ];
  const createdAt = now - 40 * 60_000;
  const refund = { createdAt, paidAt: createdAt + 15_000, refundRequestedAt: now - 10 * 60_000, status: "Refunding" as const };
  if (scenario.demo === "refund-vip") {
    orders.push({ ...plan, id: "SD-812409", ...refund, startsAt: end, expiresAt: addMonth(end) });
  } else {
    orders.push({ ...tip("812408", "coffee", scenario.demo === "refund-tip" ? "vow" : "air", 0, "Maya"), ...refund });
  }
  return orders.sort((a, b) => b.createdAt - a.createdAt);
}

export function membership(orders: Order[], now = Date.now()) {
  const expiresAt = Math.max(0, ...orders.map(order =>
    order.kind === "vip" && (order.status === "Successful" || order.status === "Refunding")
      ? order.expiresAt ?? 0 : 0)) || undefined;
  const active = !!expiresAt && expiresAt > now;
  const startsAt = Math.max(now, expiresAt ?? 0);
  return { active, expired: !!expiresAt && !active, expiresAt, startsAt, nextExpiry: addMonth(startsAt, vip.months) };
}
