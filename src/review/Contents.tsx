import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CaretRightIcon } from "@phosphor-icons/react";
import type { Heading } from "./markdown";

type Props = {
  entries: Heading[];
  current?: Heading;
  jump: (entry: Heading) => void;
  reading: boolean;
};

export function Contents({ entries, current, jump, reading }: Props) {
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(new Set<string>());
  const sections = useMemo(() => {
    const groups: { heading: Heading; children: Heading[] }[] = [];
    for (const entry of entries) {
      if (entry.parent) groups.at(-1)!.children.push(entry);
      else groups.push({ heading: entry, children: [] });
    }
    return groups;
  }, [entries]);
  const active = current?.parent && !expanded.has(current.parent) ? current.parent : current?.key;

  useLayoutEffect(() => {
    const nav = panel.current!;
    const selected = nav.querySelector<HTMLElement>('[aria-current="location"]');
    if (!selected || !nav.clientHeight) return;
    const bounds = nav.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.top < bounds.top) nav.scrollTop += item.top - bounds.top - 8;
    else if (item.bottom > bounds.bottom) nav.scrollTop += item.bottom - bounds.bottom + 8;
  }, [active, expanded, open, entries, reading]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!event.composedPath().some(el => el === panel.current || el === trigger.current)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
      }
    };
    const closeIfDocked = () => {
      if (!trigger.current?.offsetWidth) setOpen(false);
    };
    window.addEventListener("resize", closeIfDocked);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("resize", closeIfDocked);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function select(heading: Heading, hasChildren = false) {
    if (hasChildren) {
      const next = new Set(expanded);
      const collapsing = next.delete(heading.key);
      if (!collapsing) next.add(heading.key);
      setExpanded(next);
      if (collapsing) return;
    } else if (open) {
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    }
    jump(heading);
  }

  return (
    <>
      <div className="panel-bar">
        <button ref={trigger} aria-controls="contents" aria-expanded={open}
          onClick={() => setOpen(!open)}>目录<CaretRightIcon size={14} weight="bold" /></button>
      </div>
      <nav id="contents" ref={panel} aria-label="文档目录" data-open={open}>
        <h2>目录</h2>
        {sections.map(({ heading, children }) => {
          const hasChildren = children.length > 0;
          const visible = expanded.has(heading.key);
          return (
            <div key={heading.key}>
              <button aria-current={active === heading.key ? "location" : undefined}
                aria-expanded={hasChildren ? visible : undefined}
                onClick={() => select(heading, hasChildren)}>
                {heading.label}
                {hasChildren && <CaretRightIcon size={14} weight="bold" />}
              </button>
              {visible && hasChildren && <div className="subsections">
                {children.map(child =>
                  <button key={child.key} aria-current={active === child.key ? "location" : undefined}
                    onClick={() => select(child)}>{child.label}</button>
                )}
              </div>}
            </div>
          );
        })}
      </nav>
    </>
  );
}
