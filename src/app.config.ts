/**
 * ShortDrama 一期业务配置
 * 使用方法：找到下方分类，修改冒号右侧的值并保存。开发预览会自动更新。
 * 文字用英文双引号，数字和 true / false 不加引号，保留逗号。示例：把 interval 改为 2。
 * 预览网址的 demo 等参数优先选择演示场景。日常验证默认值时请打开不带参数的首页。
 * 已保存的个人设置优先于新默认值，历史订单保留成交时的价格。
 *
 * 索引：explore 剧场榜单｜ads 广告｜player 播放器｜recommendations 推荐｜library 片单与选集
 *      vip 会员｜gifts 礼物｜payment 支付｜account 账号｜preferences 默认偏好
 *      support 反馈｜social 互动｜seriesDetails 题材与分季｜actors 演员｜cast 剧集角色
 */
import { actors, cast } from "./details/casting";
import { seriesDetails } from "./details/series";
import { rankingSnapshot } from "./explore/rankings";

export type Creative = {
  type: "external" | "house"; brand: string; logo?: "book" | "aperture"; image: string; audio?: string;
  title: string; description: string; button: string; url: string; detail: string;
};

export const appConfig = {
  explore: {
    // 两个排行榜按此顺序展示，New 独立按整剧首次上架时间排序。
    rankings: ["Trending", "Most Boosted"] as const,
    // 各榜单收录的剧数。undefined 表示收录全部。搜索和筛选保留榜单原名次。
    trendingLimit: undefined as number | undefined,
    mostBoostedLimit: 20,
    medalCount: 3,
    // 统计窗口、同分时比较的短窗口和全站快照刷新间隔。
    periodDays: 7,
    tieBreakHours: 24,
    refreshHours: 1,
    // 累计次数立即更新。连续操作停下后再换位，以免重复点击时点到另一部剧。
    rankDelayMs: 650,
    // 同一用户对整剧在统计窗口内累计 n 次（n ≥ 1），跨季合并，不按日重置。
    // 贡献分 = base + extra × (n - 1) / (n + offset)，快照已计入衰减。
    decay: { base: 1, extra: 2, offset: 8 },
    // 按剧 ID 编辑 explore/rankings.ts 中的观看人数、有效分和独立顶剧人数。
    snapshot: rankingSnapshot,
  },
  // 详情页数据分别在 details/series.ts 和 details/casting.ts 中按 ID 编辑。
  seriesDetails,
  seriesInteractions: {
    comboMs: 1800,
    giftBalance: 500,
    // 整部剧的历史累计原始顶剧次数，未配置时沿用目录基数。
    boosts: {
      vow: { raw: 36800 },
      moon: { raw: 36800 },
      heiress: { raw: 54100 },
      dante: { raw: 54099 },
    } as Record<string, { raw: number }>,
  },
  actors,
  cast,
  ads: {
    // 广告总开关。true 开启，改为 false 同时关闭预告、集间和信息流广告。
    enabled: true,
    // 每自然看完多少集正片插播一次，单位为集，正整数，例如 2。
    interval: 2,
    // 一条广告的完整时长，单位秒，正整数，例如 10。
    duration: 15,
    // 播放多少秒后允许跳过，填 0 到 duration 之间的整数，例如 3 或 0（立即可跳）。
    skipAfter: 5,
    // 素材加载超时，单位毫秒，正整数，例如 1500 即 1.5 秒，超时直接续播。
    loadTimeoutMs: 2000,
    // For You 独立广告开关。false 关闭，改为 true 开启，受总开关限制。
    feedEnabled: false,
    // 信息流每浏览多少部不同短剧插一条广告，单位为部，例如 3。目前有 6 部精选，建议填 1～6。
    feedInterval: 5,
    // 从上到下轮播，交换两项即可改顺序。填 [] 可模拟没有可用广告。
    // type 可选 "external" 外部商业广告或 "house" 自营推广；brand 为品牌名，例如 "ZESTA"。
    // logo 为自营产品标志，阅读类填 "book"，摄影类填 "aperture"。外部广告可省略。
    // image 为 public 下的竖图路径，例如 "./campaigns/fizz.jpg"；audio 是可省略的本地音效路径。
    // title 是广告标题，description 是一句介绍，button 是按钮文案，例如 "Learn More"。
    // url 为模拟落地页地址，例如 "/zesta"，仅在原型内打开；detail 是落地页正文。
    creatives: [
      {
        type: "external", brand: "ZESTA", image: "./campaigns/fizz.jpg", audio: "./campaigns/fizz.mp3",
        title: "Calamansi Soda", description: "A burst of Philippine citrus in every sip.",
        button: "Learn More", url: "/zesta/calamansi",
        detail: "Bright calamansi meets sweet orange and a little fizz. Serve ice cold with a fresh wedge of lime.",
      },
      {
        type: "house", brand: "Fablelit", logo: "book", image: "./campaigns/story.jpg", audio: "./campaigns/story.mp3",
        title: "Beyond the last episode", description: "Read the novels behind your favorite dramas.",
        button: "Open Now", url: "/fablelit/books",
        detail: "Start a new chapter on Fablelit. Discover fantasy, romance and mystery novels, then save your place for tomorrow.",
      },
      {
        type: "external", brand: "AVIO", image: "./campaigns/buds.jpg", audio: "./campaigns/buds.mp3",
        title: "AVIO Air", description: "Wireless earbuds for the ride home.",
        button: "Learn More", url: "/avio/air",
        detail: "Hear every whisper with a snug in-ear fit. Tap either earbud to pause playback or take a call.",
      },
      {
        type: "house", brand: "Sundaze", logo: "aperture", image: "./campaigns/lens.jpg", audio: "./campaigns/lens.mp3",
        title: "Golden hour, anytime", description: "Give your photos the glow of summer film.",
        button: "Open Now", url: "/sundaze/film",
        detail: "Try the Sunset collection in Sundaze. Choose a film look, adjust the grain and keep a copy of the original shot.",
      },
    ] as Creative[],
  },

  player: {
    // 自动接播倒计时和广告预告提前出现的时间，单位秒，正整数，例如 6。
    countdownSeconds: 3,
    // 默认播放倍速，单位为倍，选下方任一值，例如 1.25。
    defaultSpeed: 1,
    // 可选倍速，按展示顺序填写，建议在 0.5～2 倍之间，例如 [0.75, 1, 1.5, 2]。
    speeds: [0.5, 1, 1.5, 2],
    // 长按等待毫秒数、单侧区域占宽比例、下拉锁定或解锁距离（px）、提示时长（毫秒）
    longPressMs: 350,
    edgeRatio: 0.25,
    pullDistance: 50,
    toastMs: 2000,
    // 长按临时快进的倍速，单位为倍，例如 1.5。
    holdSpeed: 2,
  },

  recommendations: {
    // 运营精选顺序。按剧集 ID 从左到右排列，例如把 "summer" 移到首位。省略的片段排在最后，重复或无效的 ID 会忽略。
    order: ["vow", "manila", "summer", "heiress", "moon", "mistake"],
    // 各精选片段的来源和时间。episode 填已上线的集数，start 和 end 填正片内的起止秒数。
    // 例如 { episode: 2, start: 5, end: 25 } 表示第 2 集第 5～25 秒。请保留剧集 ID，结束时间需在片尾之前。
    clips: {
      vow: { episode: 8, start: 13, end: 38 },
      manila: { episode: 1, start: 0, end: 34 },
      summer: { episode: 2, start: 6, end: 26 },
      heiress: { episode: 36, start: 18, end: 45 },
      moon: { episode: 35, start: 12, end: 36 },
      mistake: { episode: 6, start: 7, end: 32 },
    },
    // For You 首屏。"auto" 根据本机记录选择，"new" 看首个精选片段，"resume" 演示续播，"updates" 演示追平后更新。例如改成 "resume"。预览链接优先。
    firstScreen: "auto",
    // 同一部剧连续自然看完多少集后优先续播。填正整数，单位为集，例如 2。已收藏且有进度的剧不受此限制。
    consecutiveEpisodes: 3,
  },
  library: {
    // 收藏记录按从新到旧排列。新增或移除一行即可收藏或取消收藏，id 取自 data.ts / additions.ts。
    // updated 控制 New episodes 和底栏红点。可选 released 是更新前的集数，省略时默认新增一集。
    // 普通入口优先读取浏览器已保存的片单。用 ?tab=list&profile=vip（或 guest、regular）刷新查看最新配置。
    // 行尾剧名仅用于查找，实际显示以 id 对应的剧目为准。
    saved: {
      guest: [
        { id: "vow", updated: true, released: 10 }, // The Last Vow
        { id: "heiress", updated: false }, // The Heiress Returns
        { id: "moon", updated: false }, // Blood Moon
        { id: "bride", updated: false }, // His Secret Bride
        { id: "palace", updated: false }, // Beyond the Palace
        { id: "air", updated: false }, // Love on Air
        { id: "storm", updated: false }, // After the Storm
        { id: "mistake", updated: false }, // Married by Mistake
        { id: "summer", updated: false }, // Borrowed Summer
        { id: "royal", updated: false }, // The Beggar Prince & His Runaway Bride
      ],
      vip: [
        { id: "bride", updated: true, released: 6 }, // His Secret Bride
        { id: "cross", updated: false }, // Double Cross
        { id: "wife", updated: false }, // Undercover Wife
        { id: "hunter", updated: false }, // Chronicles of the Demon Hunter
        { id: "vow", updated: true, released: 10 }, // The Last Vow
        { id: "moon", updated: true, released: 31 }, // Blood Moon
        { id: "heiress", updated: false }, // The Heiress Returns
        { id: "air", updated: false }, // Love on Air
        { id: "royal", updated: false }, // The Beggar Prince & His Runaway Bride
        { id: "palace", updated: false }, // Beyond the Palace
        { id: "mistake", updated: false }, // Married by Mistake
        { id: "manila", updated: false }, // Midnight in Manila
        { id: "swan", updated: false }, // The Black Swan’s Revenge
        { id: "summer", updated: false }, // Borrowed Summer
        { id: "heart", updated: false }, // Only Love Can Hurt Like This
      ],
      regular: [
        { id: "prince", updated: false }, // The Lost Prince
        { id: "fate", updated: false }, // A Deal with Fate
        { id: "mother", updated: false }, // A Mother’s Secret
      ],
    },
    // 观看历史与收藏独立。每部剧一行，episode 从 1 开始，seconds 为本集已播放秒数。
    // watchedAt 填数字代表多少分钟前，或填本地时间字符串，如 "2026-12-23T17:30:00"。
    // 按时间自动倒序，同一部剧只取最近一条。duration 为单集秒数，默认 80，播到片尾视为看完。
    // 修改后刷新 ?tab=list&profile=vip 查看。某个账号改成 [] 可预览无历史状态。
    history: {
      vip: [
        { id: "bride", episode: 6, seconds: 35, watchedAt: 12 }, // His Secret Bride
        { id: "wife", episode: 28, seconds: 49, watchedAt: 54 }, // Undercover Wife
        { id: "vow", episode: 10, seconds: 38, watchedAt: 76 }, // The Last Vow
        { id: "moon", episode: 31, seconds: 72, watchedAt: 135 }, // Blood Moon
        { id: "summer", episode: 21, seconds: 25, watchedAt: 220 }, // Borrowed Summer
        { id: "manila", episode: 4, seconds: 10, watchedAt: 320, duration: 50.4 }, // Midnight in Manila
        { id: "palace", episode: 22, seconds: 80, watchedAt: 685 }, // Beyond the Palace
        { id: "air", episode: 18, seconds: 80, watchedAt: 940 }, // Love on Air
        { id: "cross", episode: 44, seconds: 80, watchedAt: 1560 }, // Double Cross
        { id: "mistake", episode: 6, seconds: 80, watchedAt: 1980 }, // Married by Mistake
        { id: "royal", episode: 25, seconds: 53, watchedAt: 2420 }, // The Beggar Prince & His Runaway Bride
        { id: "heiress", episode: 8, seconds: 45, watchedAt: 3010 }, // The Heiress Returns
        { id: "heart", episode: 13, seconds: 29, watchedAt: 4210 }, // Only Love Can Hurt Like This
        { id: "billionaire", episode: 12, seconds: 18, watchedAt: 5200 }, // The Billionaire Next Door
        { id: "storm", episode: 50, seconds: 80, watchedAt: 6540 }, // After the Storm
        { id: "prince", episode: 8, seconds: 52, watchedAt: 7380 }, // The Lost Prince
        { id: "mother", episode: 3, seconds: 17, watchedAt: 8690 }, // A Mother’s Secret
        { id: "fate", episode: 17, seconds: 24, watchedAt: 9930 }, // A Deal with Fate
      ],
      guest: [
        { id: "vow", episode: 10, seconds: 38, watchedAt: 2 }, // The Last Vow
        { id: "manila", episode: 4, seconds: 10, watchedAt: 15, duration: 50.4 }, // Midnight in Manila
        { id: "summer", episode: 21, seconds: 25, watchedAt: 46 }, // Borrowed Summer
        { id: "heiress", episode: 8, seconds: 45, watchedAt: 95 }, // The Heiress Returns
        { id: "moon", episode: 31, seconds: 72, watchedAt: 210 }, // Blood Moon
        { id: "billionaire", episode: 12, seconds: 18, watchedAt: 380 }, // The Billionaire Next Door
        { id: "palace", episode: 22, seconds: 80, watchedAt: 745 }, // Beyond the Palace
        { id: "air", episode: 18, seconds: 80, watchedAt: 1480 }, // Love on Air
        { id: "storm", episode: 50, seconds: 80, watchedAt: 1630 }, // After the Storm
        { id: "mistake", episode: 6, seconds: 80, watchedAt: 1980 }, // Married by Mistake
        { id: "wife", episode: 4, seconds: 22, watchedAt: 3390 }, // Undercover Wife
        { id: "royal", episode: 25, seconds: 53, watchedAt: 4210 }, // The Beggar Prince & His Runaway Bride
      ],
      regular: [
        { id: "vow", episode: 4, seconds: 15, watchedAt: 5 }, // The Last Vow
        { id: "fate", episode: 17, seconds: 24, watchedAt: 73 }, // A Deal with Fate
        { id: "prince", episode: 8, seconds: 52, watchedAt: 1810 }, // The Lost Prince
      ],
    },
    // My List 首页最多显示的历史记录。填正整数，单位为部，例如 6。完整历史始终可以在 View all 查看。
    historyLimit: 10,
    // 选集面板每组的集数。填正整数，例如 20 会分成 1–20、21–40 等组，同时用于详情页与播放器。
    episodeGroupSize: 30,
    // 移除收藏或取消订阅后可撤销的时间。单位为毫秒，填正整数，例如 5000 表示 5 秒。
    undoMs: 4500,
  },
  vip: {
    // 会员套餐按数组排列。目前只售第一个套餐，至少保留一项。新增套餐时可复制整项。
    plans: [{
      // 英文套餐名，用于 Me、会员中心、收银台和新订单。例如 "Quarterly VIP"。
      name: "Monthly VIP",
      // 单次购买价格，单位为菲律宾比索，填正数，例如 129。改价不影响已有订单。
      price: 99,
      // 每次购买增加的自然月数，填正整数，例如 3 表示三个月。月底自动顺延至对应月的最后可用日。
      months: 1,
      // 权益展示列表，按数组顺序显示。icon 可选 "ads" 免广告、"badge" 徽章、"frame" 头像框。
      // short 是 Me 短标题，title 是会员中心和收银台标题，description 是会员中心说明。
      // 例如将首项 short 改为 "No ads"。此处调整展示文案，不改变已开通的会员权益。
      benefits: [
        { icon: "ads", short: "Ad-free viewing", title: "Ad-free viewing", description: "Enjoy your dramas without ads." },
        { icon: "badge", short: "Comment badge", title: "VIP comment badge", description: "Stand out in the comments." },
        { icon: "frame", short: "Avatar frame", title: "Exclusive avatar frame", description: "Show off your VIP status." },
      ],
    }],
    // 距到期多少天提示续购，填正整数，例如 5 表示提前 5 天。
    expiryReminderDays: 3,
  },

  gifts: {
    // 保留 coffee、flowers、crown 三个内部标识。每档的 name 是英文名称，例如 "Latte"。
    // price 为菲律宾比索单价，填正数，例如 29。image 填 public 下的相对路径，例如 "./gifts/latte.svg"。
    // order 为显示顺序，正整数从小到大排列，例如互换 1 和 2 让 Flowers 排到首位。
    coffee: { name: "Coffee", price: 19, image: "./gifts/coffee.svg", order: 1 },
    flowers: { name: "Flowers", price: 49, image: "./gifts/flowers.svg", order: 2 },
    crown: { name: "Crown", price: 99, image: "./gifts/crown.svg", order: 3 },
  },

  payment: {
    // 付款和恢复购买的模拟等待时间，单位为毫秒，填非负整数，例如 1000 表示 1 秒。
    authorizationMs: 650,
    // payment=late 场景的延迟到账时间，单位为毫秒，应大于上面的等待时间，例如 8000。
    lateMs: 12_000,
    // 订单详情手动刷新支付或退款状态的模拟等待时间，单位为毫秒，填非负整数，例如 300。
    refreshMs: 500,
    // 礼物收银台的英文分成提示，例如 "A platform fee applies."。
    feeNote: "A platform fee is deducted before the remaining amount is paid to the drama’s partner.",
  },
  account: {
    defaultMember: "vip", // Axing
    // 演示验证码，填带引号的数字，保留开头的 0，例如 "0123"。登录和绑定共用。
    code: "123456",
    // 验证码位数，建议 4～8，例如 4。位数不足时在右侧补 0，过长时截取前几位。
    codeLength: 6,
    // 验证码有效期，单位秒，正整数，例如 120。
    validSeconds: 300,
    // 重新发送的间隔，单位秒，建议小于有效期，例如 30，填 0 可立即重发。
    resendSeconds: 60,
    // 默认电话区号，含加号，例如 "+86"。可选值见登录页的国家列表。
    defaultDialCode: "+63",
    // 昵称最多可输入的字符数，正整数，例如 16。
    nicknameLimit: 20,
  },
  preferences: {
    // 使用移动网络播放时是否默认提醒，true 开启，false 关闭。
    warnOnMobile: true,
    // 默认语言选项，例如 "Filipino" 或 "English"，仅模拟选择，原型文案仍为英文。
    language: "English",
    // 新集通知的默认值，true 开启，改为 false 关闭。
    episodes: true,
    // 回复通知的默认值，true 开启，改为 false 关闭。
    replies: true,
    // 系统通知的默认值，true 开启，改为 false 关闭。
    system: true,
  },
  support: {
    // 每条反馈最多上传的图片张数，正整数，例如 5。
    maxImages: 3,
  },
  social: {
    // ?demo=social 首次打开时已关注的演员 ID。普通预览读取当前账号的本地记录。
    demoFollowing: ["maya", "enzo"],
    // Following 游客演示，演员 ID 从最近关注到最早关注排列。
    followingPreviews: {
      following: ["maya", "enzo", "sofia", "lucas", "nina", "theo", "elena", "rafael"],
      "following-empty": [],
    },
    // 回复记录保留的被引用文字上限，单位字符，正整数，例如 80。
    quoteLimit: 140,
  },
};
