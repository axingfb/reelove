import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { useCommerce } from "./commerce/routes";
import { watchPurchases } from "./commerce/model";
import { catalog } from "./data";
import { showFor } from "./player/config";
import { HubProvider, useHub } from "./hub/Hub";
import { Help, Inbox, Notifications, Settings } from "./hub/screens";
import { Alerts } from "./alerts/Alerts";
import { BottomNav, SafeArea, StatusBar, type Page } from "./components";
import { MyList } from "./MyList";
import { Player } from "./ForYou";
import { Explore } from "./Explore";
import { AccountProvider } from "./auth/Account";
import { currentOrders, currentProfile, navigationVersion, subscribe } from "./auth/device";
import { Me } from "./auth/Me";
import { ShareLanding } from "./social/Share";
import { isShareLink } from "./social/shareLinks";

const params = new URLSearchParams(location.search);
const demo = params.get("demo");
const screen = params.get("screen") ?? (demo === "push" ? "alerts" : demo?.startsWith("inbox-") ? "inbox" : null);

function Preview() {
  const { push, play } = useHub();
  const shop = useCommerce();
  useLayoutEffect(() => {
    if (screen === "vip" && currentProfile()) shop.membership();
    if ((screen === "purchases" || screen === "order") && currentProfile()) {
      shop.purchases();
      if (screen === "order") {
        const order = currentOrders().find(item => demo === "refund-completed" ? !!item.refundedAt
          : demo === "refund-declined" ? item.refundDenied : item.status === "Refunding");
        if (order) shop.details(order.id);
      }
    }
    if (screen === "gift" || screen === "no-partner") {
      const supported = screen === "gift";
      play({ show: showFor(supported ? catalog.vow : catalog.mistake), episode: supported ? 10 : 4,
        seconds: 38, paused: true, panel: supported ? "gift" : "episodes" });
    }
    if (screen === "alerts") push(<Alerts />);
    if (screen === "inbox") push(<Inbox />);
    if (screen === "help") push(<Help />);
    if (screen === "settings" || screen === "notifications") push(<Settings />);
    if (screen === "notifications") push(<Notifications />);
  }, []);
  return null;
}

export function Prototype() {
  useLayoutEffect(watchPurchases, []);
  const tab = screen ? "me" : params.get("tab");
  const [page, select] = useState<Page>(tab === "me" ? "Me" : tab === "explore" ? "Explore" : tab === "list" ? "My List" : "For You");
  const session = useSyncExternalStore(subscribe, navigationVersion);
  const [shared, setShared] = useState(isShareLink);
  const [feedSession, setFeedSession] = useState(page === "For You" ? session : undefined);
  function explore() {
    if (shared) {
      history.replaceState({}, "", location.pathname);
      setFeedSession(undefined);
      setShared(false);
    }
    select("Explore");
  }
  return (
    <HubProvider explore={explore}>
      <AccountProvider>
        <StatusBar />
        {shared ? <ShareLanding explore={explore} /> : <>
          <Preview />
          <SafeArea name="For You" active={page}>
            {(feedSession === session || page === "For You") && <Player key={session} active={page === "For You"} />}
          </SafeArea>
          <SafeArea name="Explore" active={page}><Explore /></SafeArea>
          <SafeArea name="My List" active={page}>
            <MyList key={session} active={page === "My List"} explore={explore} />
          </SafeArea>
          <SafeArea name="Me" active={page}><Me explore={explore} /></SafeArea>
          <BottomNav active={page} select={next => {
            if (next === "For You") setFeedSession(session);
            select(next);
          }} />
        </>}
      </AccountProvider>
    </HubProvider>
  );
}
