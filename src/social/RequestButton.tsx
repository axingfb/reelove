import { MegaphoneIcon, CheckIcon } from "@phosphor-icons/react";
import { useAccount } from "../auth/Account";
import type { Drama } from "../data";
import { formatCount, useSupport } from "./reactions";

export function RequestButton({ drama }: { drama: Drama }) {
  const { requested, requests, request, canRequest } = useSupport(drama);
  const { notify } = useAccount();
  if (!canRequest) return null;
  return (
    <button className="request-button" disabled={requested} aria-pressed={requested}
      aria-label={requested ? "Requested" : "Request More"} aria-description={formatCount(requests) + " requests"}
      onClick={() => { request(); notify("Request sent"); }}>
      {requested ? <CheckIcon size={24} /> : <MegaphoneIcon size={24} />}
      {requested ? "Requested" : "Request More"}
    </button>
  );
}
