import { appConfig } from "./app.config";
import { additions } from "./additions";

export type Drama = {
  id: string;
  title: string;
  aliases: string[];
  genre: string;
  episodes: number;
  views: string;
  ongoing?: boolean;
  unavailable?: number[];
  premiered: string;
  supporters: number;
  boosts: number;
  synopsis: string;
};

export const genres: string[] = [
  "All", "Romance", "Revenge", "Fantasy", "Thriller", "Family", "Action", "Historical", "Rom-com", "Crime",
];

export const dramas: Drama[] = [
  {
    id: "vow", title: "The Last Vow", genre: "Romance", episodes: 12, views: "1.28M", ongoing: true,
    aliases: ["One Last Promise", "Before I Say I Do"], premiered: "2026-12-11", supporters: 1286, boosts: 3812,
    synopsis: "Mara writes wedding vows for strangers. Three days before her own ceremony, she gets a rush order from the man who left her at the altar five years ago. His draft begins with a line from a letter she wrote him that night and never sent.",
  },
  {
    id: "heiress", title: "The Heiress Returns", genre: "Revenge", episodes: 67, views: "3.45M",
    aliases: ["Return of the Heiress", "Taking Back the Crown"], premiered: "2026-03-16", supporters: 4278, boosts: 14375,
    synopsis: "Five years ago, Celia’s uncle had her thrown out of the hotel her mother built. Tonight he’s rolling out the red carpet for the mystery investor who can save it. Celia has a new name, a seat on the board and a very short list of people she plans to forgive.",
  },
  {
    id: "summer", title: "Borrowed Summer", genre: "Romance", episodes: 48, views: "986K",
    aliases: ["A Summer on Loan", "Thirty Days by the Sea"], premiered: "2026-07-04", supporters: 943, boosts: 3721,
    synopsis: "A booking mix-up leaves Bea and Nico sharing a beach house for a month. She gets the mornings to paint, he gets the evenings to write, and they leave each other notes on the fridge. By the third week, both are finding excuses to come home early.",
  },
  {
    id: "moon", title: "Blood Moon", genre: "Fantasy", episodes: 36, views: "2.07M", ongoing: true,
    aliases: ["The Crimson Moon", "Wolf of the Eclipse"], premiered: "2026-08-09", supporters: 2612, boosts: 9561,
    synopsis: "Every blood moon, the village bolts its doors and leaves a bowl of milk for the wolf in the woods. This year, Lira catches a barefoot stranger drinking from hers. He knows the name of her missing sister and begs Lira to chain him up before the clouds clear.",
  },
  {
    id: "mistake", title: "Married by Mistake", genre: "Rom-com", episodes: 72, views: "1.65M", unavailable: [7],
    aliases: ["Accidentally Married", "The Wrong Newlyweds"], premiered: "2026-02-14", supporters: 1754, boosts: 4789,
    synopsis: "June and Kit sign as witnesses at their grandparents’ wedding and end up listed as the happy couple. The clerk can fix it on Monday. That gives them one weekend to keep the mix-up quiet, starting with a honeymoon suite their delighted grandparents have already paid for.",
  },
  {
    id: "manila", title: "Midnight in Manila", genre: "Thriller", episodes: 10, views: "842K",
    aliases: ["Manila at Midnight", "The Midnight Caller"], premiered: "2026-04-02", supporters: 818, boosts: 1215,
    synopsis: "At midnight, a woman calls the cab company to report a kidnapping in progress. Dispatcher Ana hears her own voice on the recording. With rain flooding the streets of Manila and one driver still answering his radio, she starts tracing a route that leads straight to her apartment.",
  },
  {
    id: "billionaire", title: "The Billionaire Next Door", genre: "Romance", episodes: 85, views: "4.92M",
    aliases: ["My Billionaire Neighbor", "The Man in 4B"], premiered: "2026-01-21", supporters: 5327, boosts: 8725,
    synopsis: "The new tenant in 4B owns one frying pan and keeps borrowing Isabel’s coffee. He also owns the company planning to tear down their building. When Isabel asks him to help organize a tenants’ meeting, he agrees before he can talk himself out of it.",
  },
  {
    id: "palace", title: "Beyond the Palace", genre: "Historical", episodes: 25, views: "687K", ongoing: true,
    aliases: ["Outside the Palace Walls", "The Queen’s Seamstress"], premiered: "2026-11-27", supporters: 659, boosts: 1158,
    synopsis: "A seamstress finds a map stitched into the lining of the late queen’s gown. The last street on it runs past the house where her father was arrested for treason. To follow it, she must slip out of the palace with the very guard who took him away.",
  },
  {
    id: "mother", title: "A Mother’s Secret", genre: "Family", episodes: 58, views: "923K",
    aliases: ["A Mother's Secret", "Letters to My Daughter"], premiered: "2026-04-25", supporters: 1203, boosts: 2295,
    synopsis: "For as long as Nina can remember, her mother has baked two cakes on her birthday. One goes to the party. The other leaves in a taxi before breakfast. On her twenty-fifth birthday, Nina climbs into the back seat and asks the driver to take the usual route.",
  },
  {
    id: "revenge", title: "Kiss of Revenge", genre: "Thriller", episodes: 62, views: "1.19M",
    aliases: ["A Kiss for Vengeance", "The Alibi"], premiered: "2026-03-31", supporters: 1482, boosts: 4652,
    synopsis: "A kiss caught on a hotel security camera gives Daniel an alibi for murder. His mystery date knows exactly what happened in the minutes before they met. Now she wants him to help her lure the real killer back to the same room, at the same hour.",
  },
  {
    id: "air", title: "Love on Air", genre: "Rom-com", episodes: 18, views: "548K", ongoing: true,
    aliases: ["Love on the Air", "Dial My Heart"], premiered: "2026-12-18", supporters: 614, boosts: 783,
    synopsis: "Radio host Tess has spent six months coaching a shy caller through his crush on a coworker. Then he describes the terrible yellow sweater she wore to work today. Tess is still wearing it, and the entire morning crew has just turned to look at her.",
  },
  {
    id: "fate", title: "A Deal with Fate", genre: "Romance", episodes: 80, views: "2.43M",
    aliases: ["A Bargain with Destiny", "Meet Me in Ten Years"], premiered: "2026-05-12", supporters: 2716, boosts: 3948,
    synopsis: "Stranded at a ferry terminal, two strangers make a deal. If they’re both single in ten years, they’ll meet at the same ticket window and sail away together. Ten years later, Leo arrives with two tickets. Clara is behind the counter, selling the last seats on the boat.",
  },
  {
    id: "wife", title: "Undercover Wife", genre: "Action", episodes: 54, views: "713K",
    aliases: ["My Wife the Spy", "Operation Honeymoon"], premiered: "2026-06-22", supporters: 793, boosts: 1212,
    synopsis: "Agent Vega has spent a year posing as a smuggler’s wife to get aboard his private yacht. Minutes before the raid, her team goes silent and the engines start. Her only way off the boat is a speedboat tied to the stern, and someone has already cut the rope.",
  },
  {
    id: "maybe", title: "My Forever Maybe", genre: "Romance", episodes: 24, views: "386K", ongoing: true,
    aliases: ["Maybe Forever", "Always Almost"], premiered: "2026-10-06", supporters: 352, boosts: 1485,
    synopsis: "Every December, best friends Jo and Sam take a photo in the same booth at the town fair. This year the booth is closing, Sam is moving overseas, and Jo has found a strip of pictures he hid from her. In the last frame he’s holding up a ring.",
  },
  {
    id: "prince", title: "The Lost Prince", genre: "Fantasy", episodes: 70, views: "1.05M",
    aliases: ["The Missing Prince", "Heir of Glass"], premiered: "2026-06-01", supporters: 1152, boosts: 2913,
    synopsis: "A glassblower’s apprentice can see a boy trapped in every mirror he makes. When the king offers a fortune for his missing son, the apprentice recognizes the face on the posters. The boy has one request before he’ll step through the glass. Hide him from the king.",
  },
  {
    id: "storm", title: "After the Storm", genre: "Family", episodes: 50, views: "595K",
    aliases: ["When the Rain Stops", "The House We Left"], premiered: "2026-11-02", supporters: 687, boosts: 957,
    synopsis: "A typhoon takes the roof off their childhood home and brings three estranged sisters back to the island. The eldest wants to sell. The youngest has already ordered tiles. Then a neighbor arrives with a spare key and a little boy who calls their father Dad.",
  },
  {
    id: "bride", title: "His Secret Bride", genre: "Romance", episodes: 8, views: "218K", ongoing: true,
    aliases: ["The Hidden Bride", "Our Quiet Wedding"], premiered: "2026-12-22", supporters: 236, boosts: 625,
    synopsis: "Lena and film star Julian managed to keep their courthouse wedding quiet for two years. Now his studio has hired her to photograph his engagement to a co-star. Julian says the engagement is for publicity, but the ring on the actress’s finger once belonged to Lena’s grandmother.",
  },
  {
    id: "cross", title: "Double Cross", genre: "Crime", episodes: 44, views: "632K",
    aliases: ["Double-Crossed", "Two Thieves"], premiered: "2026-09-15", supporters: 726, boosts: 1226,
    synopsis: "Two thieves break into the same bank vault on the same night. Each has been paid to steal a different half of a ledger. When the vault door locks behind them, they compare instructions and discover that both were promised a bonus for leaving the other one inside.",
  },
  ...additions,
];

for (const drama of dramas) {
  const seasons = appConfig.seriesDetails[drama.id]?.seasons;
  if (seasons?.length) {
    drama.episodes = seasons.reduce((total, s) => total + s.count, 0);
    drama.ongoing = seasons[seasons.length - 1].ongoing;
  }
}

export const catalog = Object.fromEntries(dramas.map(drama => [drama.id, drama]));
// This sample release is also reachable from its clean episode link.
const params = new URLSearchParams(location.search);
export const sharedRelease = params.get("share") === "episode" &&
  params.get("drama") === "vow" && params.get("ep") === "13";
if (params.get("demo") === "new-round" || sharedRelease) catalog.vow.episodes = 13;

const { rankings, snapshot, trendingLimit } = appConfig.explore;
const newestFirst = (a: Drama, b: Drama) => b.premiered.localeCompare(a.premiered);
const ranked = dramas.filter(drama => snapshot[drama.id]);
export const collections = {
  Trending: [...ranked].sort((a, b) => snapshot[b.id].viewers - snapshot[a.id].viewers).slice(0, trendingLimit),
  New: [...dramas].sort(newestFirst),
};

export type Category = keyof typeof collections | "Most Boosted";
export const categories: Category[] = [...rankings, "New"];

export function episodeCount(drama: Drama) {
  return drama.ongoing ? `Up to Ep ${drama.episodes}` : `${drama.episodes} episodes`;
}

export type Viewing = {
  drama: Drama;
  episode: number;
  seconds: number;
  duration: number;
  watchedAt: number;
};

export function timestamp(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, "0")).join(":");
}
