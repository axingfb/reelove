import { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Contents } from "./Contents";
import { parseDocument, type Heading } from "./markdown";
import { watchDocument } from "./source";
import styles from "./reader.css?inline";
import "./layout.css";

const inset = 24;
function distance(viewport: HTMLElement, heading: Heading) {
  return heading.node.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
}

function atPosition(viewport: HTMLElement, headings: Heading[]) {
  const line = viewport.getBoundingClientRect().top + inset + 4;
  let low = 0, high = headings.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (headings[middle].node.getBoundingClientRect().top <= line) low = middle + 1;
    else high = middle;
  }
  return headings[Math.max(0, low - 1)];
}

function Review() {
  const [reading, setReading] = useState(false);
  const [entries, setEntries] = useState<Heading[]>([]);
  const [current, setCurrent] = useState<Heading>();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const viewport = useRef<HTMLElement>(null);
  const article = useRef<HTMLElement>(null);
  const retry = useRef<() => void>(undefined);

  useLayoutEffect(() => {
    document.body.dataset.review = reading ? "document" : "prototype";
  }, [reading]);

  useLayoutEffect(() => {
    const scroller = viewport.current!;
    const content = article.current!;
    let headings: Heading[] = [];
    function track() {
      setCurrent(atPosition(scroller, headings));
    }
    // Leave just enough room for the final heading to reach the reading line.
    function measure() {
      const last = headings.at(-1);
      const tail = last ? content.getBoundingClientRect().bottom - last.node.getBoundingClientRect().top : 0;
      const space = last ? scroller.clientHeight - tail - inset : 0;
      scroller.style.setProperty("--end-space", Math.max(56, space) + "px");
      track();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    observer.observe(scroller);
    scroller.addEventListener("scroll", track);

    const source = watchDocument(text => {
      const next = parseDocument(text);
      const top = scroller.scrollTop;
      const anchor = atPosition(scroller, headings);
      const offset = anchor && distance(scroller, anchor);
      content.replaceChildren(next.fragment);
      headings = next.entries;
      measure();
      const match = headings.find(item => item.key === anchor?.key);
      scroller.scrollTop = match && top > 0 ? scroller.scrollTop + distance(scroller, match) - offset : top;
      setEntries(headings);
      setReady(true);
      track();
    }, setFailed);
    retry.current = source.retry;
    return () => {
      source.stop();
      observer.disconnect();
      scroller.removeEventListener("scroll", track);
    };
  }, []);

  function jump(entry: Heading) {
    const scroller = viewport.current!;
    scroller.scrollTop += distance(scroller, entry) - inset;
    setCurrent(entry);
  }

  return (
    <>
      <style>{styles}</style>
      <div className="views" role="group" aria-label="评审视图">
        <button aria-pressed={!reading} onClick={() => setReading(false)}>原型</button>
        <button aria-pressed={reading} onClick={() => setReading(true)}>文档</button>
      </div>
      <div className="reader">
        {entries.length > 0 && <Contents entries={entries} current={current} jump={jump} reading={reading} />}
        <main ref={viewport} tabIndex={0} aria-label="需求正文">
          <article ref={article} />
        </main>
        {failed && <div role="status" className={ready ? "notice" : "error"}>
          {ready ? "文档暂时无法更新，已保留上次内容" : "无法读取需求文档"}
          <button onClick={() => retry.current?.()}>重试</button>
        </div>}
        {!ready && !failed && <div className="error" role="status">正在读取文档…</div>}
      </div>
    </>
  );
}

export function mountReview() {
  const host = document.createElement("div");
  host.id = "review";
  host.lang = "zh-CN";
  document.body.append(host);
  const root = createRoot(host.attachShadow({ mode: "open" }));
  root.render(<Review />);
  return () => {
    root.unmount();
    host.remove();
    delete document.body.dataset.review;
  };
}
