import { CheckIcon } from "@phosphor-icons/react";
import { useAccount } from "../auth/Account";
import type { Drama } from "../data";
import { formatCount, useSupport } from "./reactions";

export function RequestButton({ drama }: { drama: Drama }) {
  const { requested, requests, request } = useSupport(drama);
  const { notify } = useAccount();
  if (!drama.ongoing) return null;
  return (
    <button className="request-button" disabled={requested} aria-pressed={requested}
      aria-label={requested ? "Requested" : "Request episodes"} aria-description={formatCount(requests) + " requests"}
      onClick={() => { request(); notify("Request sent"); }}>
      <span>{requested && <CheckIcon size={14} weight="bold" />}{requested ? "Requested" : "Request episodes"}</span>
      <small aria-live="polite">{formatCount(requests)} requests</small>
    </button>
  );
}
