// Actions for 旅行足跡: the user's lit places on the footprint globe.
//
// The starting places were named by the user （成都339 / 湖北（武漢） /
// 土耳其（伊斯坦布爾） / 南非 / 西班牙 / 斯洛伐克 / 葡萄牙 / 奧地利）;
// their city-level coordinates were resolved through
// the Meta places graph at build time and are seeded once, only into an
// empty table, by `seedInitialPlaces` (declared as the post-submit action).

import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { asc, eq } from "drizzle-orm";
import * as schema from "./schema";

const placeShape = z.object({
  id: z.number(),
  name: z.string(),
  region: z.string(),
  lat: z.number(),
  lng: z.number(),
  timezone: z.string(),
  note: z.string(),
  visitedAt: z.string().nullable(),
});

const placeInput = {
  name: z.string().trim().min(1, "請填地點名稱").max(60),
  region: z.string().trim().max(60).default(""),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  timezone: z.string().trim().min(1).max(64).default("Asia/Shanghai"),
  note: z.string().trim().max(300).default(""),
  visitedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式應為 YYYY-MM-DD")
    .nullable()
    .default(null),
};

function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const INITIAL_PLACES = [
  {
    name: "成都 · 339",
    region: "中國 · 四川",
    lat: 30.6667,
    lng: 104.067,
    timezone: "Asia/Shanghai",
    note: "天府熊貓塔，塔高339米，中國西部第一高塔，位於成華區猛追灣錦江邊。",
  },
  {
    name: "湖北 · 襄陽",
    region: "中國 · 湖北",
    lat: 32.009,
    lng: 112.1217,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "湖北 · 武漢",
    region: "中國 · 湖北",
    lat: 30.5833,
    lng: 114.267,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "土耳其 · 伊斯坦布爾",
    region: "土耳其",
    lat: 41.0186,
    lng: 28.9647,
    timezone: "Europe/Istanbul",
    note: "",
  },
  {
    name: "南非 · 好望角",
    region: "南非 · 開普敦",
    lat: -34.3587,
    lng: 18.4754,
    timezone: "Africa/Johannesburg",
    note: "開普敦好望角",
  },
  {
    name: "西班牙 · 馬德里",
    region: "西班牙",
    lat: 40.4,
    lng: -3.6833,
    timezone: "Europe/Madrid",
    note: "",
  },
  {
    name: "斯洛伐克 · 布拉迪斯拉發",
    region: "斯洛伐克",
    lat: 48.1477,
    lng: 17.1075,
    timezone: "Europe/Bratislava",
    note: "",
  },
  {
    name: "葡萄牙 · 里斯本",
    region: "葡萄牙",
    lat: 38.7167,
    lng: -9.1333,
    timezone: "Europe/Lisbon",
    note: "",
  },
  {
    name: "奧地利 · 維也納美泉宮",
    region: "奧地利 · 維也納",
    lat: 48.1845,
    lng: 16.3122,
    timezone: "Europe/Vienna",
    note: "美泉宮",
  },
  {
    name: "贊比亞 · 盧薩卡",
    region: "贊比亞",
    lat: -15.4167,
    lng: 28.2833,
    timezone: "Africa/Lusaka",
    note: "",
  },
  {
    name: "坦桑尼亞 · 達累斯薩拉姆",
    region: "坦桑尼亞",
    lat: -6.8,
    lng: 39.2833,
    timezone: "Africa/Dar_es_Salaam",
    note: "",
  },
  {
    name: "津巴布韋 · 哈拉雷",
    region: "津巴布韋",
    lat: -17.8639,
    lng: 31.0297,
    timezone: "Africa/Harare",
    note: "",
  },
  {
    name: "埃塞俄比亞 · 亞的斯亞貝巴",
    region: "埃塞俄比亞",
    lat: 8.995,
    lng: 38.7653,
    timezone: "Africa/Addis_Ababa",
    note: "",
  },
  {
    name: "西安",
    region: "中國 · 陝西",
    lat: 34.2562,
    lng: 108.9421,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "新疆 · 烏魯木齊",
    region: "中國 · 新疆",
    lat: 43.825,
    lng: 87.6,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "西藏 · 拉薩",
    region: "中國 · 西藏",
    lat: 29.65,
    lng: 91.1167,
    timezone: "Asia/Shanghai",
    note: "",
  },  {
    name: "北京",
    region: "中國 · 北京",
    lat: 39.9289,
    lng: 116.388,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "上海",
    region: "中國 · 上海",
    lat: 31.2304,
    lng: 121.4737,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "廣州",
    region: "中國 · 廣東",
    lat: 23.1167,
    lng: 113.25,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "深圳",
    region: "中國 · 廣東",
    lat: 22.5431,
    lng: 114.0579,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "黑龍江 · 哈爾濱",
    region: "中國 · 黑龍江",
    lat: 45.75,
    lng: 126.633,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "遼寧 · 瀋陽",
    region: "中國 · 遼寧",
    lat: 41.7922,
    lng: 123.433,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "山東 · 青島",
    region: "中國 · 山東",
    lat: 36.0671,
    lng: 120.3826,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "福建 · 福州",
    region: "中國 · 福建",
    lat: 26.0761,
    lng: 119.306,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "雲南 · 昆明",
    region: "中國 · 雲南",
    lat: 25.0389,
    lng: 102.718,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "貴州 · 貴陽",
    region: "中國 · 貴州",
    lat: 26.5791,
    lng: 106.715,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "蘭州",
    region: "中國 · 甘肅",
    lat: 36.0552,
    lng: 103.8406,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "青海 · 西寧",
    region: "中國 · 青海",
    lat: 36.6239,
    lng: 101.7787,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "江蘇 · 南京",
    region: "中國 · 江蘇",
    lat: 32.0446,
    lng: 118.7777,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "浙江 · 杭州",
    region: "中國 · 浙江",
    lat: 30.25,
    lng: 120.167,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "內蒙古 · 額濟納旗",
    region: "中國 · 內蒙古阿拉善",
    lat: 41.958,
    lng: 101.071,
    timezone: "Asia/Shanghai",
    note: "胡楊林",
  },
  {
    name: "甘肅 · 張掖",
    region: "中國 · 甘肅",
    lat: 38.9342,
    lng: 100.452,
    timezone: "Asia/Shanghai",
    note: "七彩丹霞",
  },
  {
    name: "青海湖",
    region: "中國 · 青海",
    lat: 36.8383,
    lng: 100.821,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "浙江 · 普陀山",
    region: "中國 · 浙江舟山",
    lat: 29.983,
    lng: 122.383,
    timezone: "Asia/Shanghai",
    note: "",
  },
  {
    name: "肯尼亞 · 馬賽馬拉",
    region: "肯尼亞",
    lat: -1.5076,
    lng: 35.3408,
    timezone: "Africa/Nairobi",
    note: "馬賽馬拉國家保護區",
  },
  {
    name: "捷克 · 布拉格",
    region: "捷克",
    lat: 50.0833,
    lng: 14.4167,
    timezone: "Europe/Prague",
    note: "",
  },
  {
    name: "匈牙利 · 布達佩斯",
    region: "匈牙利",
    lat: 47.4719,
    lng: 19.0503,
    timezone: "Europe/Budapest",
    note: "",
  },
];

export const Actions = {
  listPlaces: defineAction({
    description: "Lists the user's lit travel-footprint places in the order they were added (the first is the route hub).",
    request: z.object({}),
    response: z.object({ places: z.array(placeShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.places).orderBy(asc(schema.places.id));
      return {
        places: rows.map((r) => ({
          id: r.id,
          name: r.name,
          region: r.region,
          lat: r.lat,
          lng: r.lng,
          timezone: r.timezone,
          note: r.note,
          visitedAt: r.visitedAt,
        })),
      };
    },
  }),

  addPlace: defineAction({
    description: "Lights up a new place on the footprint globe with its coordinates, timezone, optional note and visit date.",
    request: z.object(placeInput),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      if (!isValidTimezone(args.timezone)) {
        throw new Error("時區不正確，請從列表中選擇");
      }
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.places)
        .values({
          name: args.name,
          region: args.region,
          lat: args.lat,
          lng: args.lng,
          timezone: args.timezone,
          note: args.note,
          visitedAt: args.visitedAt,
        })
        .returning();
      if (!inserted) throw new Error("新增失敗，請再試一次");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updatePlace: defineAction({
    description: "Updates a lit place's name, region, note, visit date, coordinates or timezone.",
    request: z.object({ id: z.number().int().positive(), ...placeInput }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      if (!isValidTimezone(args.timezone)) {
        throw new Error("時區不正確，請從列表中選擇");
      }
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.places)
        .set({
          name: args.name,
          region: args.region,
          lat: args.lat,
          lng: args.lng,
          timezone: args.timezone,
          note: args.note,
          visitedAt: args.visitedAt,
        })
        .where(eq(schema.places.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deletePlace: defineAction({
    description: "Removes a place from the footprint globe.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.places).where(eq(schema.places.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  seedInitialPlaces: defineAction({
    description:
      "Seeds the places the user named when creating this space (成都339, 湖北·武漢, 土耳其·伊斯坦布爾, 南非·約翰內斯堡, 西班牙·馬德里, 斯洛伐克·布拉迪斯拉發, 葡萄牙·里斯本, 奧地利·維也納, 贊比亞·盧薩卡, 坦桑尼亞·達累斯薩拉姆, 津巴布韋·哈拉雷, 埃塞俄比亞·亞的斯亞貝巴, 西安, 新疆·烏魯木齊, 西藏·拉薩), only when the table is still empty.",
    request: z.object({}),
    response: z.object({ seeded: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select({ id: schema.places.id }).from(schema.places).limit(1);
      if (existing.length > 0) return { seeded: 0 };
      await db.insert(schema.places).values(INITIAL_PLACES);
      ctx.invalidateQueries();
      return { seeded: INITIAL_PLACES.length };
    },
  }),
} satisfies ActionsModule;
