import { useLayoutEffect, useRef, useState } from "react";
import "./synopsis.css";

export function Synopsis({ text }: { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);

  useLayoutEffect(() => {
    if (expanded) return;
    const node = paragraph.current!;
    const check = () => setLong(node.scrollHeight > node.clientHeight);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded, text]);

  return (
    <div className="synopsis" data-expanded={expanded}>
      <p ref={paragraph}>{text}</p>
      {long &&
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Less" : "More"}
        </button>}
    </div>
  );
}
