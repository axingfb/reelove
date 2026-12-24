import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowUpIcon, CaretDownIcon, CaretUpIcon, ChatCircleDotsIcon,
  DotsThreeIcon, EyeSlashIcon, UserIcon, XIcon,
} from "@phosphor-icons/react";
import { useAccount } from "../auth/Account";
import type { Profile } from "../auth/demo";
import type { Entry } from "../player/config";
import { BottomSheet } from "../player/EpisodeSheet";
import { useHub } from "../hub/Hub";
import { Reader } from "../hub/Reader";
import { FeedbackForm } from "../hub/screens";
import {
  acceptGuidelines, blockUser, deleteComment, postComment, relativeTime,
  useComments, type CommentItem,
} from "./community";
import "./comments.css";

type Props = { entry: Entry; focusId?: string; close: () => void };
type Dialog = { kind: "Community Guidelines" } | {
  kind: "Comment options" | "Delete comment?";
  item: CommentItem;
};
const errors = {
  failed: "Couldn’t send your comment.",
  rules: "This comment doesn’t follow our Community Guidelines.",
  frequent: "You’re commenting too quickly. Try again in a moment.",
  deleted: "The original comment was deleted.",
};

export function Avatar({ author }: { author: Profile | null }) {
  const initial = author && Array.from(author.name)[0]?.toUpperCase();
  return (
    <span aria-hidden="true" className={author?.expires ? "comment-avatar vip-ring" : "comment-avatar"}>
      {author?.avatar ? <img src={author.avatar} alt="" /> :
        initial ? <span data-tone={initial.codePointAt(0)! % 5}>{initial}</span> : <UserIcon weight="fill" size={21} />}
    </span>
  );
}

function CommentRow({ item, focused, reply, options }: {
  item: CommentItem; focused: boolean; reply: () => void; options: () => void;
}) {
  const [revealed, reveal] = useState(false);
  const { author, deleted } = item;
  return (
    <div className="comment-row" data-comment-id={item.id} data-focus={focused || undefined}>
      <Avatar author={deleted ? null : author} />
      {deleted ? <p className="comment-deleted">This comment was deleted.</p> :
        <div className="comment-copy">
          <div className="comment-byline">
            <strong>{author.name}</strong>
            {author.expires && <span className="vip-badge">VIP</span>}
            {item.mine && <span>You</span>}
            <button aria-label={`More options for ${author.name}’s comment`} onClick={options}>
              <DotsThreeIcon size={23} weight="bold" />
            </button>
          </div>
          {item.spoiler && !revealed ?
            <button className="comment-spoiler" onClick={() => reveal(true)}>
              <EyeSlashIcon size={16} />Spoiler · Tap to reveal
            </button> :
            <p>{item.replyTo && <strong>@{item.replyTo} </strong>}{item.text}</p>}
          <div className="comment-meta">
            <time dateTime={new Date(item.createdAt).toISOString()}>{relativeTime(item.createdAt)}</time>
            {item.review ? <span>Under review</span> : <button onClick={reply}>Reply</button>}
          </div>
        </div>}
    </div>
  );
}

function CommentsHeader({ count, close, latest, sort }: {
  count: number; close: () => void; latest: boolean; sort: (latest: boolean) => void;
}) {
  const drag = useRef<{ id: number; y: number; scale: number; distance: number }>(null);
  function begin(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const node = event.currentTarget;
    drag.current = {
      id: event.pointerId, y: event.clientY, distance: 0,
      scale: node.getBoundingClientRect().height / node.offsetHeight,
    };
  }
  function move(event: PointerEvent<HTMLElement>) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    start.distance = Math.max(0, (event.clientY - start.y) / start.scale);
    if (start.distance > 6) event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.parentElement!.style.translate = `0 ${start.distance}px`;
  }
  function finish(event: PointerEvent<HTMLElement>) {
    if (drag.current?.id !== event.pointerId) return;
    const { distance } = drag.current;
    drag.current = null;
    event.currentTarget.parentElement!.style.translate = "";
    if (event.type === "pointerup" && distance > 55) close();
  }
  return (
    <header className="comments-header" onPointerDown={begin} onPointerMove={move}
      onPointerUp={finish} onPointerCancel={finish}>
      <h2>{count.toLocaleString("en-US")} {count === 1 ? "comment" : "comments"}</h2>
      <button className="comments-close" aria-label="Close comments" onClick={close}><XIcon size={21} /></button>
      <div className="tabs" role="group" aria-label="Sort comments">
        <button aria-pressed={!latest} onClick={() => sort(false)}>Top</button>
        <button aria-pressed={latest} onClick={() => sort(true)}>Latest</button>
      </div>
    </header>
  );
}

export function DeleteConfirmation({ text, cancel, confirm }: {
  text: string; cancel: () => void; confirm: () => void;
}) {
  return (
    <>
      <h2>Delete comment?</h2>
      <p className="comment-quote">{text}</p>
      <div className="comment-choices">
        <button onClick={cancel}>Cancel</button>
        <button onClick={confirm}>Delete</button>
      </div>
    </>
  );
}

export function Comments({ entry, focusId, close }: Props) {
  const { profile, requestLogin, notify } = useAccount();
  const { push } = useHub();
  const { items, count, accepted } = useComments(entry);
  const [latest, setLatest] = useState(false);
  const [expanded, setExpanded] = useState<string[]>(() => {
    const root = items.find(item => item.id === focusId)?.parentId;
    return root ? [root] : focusId && items.some(row => row.parentId === focusId) ? [focusId] : [];
  });
  const [focus, setFocus] = useState(focusId);
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState<CommentItem>();
  const [error, setError] = useState<keyof typeof errors>();
  const [dialog, setDialog] = useState<Dialog>();
  const input = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const threads = items.filter(item => !item.parentId)
    .sort((a, b) => latest ? b.createdAt - a.createdAt : b.score - a.score);
  const replies = new Map<string, CommentItem[]>();
  for (const item of items) {
    if (!item.parentId) continue;
    const group = replies.get(item.parentId) ?? [];
    group.push(item);
    replies.set(item.parentId, group);
  }

  useLayoutEffect(() => {
    const field = input.current!;
    field.style.height = "auto";
    field.style.height = field.scrollHeight + "px";
  }, [draft]);

  useLayoutEffect(() => {
    if (!focus) return;
    const scroller = list.current!;
    const row = scroller.querySelector<HTMLElement>(`[data-comment-id="${CSS.escape(focus)}"]`);
    if (row) scroller.scrollTop = row.offsetTop - Math.max(0, (scroller.clientHeight - row.offsetHeight) / 2);
  }, [focus]);

  // Only a secondary sheet consumes this Back event. The player owns the
  // comments layer and the account provider owns its own login navigation.
  useEffect(() => {
    if (!dialog) return;
    function pop(event: PopStateEvent) {
      event.stopImmediatePropagation();
      setDialog(undefined);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      if (!event.repeat) history.back();
    }
    window.addEventListener("popstate", pop, true);
    window.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("popstate", pop, true);
      window.removeEventListener("keydown", escape, true);
    };
  }, [dialog]);

  function showDialog(next: Dialog) {
    if (!dialog) history.pushState({ ...history.state, commentDialog: true }, "");
    setDialog(next);
  }

  function send() {
    const text = draft.trim();
    if (!text) return;
    if (!profile) return requestLogin(undefined, { preservePlayback: true });
    if (!accepted && dialog?.kind !== "Community Guidelines") return showDialog({ kind: "Community Guidelines" });
    const result = postComment(entry, text, reply);
    if ("error" in result) {
      setError(result.error);
      if (result.error === "deleted") setReply(undefined);
      return;
    }
    setDraft("");
    setReply(undefined);
    setError(undefined);
    const { parentId, id } = result.item;
    if (parentId && !expanded.includes(parentId)) setExpanded([...expanded, parentId]);
    setFocus(id);
  }

  function row(item: CommentItem) {
    return (
      <CommentRow item={item} focused={focus === item.id}
        options={() => showDialog({ kind: "Comment options", item })}
        reply={() => {
          setError(undefined);
          setReply(item);
          input.current?.focus({ preventScroll: true });
        }} />
    );
  }

  return (
    <>
      <section className="comments-panel" role="dialog" aria-label="Comments" inert={!!dialog}
        onWheel={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()}>
        <CommentsHeader count={count} close={close} latest={latest} sort={next => {
          setLatest(next);
          setFocus(undefined);
          list.current!.scrollTop = 0;
        }} />
        <ul className="comments-list scroll" ref={list} aria-label="Comments and replies">
          {!threads.length && <li className="comments-empty">
            <ChatCircleDotsIcon weight="duotone" size={44} />No comments yet
          </li>}
          {threads.map(item => {
            const children = replies.get(item.id) ?? [];
            const open = expanded.includes(item.id);
            return (
              <li className="comment-thread" key={item.id}>
                {row(item)}
                {children.length > 0 && <>
                  <button className="comment-replies" aria-expanded={open} onClick={() => setExpanded(open ?
                    expanded.filter(id => id !== item.id) : [...expanded, item.id])}>
                    {open ? "Hide replies" : `View ${children.length} ${children.length === 1 ? "reply" : "replies"}`}
                    {open ? <CaretUpIcon weight="bold" size={12} /> : <CaretDownIcon weight="bold" size={12} />}
                  </button>
                  {open && <ul className="comment-children">
                    {children.sort((a, b) => a.createdAt - b.createdAt).map(child =>
                      <li key={child.id}>{row(child)}</li>)}
                  </ul>}
                </>}
              </li>
            );
          })}
        </ul>
        <form className="comments-composer" onSubmit={event => { event.preventDefault(); send(); }}>
          {reply && <div className="comment-replying">
            <span>Replying to @{reply.author.name}</span>
            <button type="button" aria-label="Cancel reply" onClick={() => {
              setReply(undefined);
              setError(undefined);
            }}><XIcon size={17} /></button>
          </div>}
          {error && <div role="alert" className="comment-error">
            {errors[error]}
            {error === "failed" && <button type="submit">Retry</button>}
          </div>}
          <div className="comment-field">
            <Avatar author={profile}/>
            <textarea rows={1} ref={input} aria-label="Add a comment" placeholder="Add a comment..." value={draft}
              onChange={event => { setDraft(event.target.value); setError(undefined); }} />
            <button aria-label="Send comment" type="submit" disabled={!draft.trim()}>
              <ArrowUpIcon weight="bold" size={19} />
            </button>
          </div>
        </form>
      </section>
      {dialog &&
        <BottomSheet className="comment-dialog" label={dialog.kind} onClose={() => history.back()}>
          <div className="sheet-scroll">
            {dialog.kind === "Community Guidelines" && <>
              <h2>Community Guidelines</h2>
              <p>Be kind to other viewers. Keep personal details private and avoid spam, harassment and spoilers.</p>
              <button className="guidelines-link" onClick={() => push(<Reader title="Community Guidelines" />)}>
                Read Community Guidelines
              </button>
              <div className="comment-choices">
                <button onClick={() => history.back()}>Cancel</button>
                <button onClick={() => { acceptGuidelines(); history.back(); send(); }}>Accept &amp; post</button>
              </div>
            </>}
            {dialog.kind === "Comment options" && <>
              <p className="comment-quote">{dialog.item.spoiler ? `Spoiler by @${dialog.item.author.name}` : dialog.item.text}</p>
              {dialog.item.mine ?
                <button className="comment-danger" onClick={() => showDialog({ ...dialog, kind: "Delete comment?" })}>Delete</button> :
                <>
                  <button onClick={() => {
                    blockUser(dialog.item.author.id);
                    if (reply?.author.id === dialog.item.author.id) setReply(undefined);
                    notify("User blocked");
                    history.back();
                  }}>Block user</button>
                  <button onClick={() => {
                    const context = { showId: entry.show.id, episode: entry.episode, commentId: dialog.item.id };
                    setDialog(undefined);
                    push(<FeedbackForm context={context} />, { reuse: true });
                  }}>Contact support</button>
                </>}
              <button onClick={() => history.back()}>Cancel</button>
            </>}
            {dialog.kind === "Delete comment?" &&
              <DeleteConfirmation text={dialog.item.text} cancel={() => history.back()} confirm={() => {
                const removed = deleteComment(dialog.item.id);
                if (reply?.id === dialog.item.id) setReply(undefined);
                notify(removed ? "Comment deleted" : "Comment unavailable");
                history.back();
              }} />}
          </div>
        </BottomSheet>}
    </>
  );
}
