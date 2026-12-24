import type { Entry } from "../player/config";
import type { CommentItem } from "./community";

const now = Date.now();
const portraits: Record<string, string> = {
  bea_reads: "./art/avatar.jpg", caloy: "./art/manila.jpg", "mae.luna": "./art/vow.jpg",
};
const vip = new Set(["bea_reads", "tinatalks", "enzo_24", "cinema.ana", "crispykiko"]);

export function viewerProfile(name: string) {
  return { id: "viewer-" + name, name, avatar: portraits[name] ?? null, expires: vip.has(name) ? "VIP" : undefined };
}

type Line = [name: string, body: string, minutesAgo: number, flag?: "spoiler" | "deleted"];
const vows: Line[] = [
  ["bea_reads", "That fold in the letter gave him away. Mara folds the corner twice so the ink won’t smudge.", 125],
  ["caloy", "Wait. If he never got her letter, how does he know the exact first line?", 72],
  ["mae.luna", "His draft is dated the day before their wedding. He wrote it before he walked out.", 97, "spoiler"],
  ["tinatalks", "I thought she’d cross out the line. Instead she asked him if the bride liked it. Grabe, Mara.", 53],
  ["sammie", "The way the pen just hovers over the paper. I felt that.", 5],
  ["nico_onfilm", "The real love story is between Mara and that one fountain pen.", 35],
  ["pia.mnl", "My mom writes vows for couples here in Cebu. The first thing she asks is what they want their partner to remember on a bad day. I keep thinking about what Mara would say if someone finally asked her that question.", 154],
  ["enzo_24", "Five years and he still orders his coffee the way she makes it 😭", 86],
  ["kyla", "Team tell your fiancé before he finds out at the altar.", 41],
  ["mikamakes", "I paused on the envelope. The return address is the old chapel!", 132, "spoiler"],
  ["cinema.ana", "That little piano melody is the same one from episode 1, just slower.", 172],
  ["tala", "Sana all may closure. I’m still waiting for mine.", 22],
  ["crispykiko", "Her sister knew. Look at her face when the courier arrives.", 212],
  ["luis", "I’m watching this on the bus and almost missed my stop.", 60],
  ["javi", "", 194, "deleted"],
  ["jane", "I love that she charges him the rush fee anyway 😂", 168],
  ["miles", "Anyone else here after watching the first episode again? He calls her by that nickname in the very first scene.", 46],
  ["riri", "She can write a promise for everyone except herself.", 26],
  ["lola_loves", "We kept our wedding letters for 32 years. Some days I only have to open the drawer to remember how nervous we were.", 201],
  ["charm", "The flowers on her desk are the ones she picked out for their wedding.", 175],
  ["gelo", "I owe my sister an apology. She called this in episode 3.", 12],
  ["kim_cee", "Is it just me or did the receptionist recognize his voice too?", 19],
  ["louise", "Please let Mara read the last page before she says yes.", 8],
];
const conversations: Record<string, Line[]> = {
  "vow:12": [
    ["mae.luna", "How can they stop right when she opens the last envelope?", 25],
    ["tinatalks", "I need episode 13 tonight. Hindi ako makatulog.", 62],
    ["bea_reads", "It’s her own handwriting this time.", 114, "spoiler"],
  ],
  "manila:1": [
    ["caloy", "The first time I heard the voice on the phone I had to rewind.", 64],
    ["pia.mnl", "Anyone else checking the plate number of every cab now?", 9],
    ["sammie", "The woman calling is Ana. Listen to how she says the street name.", 28, "spoiler"],
  ],
  "summer:2": [["kyla", "Those fridge notes are getting longer every day.", 40], ["tala", "Bea, paint the sunset with him already.", 28]],
  "vow:all": [["bea_reads", "Seeing all the letters together makes me think Mara knew from the start.", 95], ["kim_cee", "Which episode is the scene at the chapel from?", 42]],
};

export function samples(entry: Entry, thread: string): CommentItem[] {
  if (thread === "vow:9") return [];
  function row(id: string, [name, text, minutes, flag]: Line, score: number, parentId?: string): CommentItem {
    return {
      id, thread, showId: entry.show.id, episode: entry.episode, text,
      createdAt: now - minutes * 60_000, mine: false, score, parentId,
      author: viewerProfile(name),
      spoiler: flag === "spoiler", deleted: flag === "deleted",
    };
  }
  if (thread === "vow:8") {
    const items = vows.map((line, i) => row(i === 0 ? "v8-letter" : line[3] === "deleted" ? "v8-deleted" : "v8-" + i, line, 100 - i));
    return items.concat([
      row("ax-response", ["bea_reads", "I kept hoping she’d finish his name. That pause said everything.", 7], 1, "ax-post"),
      row("fold-1", ["tala", "I missed that! Going back to look.", 117], 1, "v8-letter"),
      row("fold-2", ["nico_onfilm", "They showed her doing it at the print shop too.", 109], 2, "v8-letter"),
      row("ink-1", ["tinatalks", "I think her sister delivered it.", 60], 2, "v8-1"),
      row("ink-2", ["luis", "The blue envelope is still in his car.", 43], 1, "v8-1"),
    ]);
  }
  const lines: Line[] = conversations[thread] ?? [
    ["cinema.ana", "I had to watch that last look twice.", 123],
    ["jane", "That pause before the music comes back in… ang galing.", 74],
    ["louise", entry.episode === entry.show.episodes ? "I wasn’t ready for that ending." : "Just one more episode, I said an hour ago.", 38],
  ];
  return lines.map((line, i) => row(thread + "-" + i, line, 10 - i));
}
