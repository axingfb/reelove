import type { Drama } from "../data";

// 分季集数按播出顺序累加为播放器内部编号，单季默认读取目录。
export const seriesDetails: Record<string, { themes: string[]; seasons?: { count: number; ongoing: boolean }[] }> = {
  vow: { seasons: [{ count: 12, ongoing: true }], themes: ["Second chances", "Wedding", "Lost letters"] },
  heiress: { themes: ["Hidden identity", "Family feud", "Comeback"], seasons: [{ count: 35, ongoing: false }, { count: 32, ongoing: false }] },
  summer: { themes: ["Roommates", "Beach town", "Slow burn"] },
  moon: { seasons: [{ count: 24, ongoing: false }, { count: 12, ongoing: true }], themes: ["Werewolf", "Missing sister", "Village curse"] },
  mistake: { themes: ["Accidental marriage", "Honeymoon"] },
  manila: { seasons: [{ count: 10, ongoing: false }], themes: ["Mystery call", "Kidnapping", "Night shift"] },
  billionaire: { themes: ["Secret billionaire", "Neighbors"] },
  palace: { themes: ["Palace intrigue", "Treason", "Royal guard"] },
  mother: { themes: ["Family secrets", "Mother & daughter"] },
  revenge: { themes: ["Murder mystery", "Revenge", "Alibi"] },
  air: { themes: ["Office romance", "Crush", "Radio"] },
  fate: { themes: ["Reunion", "Destiny", "Missed connections"] },
  wife: { themes: ["Undercover", "Espionage", "Survival"] },
  maybe: { themes: ["Friends to lovers", "Hometown", "Proposal"] },
  prince: { themes: ["Royal secret", "Magic mirror", "Missing heir"] },
  storm: { themes: ["Sisters", "Homecoming", "Family secrets"] },
  bride: { themes: ["Secret marriage", "Celebrity", "Betrayal"] },
  cross: { themes: ["Heist", "Betrayal", "Rivals"] },
  shadows: { themes: ["Undercover", "Single father", "Espionage"] },
  heart: { themes: ["Cowboy", "Fresh start", "Small town"] },
  swan: { themes: ["Ballet", "Twins", "Sister rivalry"] },
  blind: { themes: ["Fake dating", "College", "Football"] },
  dante: { themes: ["Mafia", "Debt", "Family ties"] },
  royal: { themes: ["Prince in disguise", "Royal wedding"] },
  quarterback: { themes: ["Football", "Lost son", "Family secrets"] },
  wolf: { themes: ["Werewolf", "Rejected mate", "Exile"] },
  carter: { themes: ["Mafia", "On the run", "Forbidden love"] },
  christmas: { themes: ["Royal wedding", "Holidays", "Rivalry"] },
  hunter: { themes: ["Rebirth", "Demons", "Superpowers"] },
  surgeon: { themes: ["Palace intrigue", "Arranged marriage"] },
};

export function seasonsFor(drama: Drama) {
  const configured = seriesDetails[drama.id]?.seasons;
  // Single-season previews can override the catalog count for a new release.
  const seasons = configured && configured.length > 1 ? configured : [{ count: drama.episodes, ongoing: !!drama.ongoing }];
  let end = 0;
  return seasons.map(({ count, ongoing }, i) => {
    const start = end + 1;
    end += count;
    return { number: i + 1, start, end, count, ongoing };
  });
}

export function episodeLabel(drama: Drama, episode: number) {
  const seasons = seasonsFor(drama);
  const season = seasons.find(s => episode <= s.end);
  return season && seasons.length > 1 ? `S${season.number} · Ep ${episode - season.start + 1}` : `Ep ${episode}`;
}
