import { CrownSimpleIcon, ProhibitIcon, UserCircleIcon } from "@phosphor-icons/react";
import { vip } from "./commerce/config";

export function VipCard({ expires, onJoin }: { expires?: string; onJoin: () => void }) {
  return (
    <section className="vip" aria-label="VIP membership" onClick={onJoin}>
      <div className="vip-offer">
        <div>
          <h2>{vip.name}</h2>
          <p>{expires ? `Expires ${expires}` : "ShortDrama membership"}</p>
        </div>
        <button className="vip-cta" aria-label={expires ? "VIP Active" : "Join VIP"}>
          {expires ? <><CrownSimpleIcon weight="fill" size={15} /> Active</> : "Join VIP"}
        </button>
      </div>
      <ul className="vip-perks">
        {vip.benefits.map(({ icon, short }) => (
          <li key={icon}>
            {icon === "ads" ? <ProhibitIcon /> :
              icon === "badge" ? <span className="vip-badge"><CrownSimpleIcon weight="fill" />VIP</span> :
                <UserCircleIcon className="vip-ring" weight="fill" />}
            {short}
          </li>
        ))}
      </ul>
    </section>
  );
}
