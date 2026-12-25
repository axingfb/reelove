// 每部剧一条快照，汇总所有季与集。快照不含本机贡献，展示时叠加本机用户的近 7 天有效分。
type RankingStats = {
  viewers: number;       // 近 7 天有效观看正片的独立人数
  boostPoints: number;   // 近 7 天衰减后的顶剧分
  boosters: number;      // 近 7 天独立顶剧人数
  recentBoosters: number; // 近 24 小时独立顶剧人数
};

export const rankingSnapshot: Record<string, RankingStats> = {
  vow:         { viewers: 283409, boostPoints: 19429, boosters: 16308, recentBoosters: 4023 },
  heiress:     { viewers: 147317, boostPoints: 35828, boosters: 32796, recentBoosters: 7135 },
  summer:      { viewers: 205702, boostPoints: 1736, boosters: 1491, recentBoosters: 325 },
  moon:        { viewers: 116242, boostPoints: 19429, boosters: 18256, recentBoosters: 4821 },
  mistake:     { viewers: 62392, boostPoints: 2814, boosters: 2555, recentBoosters: 530 },
  manila:      { viewers: 156342, boostPoints: 800, boosters: 724, recentBoosters: 129 },
  billionaire: { viewers: 94872, boostPoints: 4810, boosters: 4204, recentBoosters: 862 },
  palace:      { viewers: 139209, boostPoints: 976, boosters: 947, recentBoosters: 165 },
  mother:      { viewers: 47721, boostPoints: 941, boosters: 831, recentBoosters: 213 },
  revenge:     { viewers: 85677, boostPoints: 3121, boosters: 2948, recentBoosters: 784 },
  air:         { viewers: 167526, boostPoints: 553, boosters: 510, recentBoosters: 101 },
  fate:        { viewers: 50789, boostPoints: 1820, boosters: 1512, recentBoosters: 265 },
  wife:        { viewers: 56104, boostPoints: 780, boosters: 705, recentBoosters: 96 },
  maybe:       { viewers: 33206, boostPoints: 860, boosters: 799, recentBoosters: 134 },
  prince:      { viewers: 89001, boostPoints: 1598, boosters: 1412, recentBoosters: 294 },
  storm:       { viewers: 31705, boostPoints: 488, boosters: 427, recentBoosters: 71 },
  bride:       { viewers: 110613, boostPoints: 341, boosters: 295, recentBoosters: 114 },
  cross:       { viewers: 29521, boostPoints: 775, boosters: 722, recentBoosters: 143 },
  shadows:     { viewers: 246120, boostPoints: 6224, boosters: 5794, recentBoosters: 1049 },
  // 默认第 2 名落后第 1 名一分，连续顶剧两次即可演示换位。
  dante:       { viewers: 130340, boostPoints: 35827, boosters: 31462, recentBoosters: 5320 },
  wolf:        { viewers: 108112, boostPoints: 1934, boosters: 1658, recentBoosters: 203 },
  carter:      { viewers: 76096, boostPoints: 931, boosters: 854, recentBoosters: 178 },
  christmas:   { viewers: 173296, boostPoints: 1382, boosters: 1236, recentBoosters: 309 },
  hunter:      { viewers: 42073, boostPoints: 900, boosters: 783, recentBoosters: 148 },
  // 三组同分样例分别由近 7 天人数、近 24 小时人数和首次上架时间决定先后。
  heart:       { viewers: 188147, boostPoints: 2421, boosters: 2278, recentBoosters: 501 },
  blind:       { viewers: 57195, boostPoints: 2421, boosters: 2350, recentBoosters: 486 },
  royal:       { viewers: 65489, boostPoints: 2316, boosters: 2158, recentBoosters: 301 },
  quarterback: { viewers: 79181, boostPoints: 2316, boosters: 2158, recentBoosters: 421 },
  swan:        { viewers: 95300, boostPoints: 2130, boosters: 2067, recentBoosters: 368 },
  surgeon:     { viewers: 77421, boostPoints: 2130, boosters: 2067, recentBoosters: 368 },
};
