import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CopySimpleIcon, CrownSimpleIcon, ReceiptIcon } from "@phosphor-icons/react";
import { useAccount } from "../auth/Account";
import { Cover } from "../components";
import { catalog } from "../data";
import { HubPage, useHub } from "../hub/Hub";
import { copyText } from "../social/shareLinks";
import { formatDate, formatTime, gifts, orderName, planDuration, type Order } from "./config";
import { refreshOrder, useOrders } from "./model";
import { RefundPolicy } from "./Policies";
import { useCommerce } from "./routes";
import "./purchases.css";

function OrderSummary({ order, detail }: { order: Order; detail?: boolean }) {
  const gift = order.kind === "tip" && gifts[order.gift];
  return (
    <>
      {gift ? <img src={gift.image} alt="" className="order-icon" /> :
        <span className="order-icon"><CrownSimpleIcon size={28} weight="fill" /></span>}
      <span className="order-item">
        <strong>{orderName(order)}</strong>
        {detail ? <span>{gift ? "Gift" : "Membership"}</span> : <>
          {order.kind === "tip" && <span>{catalog[order.showId].title}</span>}
          <time dateTime={new Date(order.createdAt).toISOString()}>{formatTime(order.createdAt)}</time>
        </>}
      </span>
      <span className="order-amount">
        <strong>₱{order.amount}</strong>
        <span data-status={order.status} aria-live={detail ? "polite" : undefined}>{order.status}</span>
      </span>
    </>
  );
}

const filters = ["All", "VIP", "Tips"] as const;
type Filter = typeof filters[number];

export function Purchases() {
  const { push } = useHub();
  const [filter, setFilter] = useState<Filter>("All");
  const tabs = useRef<HTMLDivElement>(null);
  const offsets = useRef({ All: 0, VIP: 0, Tips: 0 });
  const orders = useOrders().filter(order => filter === "All" || order.kind === (filter === "VIP" ? "vip" : "tip"));

  function select(next: Filter) {
    offsets.current[filter] = tabs.current!.parentElement!.scrollTop;
    setFilter(next);
  }
  useLayoutEffect(() => {
    tabs.current!.parentElement!.scrollTop = offsets.current[filter];
  }, [filter]);

  return (
    <HubPage title="Purchases" className="purchases">
      <div className="tabs" role="group" aria-label="Filter purchases" ref={tabs}>
        {filters.map(key => <button key={key} aria-pressed={filter === key} onClick={() => select(key)}>{key}</button>)}
      </div>
      {orders.length ?
        <ul className="purchase-list">
          {orders.map(order =>
            <li key={order.id}>
              <button onClick={() => push(<PurchaseDetails id={order.id} />)}>
                <OrderSummary order={order} />
              </button>
            </li>
          )}
        </ul> :
        <div className="purchase-empty"><ReceiptIcon size={48} weight="duotone" />No purchases yet</div>}
    </HubPage>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

function OrderActions({ order }: { order: Order }) {
  const { push } = useHub();
  const { checkout, help } = useCommerce();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refresh() {
    setBusy(true);
    setError("");
    try {
      await refreshOrder(order.id);
    } catch {
      setError("Couldn’t refresh this order. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function retry() {
    checkout(order.kind === "vip" ? { kind: "vip" } : { kind: "tip", showId: order.showId, gift: order.gift });
  }
  if (order.status === "Cancelled" || order.status === "Refunded") return null;
  return (
    <footer className="purchase-actions">
      {error && <p role="alert">{error}</p>}
      {order.status === "Successful" ? <>
        <button onClick={() => push(<RefundPolicy />)}>Refund policy</button>
        <button onClick={() => help(order)}>Get help</button>
      </> : order.status === "Failed" ?
        <button onClick={retry}>Buy again</button> :
        <button disabled={busy} onClick={refresh}>{busy ? "Refreshing…" : "Refresh status"}</button>}
    </footer>
  );
}

function Refund({ order }: { order: Order }) {
  if (!order.refundRequestedAt) return null;
  return (
    <section>
      <h3>{order.refundDenied ? "Refund request declined" : order.refundedAt ? "Refund completed" : "Refund in progress"}</h3>
      <dl className="order-fields">
        <Field label="Requested">{formatTime(order.refundRequestedAt)}</Field>
        {order.refundedAt && <>
          <Field label="Refund amount">₱{order.refundAmount}</Field>
          <Field label="Refunded to">{order.method}</Field>
          <Field label="Completed">{formatTime(order.refundedAt)}</Field>
        </>}
      </dl>
      {order.refundedAt && order.kind === "vip" &&
        <p>Only unused VIP time from this order was removed. Your other purchases are unchanged.</p>}
    </section>
  );
}

export function PurchaseDetails({ id }: { id: string }) {
  const { notify } = useAccount();
  const order = useOrders().find(item => item.id === id);
  if (!order) return <HubPage title="Purchase details"><p>This order is unavailable.</p></HubPage>;
  const refunded = order.status === "Refunded";

  return (
    <HubPage title="Purchase details" className="purchase-detail" footer={<OrderActions order={order} />}>
      <div className="purchase-summary"><OrderSummary order={order} detail /></div>
      {order.failure && <p role="alert">{order.failure}</p>}
      <Refund order={order} />
      <section>
        <h3>Payment</h3>
        <dl className="order-fields">
          <Field label="Order ID">
            <button aria-label={`Copy Order ID ${id}`} onClick={async () =>
              notify(await copyText(id) ? "Copied" : "Couldn’t copy Order ID")}>
              {id}<CopySimpleIcon size={16} />
            </button>
          </Field>
          <Field label="Payment method">{order.method}</Field>
          <Field label="Order time">{formatTime(order.createdAt)}</Field>
          {order.paidAt && <Field label="Payment time">{formatTime(order.paidAt)}</Field>}
        </dl>
      </section>
      {order.kind === "vip" ?
        <section>
          <h3>Membership</h3>
          <dl className="order-fields">
            <Field label="Duration">{planDuration(order.months ?? 1)}</Field>
            {order.startsAt && <Field label={refunded ? "Original start" : "Effective from"}>{formatTime(order.startsAt)}</Field>}
            {order.expiresAt && <Field label={refunded ? "Original expiry" : order.expiresAt <= Date.now() ? "Expired" : "Expiry date"}>
              {formatDate(order.expiresAt)}
            </Field>}
          </dl>
        </section> :
        <section>
          <h3>Drama</h3>
          <div className="order-drama">
            <Cover drama={catalog[order.showId]} />
            <div><strong>{catalog[order.showId].title}</strong><p>Partner · {order.partner}</p></div>
          </div>
        </section>}
    </HubPage>
  );
}
