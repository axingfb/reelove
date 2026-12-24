import { useEffect, useState, type ReactNode } from "react";
import {
  BookmarkSimpleIcon, CaretRightIcon, CompassIcon, PlayCircleIcon,
  UserCircleIcon, type Icon, type IconWeight,
} from "@phosphor-icons/react";
import { useSavedList } from "./SavedList";
import { categories, timestamp, type Category, type Drama, type Viewing } from "./data";

const navigation = [
  { name: "For You", icon: PlayCircleIcon },
  { name: "Explore", icon: CompassIcon },
  { name: "My List", icon: BookmarkSimpleIcon },
  { name: "Me", icon: UserCircleIcon },
] as const;
export type Page = typeof navigation[number]["name"];

export function BottomNav({ active, select }: { active: Page; select: (page: Page) => void }) {
  const { ids, hasUpdate } = useSavedList();
  const updated = ids.some(hasUpdate);
  return (
    <nav aria-label="Main" className="bottom-nav">
      {navigation.map(({ name, icon: Icon }) => (
        <button key={name} aria-current={active === name ? "page" : undefined}
          aria-description={name === "My List" && updated ? "New episodes" : undefined} onClick={() => select(name)}>
          <span className="nav-icon">
            <Icon size="var(--nav-icon)" weight={active === name ? "fill" : "regular"} />
            {name === "My List" && updated && <span className="update-dot" aria-hidden="true" />}
          </span>
          {name}
        </button>
      ))}
    </nav>
  );
}

// Only desktop previews reserve a simulated iOS status area.
export function StatusBar() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = setTimeout(() => setNow(new Date()), 60000 - Date.now() % 60000);
    return () => clearTimeout(tick);
  }, [now]);
  return (
    <div className="status-bar" aria-hidden="true">
      <span>{now.getHours() % 12 || 12}:{String(now.getMinutes()).padStart(2, "0")}</span>
      <img src="./ios-status-icons.svg" alt="" />
    </div>
  );
}

export function SafeArea({ name, active, children }: { name: Page; active: Page; children: ReactNode }) {
  return (
    <section className="screen" aria-label={name} hidden={active !== name}>
      {children}
    </section>
  );
}

export function PageHeader({ children }: { children: ReactNode }) {
  return <header className="page-header">{children}</header>;
}

type IconButtonProps = {
  icon: Icon;
  label: string;
  weight?: IconWeight;
  size?: string | number;
  children?: ReactNode;
  onClick?: () => void;
};

export function IconButton({ icon: Icon, label, size = 27, weight, children, onClick }: IconButtonProps) {
  return (
    <button disabled={!onClick} className="icon-button" aria-label={label} onClick={onClick}>
      <Icon size={size} weight={weight} />{children}
    </button>
  );
}

export function Tabs({ current, select }: { current: Category; select: (category: Category) => void }) {
  return (
    <div className="tabs" role="group" aria-label="Browse shows">
      {categories.map(category =>
        <button key={category} aria-pressed={current === category} onClick={() => select(category)}>
          {category}
        </button>
      )}
    </div>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>;
}

export function Cover({ drama, children }: { drama: Drama; children?: ReactNode }) {
  return (
    <div className="cover">
      <img src={`./art/posters/${drama.id}.jpg`} alt="" draggable={false} />
      {children}
    </div>
  );
}

export function EpisodeProgress({ item }: { item: Viewing }) {
  return (
    <div className="progress" role="progressbar" aria-label="Episode progress"
      aria-valuemin={0} aria-valuenow={item.seconds} aria-valuemax={item.duration}
      aria-valuetext={`${timestamp(item.seconds)} of ${timestamp(item.duration)}`}>
      <span style={{ width: `${item.seconds / item.duration * 100}%` }} />
    </div>
  );
}

export function ListRow({ label, children }: { label?: string; children?: ReactNode }) {
  return (
    <li className="list-row">
      {label ? <>{label}<CaretRightIcon size={15} /></> : children}
    </li>
  );
}
