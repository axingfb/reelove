import { useRef, useState, type FormEvent } from "react";
import { CaretDownIcon, ChatTeardropTextIcon, PlusIcon, XCircleIcon } from "@phosphor-icons/react";
import { useAccount } from "../auth/Account";
import { appConfig } from "../app.config";
import { vip } from "../commerce/config";
import { Cover } from "../components";
import { catalog } from "../data";
import { HubPage, useHub } from "../hub/Hub";
import {
  issues, submitFeedback, useFeedback, type CommentContext, type Feedback, type Issue, type PurchaseContext,
} from "./model";

export function SentTime({ time }: { time: number }) {
  const date = new Date(time);
  return <time dateTime={date.toISOString()}>{date.toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  })}</time>;
}

function Source({ context }: { context: CommentContext }) {
  const drama = catalog[context.showId];
  return (
    <div className="feedback-source">
      {drama && <Cover drama={drama} />}
      <div>{drama?.title ?? "Drama unavailable"} · Ep {context.episode}
        <p>Comment #{context.commentId}</p>
      </div>
    </div>
  );
}

function PurchaseSource({ purchase }: { purchase: PurchaseContext }) {
  return (
    <div className="feedback-source">
      <div>{purchase.kind === "vip" ? purchase.productName ?? vip.name : "Tip"} · ₱{purchase.amount} · {purchase.method}
        <p>Order ID {purchase.id}</p>
      </div>
    </div>
  );
}

const { maxImages } = appConfig.support;

// Fit a local preview into the browser demo store without retaining file metadata.
async function loadImage(file: File) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const scale = Math.min(1, 1080 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image unavailable");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

function Screenshot({ src, index, remove }: { src: string; index: number; remove?: () => void }) {
  const { push } = useHub();
  const label = "Screenshot " + (index + 1);
  return (
    <div className="feedback-image">
      <button type="button" aria-label={"View screenshot " + (index + 1)} onClick={() =>
        push(<HubPage title={label}><img src={src} className="support-preview" alt={label} /></HubPage>)}>
        <img src={src} alt={label} />
      </button>
      {remove && <button type="button" className="feedback-remove" aria-label={"Remove screenshot " + (index + 1)}
        onClick={remove}><XCircleIcon weight="fill" size={22} /></button>}
    </div>
  );
}

export function FeedbackForm({ context, purchase }: { context?: CommentContext; purchase?: PurchaseContext }) {
  const { back, replace } = useHub();
  const { notify } = useAccount();
  const [issue, setIssue] = useState<Issue>(context ? "Comments" : purchase ? "Payment" : "Playback");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [invalidEmail, setInvalidEmail] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  async function attach(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    if (!files.length) return;
    input.value = "";
    const available = maxImages - images.length;
    setLoading(true);
    const loaded = await Promise.allSettled(files.slice(0, available).map(loadImage));
    if (!input.isConnected) return;
    setLoading(false);
    const valid = loaded.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
    setImages(current => [...current, ...valid]);
    if (valid.length < loaded.length) notify("Couldn’t open an image. Choose another file.");
    else if (files.length > available) notify(`You can attach up to ${maxImages} ${maxImages === 1 ? "screenshot" : "screenshots"}.`);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!description.trim() || loading || !event.currentTarget.checkValidity()) return;
    const time = Date.now();
    submitFeedback({ id: String(time), time, issue, status: "Submitted", description: description.trim(),
      context, purchase, screenshots: images, email: email.trim() || undefined });
    notify("Feedback submitted");
    if (context || purchase) back();
    else replace(<FeedbackList />);
  }

  return (
    <HubPage title="Submit feedback" className="feedback-page" footer={
      <button form="feedback-form" className="feedback-submit" disabled={!description.trim() || loading}>Submit</button>
    }>
      <form id="feedback-form" onSubmit={submit}>
        {purchase && <PurchaseSource purchase={purchase} />}
        {context && <Source context={context} />}
        <label htmlFor="feedback-issue">Issue type</label>
        <div className="feedback-choice">
          <select id="feedback-issue" value={issue} onChange={event => setIssue(event.target.value as Issue)}>
            {issues.map(type => <option key={type}>{type}</option>)}
          </select>
          <CaretDownIcon size={17} />
        </div>
        <label htmlFor="feedback-description">Description</label>
        <textarea id="feedback-description" required rows={5} placeholder="Tell us what happened…"
          value={description} onChange={event => setDescription(event.target.value)} />
        <div className="feedback-label">Screenshots<span>{images.length}/{maxImages}</span></div>
        <div className="feedback-images">
          {images.map((src, i) => <Screenshot src={src} key={i} index={i}
            remove={() => setImages(current => current.filter((_, index) => index !== i))} />)}
          {images.length < maxImages && <button className="feedback-add" aria-label="Add screenshots" type="button"
            disabled={loading} onClick={() => picker.current?.click()}><PlusIcon size={23} /></button>}
        </div>
        <input hidden ref={picker} type="file" aria-label="Choose screenshots" accept="image/*" multiple
          onChange={event => void attach(event.currentTarget)} />
        <label htmlFor="feedback-email">Contact email <span>Optional</span></label>
        <input type="email" id="feedback-email" inputMode="email" autoComplete="off" value={email}
          aria-invalid={invalidEmail} aria-describedby={invalidEmail ? "email-error" : undefined}
          onChange={event => { setEmail(event.target.value); setInvalidEmail(false); }}
          onInvalid={event => { event.preventDefault(); setInvalidEmail(true); event.currentTarget.focus(); }}
          onBlur={event => setInvalidEmail(!event.currentTarget.validity.valid)} />
        {invalidEmail && <p role="alert" id="email-error">Enter a valid email address.</p>}
      </form>
    </HubPage>
  );
}

function FeedbackHeading({ ticket }: { ticket: Feedback }) {
  return (
    <div className="feedback-heading">
      <h3>{ticket.issue}</h3><span data-status={ticket.status}>{ticket.status}</span>
    </div>
  );
}

export function FeedbackList() {
  const tickets = useFeedback();
  const { push } = useHub();
  return (
    <HubPage title="My feedback">
      {tickets.length ?
        <ul className="feedback-list">
          {tickets.map(ticket =>
            <li key={ticket.id}>
              <button onClick={() => push(<FeedbackDetail ticket={ticket} />)}>
                <FeedbackHeading ticket={ticket} />
                <p className="support-summary">{ticket.description}</p>
                <SentTime time={ticket.time} />
              </button>
            </li>
          )}
        </ul> :
        <div className="support-empty"><ChatTeardropTextIcon weight="duotone" size={48} />No feedback yet</div>}
    </HubPage>
  );
}

export function FeedbackDetail({ ticket }: { ticket: Feedback }) {
  return (
    <HubPage title="Feedback details">
      <article className="feedback-detail">
        <FeedbackHeading ticket={ticket} />
        <SentTime time={ticket.time} />
        {ticket.purchase && <PurchaseSource purchase={ticket.purchase} />}
        {ticket.context && <Source context={ticket.context} />}
        <p>{ticket.description}</p>
        {!!ticket.screenshots?.length && <div className="feedback-images">
          {ticket.screenshots.map((src, i) => <Screenshot key={i} src={src} index={i} />)}
        </div>}
        {ticket.email && <p className="feedback-contact">Contact email<br />{ticket.email}</p>}
        {ticket.reply &&
          <section className="support-reply">
            <h3>ShortDrama Support</h3><p>{ticket.reply}</p>
          </section>}
      </article>
    </HubPage>
  );
}
