import { useId, useState } from "react";
import { MonitorPlayIcon } from "@phosphor-icons/react";
import { useAccount } from "../auth/Account";
import { HubPage, useHub } from "../hub/Hub";
import { Avatar } from "../social/Comments";
import { formatDate, platform, vip } from "./config";
import { restorePurchases, useMembership } from "./model";
import { MembershipTerms, RefundPolicy } from "./Policies";
import { Purchases } from "./Purchases";
import { useCommerce } from "./routes";
import "./membership.css";

// A faceted foil emblem for the membership card, separate from the Crown gift.
function Emblem() {
  const gold = useId();
  return (
    <svg className="membership-emblem" viewBox="0 0 140 116" aria-hidden="true">
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2=".4">
          <stop stopColor="#c37632" /><stop offset=".24" stopColor="#ffe0a1" />
          <stop offset=".47" stopColor="#fff8d3" /><stop offset=".74" stopColor="#d19752" />
          <stop offset="1" stopColor="#ffe6b1" />
        </linearGradient>
      </defs>
      <g fill={`url(#${gold})`}>
        <path d="m12 34 33 17 25-34 25 34 33-17-13 51H25Z" />
        <path d="M26 90h88l-2 8H28Z" />
        <circle cx="70" cy="10" r="5" /><circle cx="9" cy="27" r="4" /><circle cx="131" cy="27" r="4" />
      </g>
      <path d="m12 34 33 17 25 34H25Zm116 0L95 51 70 85h45Z" fill="#6e3108" opacity=".26" />
      <path d="M70 17 45 51l25 34Zm58 17-13 51H70Z" fill="#fff6dc" opacity=".45" />
      <path d="m70 40 10 12-10 13-10-13Z" fill="#74391f" />
      <path d="m70 42 8 10-8 10-8-10Z" fill="#f44773" />
      <path d="m70 42 8 10H62Z" fill="#ffafba" />
      <path d="m70 62 8-10h-8Z" fill="#a21550" />
    </svg>
  );
}

const restoration = {
  success: "VIP membership restored.",
  empty: "No active purchases to restore.",
  failed: "Couldn’t restore purchases. Please try again.",
};

export function Membership() {
  const { profile } = useAccount();
  const { push } = useHub();
  const { checkout } = useCommerce();
  const { active, expired, expiresAt, nextExpiry } = useMembership();
  const [restoring, setRestoring] = useState(false);
  const [result, setResult] = useState("");
  if (!profile) return null;

  async function restore() {
    setRestoring(true);
    setResult("");
    try {
      setResult(restoration[await restorePurchases()]);
    } catch {
      setResult(restoration.failed);
    } finally {
      setRestoring(false);
    }
  }

  const verb = active ? "Extend" : expired ? "Renew" : "Join";
  const purchase = () => {
    setResult("");
    checkout({ kind: "vip" });
  };
  return (
    <HubPage title="VIP Membership" className="membership"
      action={<button onClick={() => push(<Purchases />)}>Purchases</button>}
      footer={
        <footer className="membership-actions">
          {result && <p role="status">{result}</p>}
          <button className="membership-buy" disabled={restoring} onClick={purchase}>
            {verb} VIP for ₱{vip.price}
          </button>
          <div>
            {platform !== "h5" &&
              <button disabled={restoring} onClick={restore}>{restoring ? "Restoring…" : "Restore purchases"}</button>}
            <button onClick={() => push(<MembershipTerms />)}>Terms</button>
            <button onClick={() => push(<RefundPolicy />)}>Refund policy</button>
          </div>
        </footer>
      }>
      <div className="membership-card">
        <Emblem />
        <div><Avatar author={profile} /><strong>{profile.name}</strong></div>
        <h3>{active ? "VIP Active" : expired ? "VIP Expired" : "Join VIP"}</h3>
        {expiresAt && <p>{active ? "Expires" : "Ended"} {formatDate(expiresAt)}</p>}
      </div>
      <h3>Member benefits</h3>
      <ul className="membership-benefits">
        <li><MonitorPlayIcon size={31} weight="duotone" />
          <div><strong>Ad-free viewing</strong><p>Enjoy your dramas without ads.</p></div></li>
        <li><span className="vip-badge">VIP</span>
          <div><strong>VIP comment badge</strong><p>Stand out in the comments.</p></div></li>
        <li><Avatar author={{ ...profile, expires: formatDate(nextExpiry) }} />
          <div><strong>Exclusive avatar frame</strong><p>Show off your VIP status.</p></div></li>
      </ul>
      <section className="membership-plan">
        <div><h3>{vip.name}</h3><span><strong>₱{vip.price}</strong> / month</span></div>
        <p>One-time payment · No auto-renewal</p>
        <div>New expiry date<span>{formatDate(nextExpiry)}</span></div>
      </section>
    </HubPage>
  );
}
