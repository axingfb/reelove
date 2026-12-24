import {
  ClockCountdownIcon, CrownSimpleIcon, EnvelopeOpenIcon, GiftIcon, HeadsetIcon,
  MegaphoneSimpleIcon, ReceiptIcon, ShieldCheckIcon,
} from "@phosphor-icons/react";
import { useAccount } from "../auth/Account";
import { useCommerce } from "../commerce/routes";
import { catalog } from "../data";
import { HubPage, useHub } from "../hub/Hub";
import { showFor } from "../player/config";
import { Avatar } from "../social/Comments";
import { relativeTime } from "../social/community";
import { FeedbackDetail, SentTime } from "./Feedback";
import { markRead, useMessages } from "./model";
import "./support.css";

export { Help } from "./Help";
export { FeedbackForm } from "./Feedback";

type Message = ReturnType<typeof useMessages>[number];
const symbols = {
  system: MegaphoneSimpleIcon, account: ShieldCheckIcon, feedback: HeadsetIcon,
  vip: CrownSimpleIcon, expiring: ClockCountdownIcon, tip: GiftIcon, refund: ReceiptIcon,
};

function MessageIcon({ item }: { item: Message }) {
  if (item.type === "reply") return <Avatar author={item.from} />;
  const Symbol = symbols[item.type];
  return <span className="message-icon" aria-hidden="true"><Symbol size={22} weight="duotone" /></span>;
}

function MessageDetail({ item }: { item: Message }) {
  return (
    <HubPage title="Message">
      <article className="message-detail">
        <h3>{item.title}</h3>
        <SentTime time={item.time} />
        <p>{item.text}</p>
      </article>
    </HubPage>
  );
}

export function Inbox() {
  const { push, play } = useHub();
  const { notify } = useAccount();
  const { membership, details } = useCommerce();
  const messages = useMessages();
  const unread = messages.filter(message => message.unread);

  function open(item: Message) {
    if (item.unread) markRead([item.id]);
    if (item.type === "vip" || item.type === "expiring") return membership();
    if (item.type === "tip" || item.type === "refund") return details(item.orderId);
    if (item.type === "feedback") return push(<FeedbackDetail ticket={item.ticket} />);
    if (item.type !== "reply") return push(<MessageDetail item={item} />);
    const { showId, episode, commentId } = item.target;
    const drama = catalog[showId];
    if (!drama || episode > drama.episodes || drama.unavailable?.includes(episode)) {
      return notify("This episode is unavailable.");
    }
    if (item.unavailable) return notify("The original comment is unavailable.");
    play({ show: showFor(drama), episode, seconds: 0, discussion: item.dramaThread ? "drama" : undefined }, commentId);
  }

  return (
    <HubPage title="Inbox" className="inbox" action={unread.length > 0 &&
      <button className="read-all" onClick={() => markRead(unread.map(item => item.id))}>Mark all as read</button>}>
      {messages.length ?
        <ul className="inbox-list">
          {messages.map(item =>
            <li key={item.id}>
              <button className="inbox-message" data-type={item.type} data-unread={item.unread}
                aria-description={item.unread ? "Unread" : "Read"} onClick={() => open(item)}>
                <MessageIcon item={item} />
                <span className="message-body">
                  <span className="message-heading">
                    <strong>{item.title}</strong>
                    <time dateTime={new Date(item.time).toISOString()}>{relativeTime(item.time)}</time>
                  </span>
                  <span className="support-summary">{item.text}</span>
                  {item.type === "reply" && <span className="message-source">
                    {catalog[item.target.showId]?.title ?? "Drama unavailable"} · Ep {item.target.episode}
                  </span>}
                </span>
              </button>
            </li>
          )}
        </ul> :
        <div className="support-empty"><EnvelopeOpenIcon weight="duotone" size={48} />No messages yet</div>}
    </HubPage>
  );
}
