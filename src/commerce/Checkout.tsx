import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CheckCircleIcon, ClockIcon, CrownSimpleIcon, SpinnerGapIcon, XCircleIcon, XIcon } from "@phosphor-icons/react";
import { Cover, IconButton } from "../components";
import { catalog } from "../data";
import { useHub } from "../hub/Hub";
import { BottomSheet } from "../player/EpisodeSheet";
import {
  benefitSummary, feeNote, formatDate, formatTime, gifts, orderName, partnerFor, platform, vip, type Method, type Order, type Product,
} from "./config";
import { authorizeOrder, cancelOrder, createOrder, useMembership, useOrders } from "./model";
import { RefundPolicy } from "./Policies";
import "./checkout.css";

// The two app icons and the Google Play mark are packaged locally from
// https://gcash.com/ (Webclip), https://play.google.com/store/apps/details?id=com.paymaya
// and https://play.google.com/store/apps (header). Apple uses the existing login asset.
const logos: Record<Method, string> = {
  GCash: "./payment/gcash.png",
  Maya: "./payment/maya.png",
  "Apple In-App Purchase": "./auth/apple.svg",
  "Google Play": "./payment/google-play.svg",
};
const wallets = ["GCash", "Maya"] as const;
const initialMethod: Method = platform === "ios" ? "Apple In-App Purchase" : platform === "android" ? "Google Play" : "GCash";

type Props = {
  product: Product;
  fromPlayer: boolean;
  close: () => void;
  success: (order: Order) => void;
  details: (order: Order) => void;
};

function Logo({ method }: { method: Method }) {
  return <img className="payment-logo" data-method={method} src={logos[method]} alt="" />;
}

function VipSummary() {
  const { startsAt, nextExpiry } = useMembership();
  return <>
    <div className="payment-product">
      <span className="payment-crown"><CrownSimpleIcon size={30} weight="fill" /></span>
      <div>
        <h3>{vip.name}</h3>
        <p>{benefitSummary}</p>
      </div>
    </div>
    <div className="payment-line">Starts<strong>{formatTime(startsAt)}</strong></div>
    <div className="payment-line">Expires<strong>{formatDate(nextExpiry)}</strong></div>
    <p className="payment-once">One-time payment · No auto-renewal</p>
  </>;
}

function TipSummary({ product }: { product: Extract<Product, { kind: "tip" }> }) {
  const drama = catalog[product.showId];
  const gift = gifts[product.gift];
  return <>
    <div className="payment-product">
      <Cover drama={drama} />
      <div>
        <h3>{drama.title}</h3>
        <span className="payment-gift"><img src={gift.image} alt="" />{gift.name}</span>
      </div>
    </div>
    <div className="payment-line">Recipient<strong>{partnerFor(drama.id)}</strong></div>
    <p className="payment-fee">{feeNote}</p>
  </>;
}

function Confirm({ product, close, pay, method, select }: Pick<Props, "product" | "close"> & {
  pay: () => void; method: Method; select: (method: Method) => void;
}) {
  const { push } = useHub();
  const price = product.kind === "vip" ? vip.price : gifts[product.gift].price;
  return (
    <BottomSheet label="Confirm payment" className="payment-sheet" onClose={close}>
      <header>
        <h2>Confirm payment</h2>
        <IconButton icon={XIcon} size={21} label="Close" onClick={close} />
      </header>
      <div className="sheet-scroll">
        {product.kind === "vip" ? <VipSummary /> : <TipSummary product={product} />}
        <div className="payment-methods">
          <h3>Payment method</h3>
          {platform === "h5" ?
            <div role="radiogroup" aria-label="Payment method">
              {wallets.map(wallet => (
                <button key={wallet} role="radio" aria-checked={method === wallet} onClick={() => select(wallet)}
                  onKeyDown={event => {
                    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
                    event.preventDefault();
                    const other = wallet === "GCash" ? "Maya" : "GCash";
                    select(other);
                    event.currentTarget.parentElement?.querySelectorAll("button")[wallets.indexOf(other)].focus();
                  }}>
                  <Logo method={wallet} />{wallet}
                  {method === wallet ? <CheckCircleIcon size={24} weight="fill" /> : <span />}
                </button>
              ))}
            </div> :
            <div className="payment-store"><Logo method={method} />{method}</div>}
        </div>
      </div>
      <footer>
        <div className="payment-total">Total<strong>₱{price}</strong></div>
        <button className="payment-primary" onClick={pay}>Pay ₱{price}</button>
        <button className="payment-policy" onClick={() => push(<RefundPolicy />)}>Refund policy</button>
      </footer>
    </BottomSheet>
  );
}

function Authorization({ order, authorize, cancel }: {
  order: Order; authorize: () => void; cancel: () => void;
}) {
  // Pay and Authorize can occupy the same spot. A double tap on Pay must
  // never count as the separate approval on the provider screen.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, []);
  const { method } = order;
  const wallet = method === "GCash" || method === "Maya";
  const title = wallet ? method : method === "Google Play" ? "Google Play Billing" : "Apple In-App Purchase";
  const name = orderName(order) + (order.kind === "tip" ? " · " + catalog[order.showId].title : "");
  const actions = (
    <footer>
      <button className="payment-primary" disabled={!ready} onClick={authorize}>
        {wallet ? "Authorize payment" : "Confirm purchase"}
      </button>
      <button className="payment-secondary" onClick={cancel}>Cancel</button>
    </footer>
  );
  const summary = <>
    <div className="payment-brand"><Logo method={method} /><h2>{title}</h2></div>
    <p className="payment-demo">Demo only · No money will be charged</p>
    <div className="payment-bill">
      <p>ShortDrama</p>
      <h3>{name}</h3>
      <strong>₱{order.amount}</strong>
    </div>
  </>;
  if (wallet) return (
    <section className="payment-wallet" data-method={method} role="dialog" aria-modal="true"
      aria-label={method + " demo authorization"} tabIndex={-1} autoFocus>
      <div className="scroll">
        {summary}
        <div className="payment-line">Order ID<strong>{order.id}</strong></div>
      </div>
      {actions}
    </section>
  );
  return (
    <BottomSheet className="payment-sheet payment-iap" label={title} onClose={cancel}>
      <div className="sheet-scroll">{summary}</div>
      {actions}
    </BottomSheet>
  );
}

function Result({ order, fromPlayer, retry, close, details, success }: Omit<Props, "product"> & { order: Order; retry: () => void }) {
  const failed = order.status === "Failed";
  const title = failed ? "Payment failed" : "Payment processing";
  const exit = failed ? close : () => success(order);
  return (
    <BottomSheet className="payment-sheet payment-result" label={title} onClose={exit}>
      <div className="sheet-scroll" role="status">
        {failed ? <XCircleIcon weight="duotone" size={54} /> : <ClockIcon weight="duotone" size={54} />}
        <h2>{title}</h2>
        <p>{failed ? order.failure : "You can check the status of this payment in Purchases."}</p>
      </div>
      <footer>
        <button className="payment-primary" onClick={failed ? retry : exit}>
          {failed ? "Try again" : fromPlayer || order.kind === "tip" ? "Continue watching" : "Back"}
        </button>
        <button className="payment-secondary" onClick={failed ? close : () => details(order)}>
          {failed ? "Cancel" : "View purchase"}
        </button>
      </footer>
    </BottomSheet>
  );
}

type Step = { name: "confirm" } | { name: "authorize"; order: Order } | { name: "checking" } | { name: "result"; order: Order };

export function Checkout({ product, fromPlayer, close, success, details }: Props) {
  const [method, setMethod] = useState(initialMethod);
  const [step, setStep] = useState<Step>({ name: "confirm" });
  const pending = useRef<Order>(undefined);
  const mounted = useRef(true);
  const orders = useOrders();
  const processing = step.name === "result" && step.order.status === "Processing"
    ? orders.find(item => item.id === step.order.id) : undefined;

  // Only a checkout still showing the original result can react to a late
  // confirmation. Leaving the screen detaches this handler.
  useEffect(() => {
    if (processing?.status === "Successful") success(processing);
    if (processing?.status === "Failed") setStep({ name: "result", order: processing });
  }, [processing]);

  // A browser Back before approval cancels the draft. Once authorized, the
  // original owner's transaction can finish even if this screen is gone.
  useLayoutEffect(() => {
    mounted.current = true;
    function leavePage() {
      if (!pending.current) return;
      cancelOrder(pending.current);
      pending.current = undefined;
      setStep({ name: "confirm" });
    }
    window.addEventListener("pagehide", leavePage);
    return () => {
      mounted.current = false;
      window.removeEventListener("pagehide", leavePage);
      if (pending.current) cancelOrder(pending.current);
    };
  }, []);

  function pay() {
    if (pending.current) return;
    const draft = createOrder(product, method);
    if (!draft) return close();
    pending.current = draft;
    setStep({ name: "authorize", order: draft });
  }
  function cancel() {
    if (!pending.current) return;
    cancelOrder(pending.current);
    pending.current = undefined;
    close();
  }
  async function authorize() {
    const draft = pending.current;
    if (!draft) return;
    pending.current = undefined;
    setStep({ name: "checking" });
    const response = await authorizeOrder(draft);
    if (!mounted.current) return;
    if (!response || response.status === "Cancelled") return close();
    if (response.status === "Successful") return success(response);
    setStep({ name: "result", order: response });
  }
  if (step.name === "checking") return (
    <div className="payment-checking" role="status">
      <SpinnerGapIcon size={31} />Checking payment…
    </div>
  );
  if (step.name === "result") return <Result order={step.order} fromPlayer={fromPlayer} close={close} details={details} success={success}
    retry={() => setStep({ name: "confirm" })} />;
  if (step.name === "authorize") return <Authorization order={step.order} authorize={authorize} cancel={cancel} />;
  return <Confirm product={product} close={close} method={method} select={setMethod} pay={pay} />;
}
