import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { CaretLeftIcon, ChatCircleDotsIcon, FilmSlateIcon, HeartIcon, TrashIcon } from "@phosphor-icons/react";
import { useAccount } from "../auth/Account";
import { Cover, IconButton, PageHeader } from "../components";
import { catalog } from "../data";
import { Player } from "../ForYou";
import { showFor, type Entry } from "../player/config";
import { BottomSheet } from "../player/EpisodeSheet";
import { DeleteConfirmation } from "./Comments";
import { deleteComment, relativeTime, useMyComments, type CommentItem } from "./community";
import { toggleLike, useLikes } from "./reactions";
import "./activity.css";

export type ActivityPage = "My likes" | "My comments";
type Watch = (showId: string, episode: number, comment?: Pick<CommentItem, "id" | "thread">) => void;

function playableDrama(showId: string, episode: number) {
  const drama = catalog[showId];
  if (drama && episode >= 1 && episode <= drama.episodes && !drama.unavailable?.includes(episode)) return drama;
}

function Poster({ id }: { id: string }) {
  return catalog[id] ? <Cover drama={catalog[id]} /> :
    <div className="cover missing-poster"><FilmSlateIcon size={26} /></div>;
}

function MyLikes({ watch, explore }: { watch: Watch; explore: () => void }) {
  const likes = useLikes();
  if (!likes.length) return (
    <div className="saved-empty">
      <HeartIcon size={54} weight="duotone" />
      <h2>No likes yet</h2>
      <button onClick={explore}>Explore dramas</button>
    </div>
  );

  return (
    <ul className="liked-episodes">
      {likes.map(({ showId, episode }) => {
        const title = catalog[showId]?.title ?? "Drama unavailable";
        return (
          <li key={`${showId}-${episode}`}>
            <button className="liked-episode" onClick={() => watch(showId, episode)}>
              <Poster id={showId} />
              <span className="cover-title">{title}</span>
              <span className="caption">Ep {episode}</span>
            </button>
            <button className="unlike-episode" aria-label={`Unlike ${title}, Ep ${episode}`}
              onClick={() => toggleLike(showId, episode)}>
              <HeartIcon weight="fill" size={22} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

type DeleteTarget = Pick<CommentItem, "id" | "text">;

function MyComments({ watch, remove }: { watch: Watch; remove: (target: DeleteTarget) => void }) {
  const { notify } = useAccount();
  const comments = useMyComments();
  if (!comments.length) return (
    <div className="saved-empty">
      <ChatCircleDotsIcon size={54} weight="duotone" />
      <h2>No comments yet</h2>
    </div>
  );

  return (
    <ul className="my-comment-list">
      {comments.map(({ id, thread, showId, episode, text, quote, replyTo, createdAt, review, unavailable }) =>
        <li key={id}>
          <button className="my-comment" onClick={() => unavailable
            ? notify("The original comment is unavailable.") : watch(showId, episode, { id, thread })}>
            <Poster id={showId} />
            <div className="my-comment-info">
              <h3>{catalog[showId]?.title ?? "Drama unavailable"} <span>· Ep {episode}</span></h3>
              {unavailable ? <blockquote>Original comment unavailable</blockquote> :
                quote && <blockquote>{replyTo && `@${replyTo} · `}{quote}</blockquote>}
              <p>{text}</p>
              <div className="my-comment-meta">
                <time dateTime={new Date(createdAt).toISOString()}>{relativeTime(createdAt)}</time>
                {review && <span>Under review</span>}
                {!playableDrama(showId, episode) && <span>Episode unavailable</span>}
              </div>
            </div>
          </button>
          <IconButton label="Delete comment" icon={TrashIcon} size={19} onClick={() => remove({ id, text })} />
        </li>
      )}
    </ul>
  );
}

type Props = { page: ActivityPage; close: () => void; explore: () => void };

export function MyActivity({ page, close, explore }: Props) {
  const { notify } = useAccount();
  const [player, setPlayer] = useState<{ entry: Entry; focusComment?: string }>();
  const [deleting, setDeleting] = useState<DeleteTarget>();
  const list = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const top = useRef(0);
  const toExplore = useRef(false);

  const watch: Watch = (showId, episode, comment) => {
    const drama = playableDrama(showId, episode);
    if (!drama) {
      notify("This episode is unavailable.");
      return;
    }
    top.current = list.current!.scrollTop;
    if (document.activeElement instanceof HTMLElement) trigger.current = document.activeElement;
    history.pushState({ ...history.state, playerDepth: 1 }, "");
    setPlayer({
      entry: { show: showFor(drama), episode, seconds: 0,
        discussion: comment?.thread === showId + ":all" ? "drama" : undefined },
      focusComment: comment?.id,
    });
  };

  const restore = useEffectEvent(() => {
    if (deleting) return setDeleting(undefined);
    close();
    if (toExplore.current) explore();
  });

  // Keep the same scroll container underneath the player. Only the top layer
  // handles Back, including the comment thread above its episode.
  useLayoutEffect(() => {
    if (player) return;
    const scroll = list.current!;
    scroll.scrollTop = top.current;
    const target = trigger.current?.isConnected ? trigger.current :
      scroll.parentElement?.querySelector<HTMLButtonElement>(".page-header button");
    target?.focus({ preventScroll: true });
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat) return;
      event.preventDefault();
      history.back();
    }
    window.addEventListener("popstate", restore);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("keydown", escape);
    };
  }, [player]);

  return (
    <>
      <div className="account-page activity-page" hidden={!!player} inert={!!deleting}>
        <PageHeader>
          <IconButton icon={CaretLeftIcon} weight="bold" size={23} label="Back" onClick={() => history.back()} />
          <h2>{page}</h2>
        </PageHeader>
        <div className="scroll" ref={list}>
          {page === "My likes" ?
            <MyLikes watch={watch} explore={() => { toExplore.current = true; history.back(); }} /> :
            <MyComments watch={watch} remove={target => {
              history.pushState({ ...history.state, deleteComment: true }, "");
              setDeleting(target);
            }} />}
        </div>
      </div>
      {deleting &&
        <BottomSheet label="Delete comment?" className="comment-dialog" onClose={() => history.back()}>
          <div className="sheet-scroll">
            <DeleteConfirmation text={deleting.text} cancel={() => history.back()} confirm={() => {
              notify(deleteComment(deleting.id) ? "Comment deleted" : "This comment is unavailable.");
              history.back();
            }} />
          </div>
        </BottomSheet>}
      {player &&
        <Player active start={player.entry} focusComment={player.focusComment} onExit={() => setPlayer(undefined)} />}
    </>
  );
}
