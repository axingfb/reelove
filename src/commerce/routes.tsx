import { Thanks } from "./Gifts";
import { lazy } from "react";
import { useAccount } from "../auth/Account";
import { currentProfile } from "../auth/device";
import { useHub } from "../hub/Hub";
import { FeedbackForm } from "../hub/screens";
import { formatDate, type Order, type Product } from "./config";

const Membership = lazy(() => import("./Membership").then(m => ({ default: m.Membership })));
const Purchases = lazy(() => import("./Purchases").then(m => ({ default: m.Purchases })));
const PurchaseDetails = lazy(() => import("./Purchases").then(m => ({ default: m.PurchaseDetails })));
const Checkout = lazy(() => import("./Checkout").then(m => ({ default: m.Checkout })));

type ReturnToPlayer = (order: Order, view: boolean) => void;
export function useCommerce() {
  const { push, back, dismiss, replace } = useHub();
  const { notify, requestLogin } = useAccount();

  function checkout(product: Product, returnToPlayer?: ReturnToPlayer) {
    if (!currentProfile()) {
      // Leave the selected gift mounted. Login never confirms a payment.
      requestLogin(undefined, { preservePlayback: true });
      return;
    }
    function finish(order: Order, view = false) {
      if (currentProfile()?.id !== order.owner) return;
      if (returnToPlayer) return dismiss(() => returnToPlayer(order, view));
      if (view) return replace(<PurchaseDetails id={order.id} />);
      if (order.status === "Successful") {
        if (order.kind === "tip") return replace(<Thanks gift={order.gift} done={back} />, { modal: true });
        if (order.expiresAt) notify("VIP active until " + formatDate(order.expiresAt));
      }
      back();
    }
    push(<Checkout product={product} close={back} success={finish} details={order => finish(order, true)} />, { modal: true });
  }
  return {
    checkout,
    membership: () => requestLogin(() => push(<Membership />)),
    purchases: () => requestLogin(() => push(<Purchases />)),
    details: (id: string) => push(<PurchaseDetails id={id} />),
    help: (order: Order) => push(<FeedbackForm purchase={{
      id: order.id, kind: order.kind, amount: order.amount, method: order.method,
    }} />),
  };
}
