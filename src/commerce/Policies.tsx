import { HubPage } from "../hub/Hub";
import { benefitSummary, planDuration, vip } from "./config";

function Policy({ title, sections }: { title: string; sections: [string, string][] }) {
  return (
    <HubPage title={title}>
      <article className="policy-reader">
        <p>Preview only. Payments and refunds are simulated.</p>
        {sections.map(([heading, text]) =>
          <section key={heading}><h3>{heading}</h3><p>{text}</p></section>)}
      </article>
    </HubPage>
  );
}

export function MembershipTerms() {
  return <Policy title="VIP membership terms" sections={[
    [vip.name, `Every episode is free to watch. Member benefits include ${benefitSummary}.`],
    ["One-time payment", `Each purchase adds ${planDuration()}. Your membership starts when payment succeeds. If you already have VIP, the new term starts when your current membership ends.`],
    ["When VIP expires", "Your membership ends automatically on the expiry date. You keep your profile, watch history and saved dramas. You can renew whenever you like."],
    ["Your account", "Use the same ShortDrama account to access VIP across devices. To check a payment, open Purchases in Me and select the order."],
  ]} />;
}

export function RefundPolicy() {
  return <Policy title="Refund policy" sections={[
    ["Check your order", "Open Purchases in Me and select the payment. If the status is Processing, tap Refresh status to check the original payment."],
    ["Ask for help", "On a successful order, tap Get help and describe the issue. Your order details are included automatically. You can follow the request in My feedback."],
    ["Refund status", "While a request is in progress, the order shows Refunding. If approved, the refund goes back to the original payment method. Open the same order for the amount and completion date."],
    ["VIP and gifts", "A VIP refund removes only the unused time from that purchase. Other VIP purchases stay in place. A refunded gift no longer counts toward the drama’s supporters."],
  ]} />;
}
