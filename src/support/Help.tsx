import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import { HubPage, useHub } from "../hub/Hub";
import { FeedbackForm, FeedbackList } from "./Feedback";

const questions = [
  ["Can I watch every episode for free?",
    "Yes. You can watch a drama from start to finish as a guest. Open Episodes in the player to choose where to start."],
  ["Why won’t my video play?",
    "Check your connection and tap Retry. If the same scene keeps freezing, send us the drama title, episode number and time in the video."],
  ["How do I pick up where I left off?",
    "Open My List and tap the drama under History. If you finished an episode, playback starts with the next available one."],
  ["Where are my saved dramas?",
    "Tap the bookmark in the player or on a drama’s details page. You’ll find the drama under Saved in My List. Tap the bookmark again to remove it."],
  ["How do I log in?",
    "Open Me and tap Log in. Enter your phone number and the verification code, or use Facebook, Google or Apple. Use the same method each time, or link another one in Account management."],
  ["What happens to my guest history when I log in?",
    "A new account takes over your guest watch history, saved dramas and episode alerts. An existing account opens its own list. Log out to see the guest list you left on this device."],
  ["How do I get alerts for new episodes?",
    "Tap Notify me in Episodes for an ongoing drama. To receive alerts, allow notifications on this device and turn on New episode notifications under Me, then Episode alerts."],
  ["How do I stop alerts for just one drama?",
    "Open Episode alerts in Me and tap the bell next to the title. The drama stays in your saved list if you bookmarked it."],
  ["What’s included with VIP?",
    "Monthly VIP includes ad-free viewing, a comment badge and an exclusive avatar frame. Tap Monthly VIP in Me to check the expiry date. Each purchase adds one month. There’s no automatic renewal."],
  ["Can I use VIP on another device?",
    "Log in with the same ShortDrama account to see your VIP status and purchases. If an app purchase is missing, open Monthly VIP and tap Restore purchases."],
  ["How do I send a gift?",
    "Open Episodes in the player and tap Tip on a participating drama. Choose a gift, log in if asked, then check the amount and recipient before you pay. Gifts and Boosts are separate."],
  ["Where can I find my receipts?",
    "Go to Me and open Purchases. Choose VIP or Tips to filter your orders. Tap an order to check its payment method, amount and status."],
  ["Why is my payment still processing?",
    "The payment provider hasn’t confirmed the result yet. You can keep watching. Open the order in Purchases and tap Refresh status to check it again without paying twice."],
  ["How do I ask about a refund?",
    "Open the successful order in Purchases, read Refund policy and tap Get help. The order details are included. Describe the issue and follow the reply in My feedback. You can track any refund on the original order."],
  ["How do I report a comment?",
    "Open the menu on the comment and tap Contact support. The form includes the drama, episode and comment ID. Describe what happened before you submit it."],
];

export function Help() {
  const { push } = useHub();
  return (
    <HubPage title="Help & feedback" className="help-page">
      <h3>Feedback</h3>
      <div className="help-group">
        <button onClick={() => push(<FeedbackForm />)}>Submit feedback<CaretRightIcon size={15} /></button>
        <button onClick={() => push(<FeedbackList />)}>My feedback<CaretRightIcon size={15} /></button>
      </div>
      <h3>FAQ</h3>
      <div className="help-group">
        {questions.map(([question, answer]) =>
          <details key={question}>
            <summary>{question}<CaretDownIcon size={16} /></summary>
            <p>{answer}</p>
          </details>
        )}
      </div>
    </HubPage>
  );
}
