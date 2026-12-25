import { useMemo, useSyncExternalStore } from "react";
import { currentLibrary, currentProfile, participants, subscribe, updateLibrary } from "../auth/device";
import { demoAccounts, type Profile } from "../auth/demo";
import { appConfig } from "../app.config";
import { formatDate, orderName, membership, type Order } from "../commerce/config";
import { useOrders } from "../commerce/model";
import { catalog } from "../data";
import { showFor } from "../player/config";
import { useMyComments } from "../social/community";
import { samples, viewerProfile } from "../social/threads";

export const issues = ["Playback", "Account", "Subscription", "Payment", "Comments", "Other"] as const;
export type Issue = typeof issues[number];
export type CommentContext = { showId: string; episode: number; commentId: string };
export type PurchaseContext = Pick<Order, "id" | "kind" | "amount" | "method" | "productName">;
export type Feedback = {
  id: string;
  issue: Issue;
  description: string;
  status: "Submitted" | "In review" | "Resolved";
  time: number;
  screenshots?: string[];
  email?: string;
  reply?: string;
  context?: CommentContext;
  purchase?: PurchaseContext;
};

// Only the current identity's read receipts and locally submitted tickets are saved.
export type SupportData = { since: number; read: string[]; submitted: Feedback[] };
type Notice = { id: string; time: number; title: string; text: string } & (
  | { type: "reply"; from: Profile; target: CommentContext; unavailable?: boolean; dramaThread?: boolean }
  | { type: "feedback"; ticket: Feedback }
  | { type: "system" | "account" }
  | { type: "vip" | "expiring" | "tip" | "refund"; orderId: string }
);

const preview = new URLSearchParams(location.search).get("demo");
const minute = 60_000;
const day = 1440 * minute;
const initial: SupportData = { since: Date.now(), read: ["welcome", "vip", "refund", "linked"], submitted: [] };
const support = () => currentLibrary().support ?? initial;

function examples(profile: Profile | null, now: number): Feedback[] {
  const vip = profile?.id === demoAccounts.vip.profile.id;
  if (profile && !vip && profile.id !== demoAccounts.returning.profile.id) return [];
  const title = vip ? "His Secret Bride" : profile ? "The Lost Prince" : "Borrowed Summer";
  return [
    { id: "recent", issue: "Playback", time: now - 33 * minute, status: "Submitted",
      description: `The sound cuts out at the start of episode 3 of ${title}. It comes back if I rewind.` },
    { id: "review", issue: vip ? "Subscription" : "Other", time: now - 10 * 60 * minute, status: "In review",
      description: vip ? "My VIP badge is missing from an older comment. Will it appear there too?"
        : `Can you add Filipino subtitles to ${title}?` },
    { id: "fixed", issue: "Playback", time: now - 2 * day, status: "Resolved",
      description: `The picture freezes halfway through episode 2 of ${title}, but I can still hear the dialogue.`,
      reply: `We replaced the video for episode 2 of ${title}. Please reopen the episode and try it again. Thank you for helping us find the problem.` },
  ];
}

export function useFeedback() {
  const data = useSyncExternalStore(subscribe, support);
  const profile = useSyncExternalStore(subscribe, currentProfile);
  return useMemo(() => [...data.submitted, ...examples(profile, data.since)], [data, profile]);
}

export function submitFeedback(ticket: Feedback) {
  const data = support();
  updateLibrary({ support: { ...data, submitted: [ticket, ...data.submitted] } });
}

export function markRead(ids: string[]) {
  const data = support();
  updateLibrary({ support: { ...data, read: Array.from(new Set([...data.read, ...ids])) } });
}

function notices(profile: Profile | null, now: number): Notice[] {
  const messages: Notice[] = [
    { id: "community", type: "system", time: now - 105 * minute, title: "A note about spoilers",
      text: "Give other viewers a chance to enjoy the twist. Keep big reveals in the comments for the episode where they happen.\n\nIf you’re discussing a later scene, start your comment with a spoiler warning and the episode number." },
    { id: "welcome", type: "system", time: now - 7 * day, title: "Welcome to ShortDrama",
      text: "You can watch every episode for free. Start with a scene in For You or browse the full collection in Explore.\n\nTap the bookmark on any drama to save it to My List. You’ll also find your recent watch history there." },
  ];
  if (!profile) return messages;
  const vip = profile.id === demoAccounts.vip.profile.id;
  if (!vip && profile.id !== demoAccounts.returning.profile.id) return messages;
  messages.push(
    { id: "profile", type: "account", time: now - 190 * minute, title: "Your profile was updated",
      text: "Your new nickname is now visible on your profile and comments. If you didn’t make this change, contact us through Help & feedback." },
    { id: "linked", type: "account", time: now - 5 * day, title: vip ? "Apple account linked" : "Facebook account linked",
      text: `Your ${vip ? "Apple" : "Facebook"} account was linked to ShortDrama. You can review your login methods in Settings under Account management.` },
  );
  return messages;
}

// Receipt IDs are also message keys. Re-reading a result never creates a new
// notice or changes its read state. Keep existing read keys for legacy samples.
function transactions(orders: Order[], since: number): Notice[] {
  const messages: Notice[] = [];
  const plan = membership(orders);
  for (const order of orders) {
    const { id: orderId, paidAt, refundedAt } = order;
    if (!paidAt) continue;
    if (order.kind === "vip" && order.expiresAt) {
      messages.push({
        id: orderId === "SD-812401" ? "vip" : "vip-" + orderId,
        type: "vip", orderId, time: paidAt, title: "VIP activated",
        text: `Your ${orderName(order)} purchase was successful. Membership through ${formatDate(order.expiresAt)}.`,
      });
      if (plan.active && order.expiresAt === plan.expiresAt && order.status === "Successful" &&
        (orderId === "SD-812401" || order.expiresAt - Date.now() <= appConfig.vip.expiryReminderDays * day)) {
        messages.push({ id: orderId === "SD-812401" ? "expires" : "expires-" + orderId,
          type: "expiring", orderId, time: Math.max(paidAt, since - 48 * minute), title: "VIP expires soon",
          text: `Your VIP ends on ${formatDate(order.expiresAt)}. Extend it to keep your benefits.` });
      }
    } else if (order.kind === "tip") {
      messages.push({ id: orderId === "SD-812406" ? "tip" : "tip-" + orderId, orderId,
        type: "tip", time: paidAt, title: "Tip sent",
        text: `You sent ${orderName(order)} to support ${catalog[order.showId].title}. Thank you!` });
    }
    if (refundedAt) {
      const sample = orderId === "SD-812404";
      messages.push({ id: sample ? "refund" : "refund-" + orderId, orderId, type: "refund",
        time: refundedAt, title: sample ? "Refund approved" : "Refund completed",
        text: `Your ₱${order.refundAmount} refund was sent to ${order.method}. Open your order for details.` });
    }
  }
  return messages;
}

function replies(profile: Profile, comments: ReturnType<typeof useMyComments>, now: number): Notice[] {
  const own = new Map(comments.map(item => [item.id, item]));
  const blocked = currentLibrary().social?.blocked ?? [];
  const messages: Notice[] = [];
  function add(id: string, from: Profile, target: CommentContext, text: string, time: number) {
    const original = own.get(target.commentId);
    const unavailable = !original || original.unavailable || blocked.includes(from.id);
    messages.push({ id, from, type: "reply", time, target, unavailable,
      dramaThread: original?.thread === target.showId + ":all",
      title: from.name + " replied to you", text: unavailable ? "This reply is unavailable." : text });
  }

  if (profile.id === demoAccounts.vip.profile.id) {
    const rows = samples({ show: showFor(catalog.vow), episode: 8, seconds: 0 }, "vow:8");
    const response = rows.find(item => item.id === "ax-response");
    const target = { showId: "vow", episode: 8, commentId: "ax-post" };
    if (response) add(response.id, response.author, target, response.text, now - 7 * minute);
    if (preview === "inbox-unavailable") {
      add("blocked", viewerProfile("caloy"), target, "I had to pause there too.", now - minute);
      add("removed", viewerProfile("mae.luna"), { showId: "mistake", episode: 7, commentId: "ax-missing" },
        "Their grandparents planned it from the start.", now - 2 * minute);
      add("deleted", viewerProfile("tala"), { ...target, commentId: "ax-deleted" }, "", now - 3 * minute);
    }
  }
  // Replies made by another local demo account also appear here. Moderated
  // comments are private to the author until published.
  const postIds = new Set(currentLibrary().social?.posts?.map(post => post.id));
  for (const { profile: author, social } of participants()) {
    if (!author || author.id === profile.id) continue;
    for (const { id, showId, episode, replyId, text, createdAt, review, deleted } of social?.posts ?? []) {
      if (replyId && postIds.has(replyId) && !review && !deleted) {
        add(id, author, { showId, episode, commentId: replyId }, text, createdAt);
      }
    }
  }
  return messages;
}

export function useMessages() {
  const data = useSyncExternalStore(subscribe, support);
  const profile = useSyncExternalStore(subscribe, currentProfile);
  const comments = useMyComments();
  const feedback = useFeedback();
  const orders = useOrders();
  return useMemo(() => {
    if (preview === "inbox-empty") return [];
    const messages = notices(profile, data.since);
    if (profile) {
      messages.push(...replies(profile, comments, data.since), ...transactions(orders, data.since));
      for (const ticket of feedback) {
        if (ticket.reply) messages.push({
          id: "feedback-" + ticket.id, type: "feedback", time: data.since - 25 * minute,
          title: "Your feedback was resolved", text: ticket.reply, ticket,
        });
      }
    }
    return messages.sort((a, b) => b.time - a.time).map(item => ({ ...item, unread: !data.read.includes(item.id) }));
  }, [comments, feedback, data, profile, orders]);
}

export function useUnread() {
  return useMessages().some(item => item.unread);
}
