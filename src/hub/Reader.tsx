import { HubPage } from "./Hub";

export const policies = ["Terms of Service", "Privacy Policy", "Community Guidelines"] as const;
type Policy = typeof policies[number];

// Illustrative copy for the local prototype only.
const chapters: Record<Policy, [string, string][]> = {
  "Terms of Service": [
    ["Watching ShortDrama", "Choose any available episode to start watching. You can browse the catalog, save dramas and keep a watch history as a guest. An episode’s availability can change after you save it."],
    ["Using an account", "Log in to post a comment or manage your account. Choose a nickname you’re comfortable sharing with other viewers. Keep your verification code private and log out when using a shared device."],
    ["Saving your place", "When you create an account, your guest watch history, saved dramas and notification preferences move to the new account. When you sign in to an existing account, you’ll see its own library."],
    ["Sharing dramas", "Use the share menu to send someone a link to a drama or episode. Your personal viewing history and account details stay out of the link."],
    ["Community participation", "Please follow the Community Guidelines when posting or replying. A comment may be reviewed before it appears to others. You can delete your own comments from My comments."],
    ["Membership and payments", "Membership and payment information shown in this preview is for demonstration. No charges are made. You can review the example notices in your Inbox."],
    ["Questions about the service", "Open Help & feedback from Me to browse common questions or describe a problem. Include the drama title and episode number when reporting a playback issue."],
  ],
  "Privacy Policy": [
    ["Guest activity", "This preview keeps your watch history, playback position, saved dramas and notification preferences in this browser. Other people who use the same browser may be able to see your guest activity."],
    ["Account information", "Your nickname and photo appear next to your comments. The account management screen shows a masked phone number and which sign-in methods are linked. This demo uses simulated verification and authorization."],
    ["Your library", "New accounts take over the current guest library. Returning accounts open their own library and leave guest records on this device. Logging out restores any remaining guest records."],
    ["Notifications", "The notification permission belongs to the device. Each account keeps its own notification preferences. Turning off a push category doesn’t mark Inbox messages as read."],
    ["Comments and replies", "Other viewers can see published comments and replies. Comments under review are visible to their author. Blocking a viewer hides their comments from your view."],
    ["Support requests", "Your request can include a description, screenshots and a contact email. Check screenshots for private information before attaching them. This preview stores submissions locally and sends no email."],
    ["Your choices", "Visit Settings to change your preferences, clear your watch history or manage linked accounts. Clearing watch history removes playback positions while keeping your saved dramas."],
  ],
  "Community Guidelines": [
    ["Respect other viewers", "Talk about the story and its characters. People can enjoy the same scene for different reasons. Disagree with an idea without insulting the person who posted it."],
    ["Give others time to catch up", "Keep major reveals in the discussion for the episode where they happen. If you mention a later scene, add a spoiler warning and the episode number before describing the twist."],
    ["Protect personal information", "Keep phone numbers, addresses, verification codes and private conversations out of comments. Ask before sharing someone else’s personal details or images."],
    ["Keep conversations safe", "Do not threaten, harass or target other viewers. Avoid hateful language and unwanted sexual remarks. You can block someone from their comment menu and manage the list in Settings."],
    ["Stay on topic", "Post your reaction once in the relevant discussion. Repeated messages, promotional links and impersonation make it harder for other viewers to follow a conversation."],
    ["Comment reviews", "A comment marked Under review is visible to you while it is being checked. If a comment can’t be posted, read the prompt, edit your message and try again."],
    ["Getting help", "Choose Contact support on a comment to start a feedback request with the drama, episode and comment number already attached. Describe what happened without sharing sensitive information."],
  ],
};

export function Reader({ title }: { title: Policy }) {
  return (
    <HubPage title={title}>
      <article className="policy-reader">
        <p>Preview text only. This is a sample document.</p>
        {chapters[title].map(([heading, text]) =>
          <section key={heading}><h3>{heading}</h3><p>{text}</p></section>)}
      </article>
    </HubPage>
  );
}

export function About() {
  return (
    <HubPage title="About ShortDrama">
      <div className="about-drama">
        <div className="login-wordmark">Short<span>Drama</span></div>
        <p>Version 1.0.0</p>
        <p>Watch short dramas, save your favorites and join the conversation after each episode.</p>
      </div>
    </HubPage>
  );
}
