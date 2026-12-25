import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from "react";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import { Cover, IconButton } from "../components";
import type { Drama } from "../data";
import { BottomSheet } from "../player/EpisodeSheet";
import { giftBalance, useOrders } from "./model";
import { giftIds, gifts, type GiftId } from "./config";
import "./gifts.css";

type Props = {
  drama: Drama;
  initial: GiftId;
  direct?: boolean;
  send: (gift: GiftId) => void;
  close: () => void;
};

export function Gifts({ drama, initial, send, close, direct }: Props) {
  const balance = giftBalance(useOrders());
  const [chosen, select] = useState(initial);
  return (
    <BottomSheet label="Support this drama" className="gift-picker" onClose={close}>
      <header>
        <h2>Support this drama</h2>
        <IconButton icon={XIcon} label="Close" size={21} onClick={close} />
      </header>
      <div className="sheet-scroll">
        <div className="gift-recipient">
          <Cover drama={drama} />
          <div>
            <h3>{drama.title}</h3>
            <p>Balance · ₱{balance}</p>
          </div>
        </div>
        <div className="gift-options" role="group" aria-label="Choose a gift">
          {giftIds.map(id => {
            const { name, price, image } = gifts[id];
            return (
              <button key={id} aria-pressed={direct ? undefined : chosen === id} onClick={() => direct ? send(id) : select(id)}>
                {!direct && chosen === id && <span className="gift-check"><CheckIcon size={12} weight="bold" /></span>}
                <img src={image} alt="" />
                <strong>{name}</strong>
                <span>₱{price}</span>
              </button>
            );
          })}
        </div>
      </div>
      {!direct && <button className="gift-send" onClick={() => send(chosen)}>Send Gift · ₱{gifts[chosen].price}</button>}
    </BottomSheet>
  );
}

// The gift SVGs also appear in receipts. Only the thank-you animation targets
// the steam and unfolding blossoms, leaving the smaller previews still.
const effects = {
  coffee: { fragment: "#hot", count: 8, duration: 2200 },
  flowers: { fragment: "#unfold", count: 10, duration: 2500 },
  crown: { fragment: "", count: 23, duration: 2700 },
};

export function Thanks({ gift, done }: { gift: GiftId; done: () => void }) {
  const { fragment, count, duration } = effects[gift];
  const finished = useRef(false);
  function finish() {
    if (finished.current) return;
    finished.current = true;
    done();
  }
  const dismiss = useEffectEvent(finish);
  useEffect(() => {
    const timer = setTimeout(dismiss, duration);
    return () => clearTimeout(timer);
  }, [duration]);

  return (
    <button className="gift-thanks" data-gift={gift} autoFocus onClick={finish}
      style={{ "--time": duration + "ms" } as CSSProperties} aria-description="Skip animation">
      <span className="gift-stage" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <i key={i} style={{
            "--angle": (360 * i / count + 14) + "deg",
            "--delay": (300 + (i * 223) % 720) + "ms",
          } as CSSProperties} />
        ))}
        <img src={gifts[gift].image + fragment} alt="" />
      </span>
      <strong role="status">Thank you for supporting this drama!</strong>
    </button>
  );
}
