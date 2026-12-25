import { useLayoutEffect, useRef } from "react";
import { formatCount } from "./social/reactions";
import "./flip-count.css";

function FlipDigit({ digit, initial }: { digit: string; initial?: string }) {
  const previous = useRef(initial ?? digit);
  const face = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (previous.current === digit) return;
    face.current!.dataset.before = previous.current;
    previous.current = digit;
  }, [digit]);
  return <i key={digit} ref={face} data-after={digit}>{digit}</i>;
}

export function FlipCount({ value, initial }: { value: number; initial?: number }) {
  const digits = formatCount(value);
  const before = initial === undefined ? undefined : formatCount(initial);
  // Match places from the right so carries never shift unchanged digits.
  return <strong className="flip-count">{Array.from(digits, (digit, index) =>
    <FlipDigit key={digits.length - index} digit={digit} initial={before?.at(index - digits.length)} />)}</strong>;
}
