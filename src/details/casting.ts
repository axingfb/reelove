// 演员资料按演员 ID 维护，角色名只存于下面的 cast。粉丝基数不含本机账号。
// portrait 可填 public 下的单张 3:4 肖像路径，或演示图集中的编号（从左到右 1–8）。
// 图集来自内置图像生成工具，以本项目原创 vow、heiress、summer 海报为参照，
// 为虚构演员生成 4 列 2 行棚拍肖像，Cast、演员主页及背景共用同一张照片。
export const headshots = "./art/actors/cast.jpg";
export type Actor = { name: string; portrait: number | string; followers: number; bio: string };

const profiles = {
  maya: {
    name: "Maya Reyes", portrait: 1, followers: 84217,
    bio: "Maya grew up in Cebu and made her stage debut in a school production of Ibong Adarna. She kept a notebook of strangers’ love stories while preparing to play Mara, the wedding vow writer in The Last Vow.",
  },
  lucas: {
    name: "Lucas Cruz", portrait: 2, followers: 65842,
    bio: "Lucas worked behind the camera on music videos before his first screen test in Manila. He plays the man who leaves Mara at the altar in The Last Vow. Off set, he takes portraits of the crew on a film camera.",
  },
  sofia: {
    name: "Sofia Lim", portrait: 3, followers: 114058,
    bio: "Sofia began in repertory theater in Quezon City. For her role as Celia in The Heiress Returns, she spent a week shadowing a hotel manager and learned how to check in a guest in three languages.",
  },
  enzo: {
    name: "Enzo Tan", portrait: 4, followers: 52709,
    bio: "Enzo’s first acting job was a radio comedy in Davao. His first leading role was Nico in Borrowed Summer. He and his co-star wrote the handwritten fridge notes seen throughout the series.",
  },
  rafael: {
    name: "Rafael Diaz", portrait: 5, followers: 37592,
    bio: "Rafael spent twelve years touring with a theater company before moving to television. He often plays fathers with complicated pasts. On weekends he coaches young actors at a community theater in Pasig.",
  },
  nina: {
    name: "Nina Santos", portrait: 6, followers: 43918,
    bio: "Nina started out as a dancer in Iloilo. She took up painting for the role of Bea in Borrowed Summer and still carries a small watercolor kit on location. Her first solo show featured sketches of the cast.",
  },
  elena: {
    name: "Elena Vidal", portrait: 7, followers: 29834,
    bio: "Elena grew up around her family’s neighborhood cinema in Bacolod. She made her screen debut in a student film and has since played mothers, queens and detectives in both English and Filipino.",
  },
  theo: {
    name: "Theo Ramos", portrait: 8, followers: 46785,
    bio: "Theo trained in martial arts before joining a stunt crew in Manila. The director of Midnight in Manila cast him after hearing him read opposite the lead during rehearsals. He still choreographs his own fight scenes.",
  },
};

export const actors: Record<string, Actor> = profiles;
// 剧集 ID 对应一组「演员 ID → 饰演角色」。字段顺序即演员展示顺序，作品列表自动反查。
export const cast: Record<string, Partial<Record<keyof typeof profiles, string>>> = {
  vow: { maya: "Mara", lucas: "Eli", sofia: "Celeste", enzo: "Rafa", elena: "Lourdes", nina: "Cathy" },
  manila: { sofia: "Ana", theo: "Ben", maya: "Grace", rafael: "Capt. Reyes", elena: "Pilar" },
  summer: { nina: "Bea", enzo: "Nico", maya: "Ria", theo: "Caloy", elena: "Tita Tess" },
  heiress: { sofia: "Celia", lucas: "Marco", rafael: "Victor", maya: "Lana", theo: "Paolo" },
  moon: { maya: "Lira", theo: "Dario", nina: "Aya", rafael: "Berto", elena: "Amalia" },
  mistake: { nina: "June", enzo: "Kit", lucas: "Luis", sofia: "Mika", rafael: "Ramon" },
  billionaire: { maya: "Isabel", lucas: "Alex", elena: "Dolores" },
  palace: { sofia: "Sinta", theo: "Isagani", rafael: "The King" },
  mother: { nina: "Nina", elena: "Rosa", rafael: "Tony" },
  revenge: { lucas: "Daniel", sofia: "Andrea", theo: "Jake" },
  air: { nina: "Tess", enzo: "Miko", theo: "Ian" },
  fate: { lucas: "Leo", maya: "Clara", elena: "Carmen" },
  wife: { sofia: "Agent Vega", rafael: "Leo", theo: "Jet" },
  maybe: { nina: "Jo", enzo: "Sam", maya: "Lily" },
  prince: { enzo: "Joaquin", theo: "Felix", rafael: "The King" },
  storm: { sofia: "Dawn", maya: "Cristina", nina: "Belle" },
  bride: { maya: "Lena", lucas: "Julian", sofia: "Rose" },
  cross: { theo: "Jay", enzo: "Ivan", rafael: "Fred" },
  shadows: { rafael: "Adam Hawke", sofia: "Mia" },
  heart: { maya: "Wren", lucas: "Anders" },
  swan: { sofia: "Celine & Vera", elena: "Olivia" },
  blind: { nina: "Giana", enzo: "Clay" },
  dante: { rafael: "Dante", sofia: "Kat" },
  royal: { maya: "Sasha", enzo: "Prince Leo" },
  quarterback: { enzo: "Asher", theo: "Wyatt", rafael: "Coach Lee" },
  wolf: { nina: "Aria", theo: "Reid" },
  carter: { maya: "Emma", lucas: "Carter Reed" },
  christmas: { sofia: "Dr. Tasha", lucas: "Prince Alex", elena: "Miranda" },
  hunter: { nina: "Irena", theo: "Hiro" },
  surgeon: { maya: "Juliana", lucas: "The Prince", rafael: "The Emperor" },
};
