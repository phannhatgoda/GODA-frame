import "server-only";
import { all } from "./db";
import { hydrate, type CampaignRow } from "./campaigns";
import type { CommunityCategory } from "./types";

export type CommunitySort = "trending" | "week" | "month";

export interface CommunityItem {
  id: string;
  slug: string;
  title: string;
  type: "avatar" | "invitation";
  frameUrl: string;
  width: number;
  height: number;
  headline: string;
  hashtag: string;
  primaryColor: string;
  creatorName: string;
  category: CommunityCategory;
  publicStats: boolean;
  periodDownloads: number;
  periodViews: number;
  periodShares: number;
  totalDownloads: number;
  totalViews: number;
  trendScore: number;
  rank: number;
  isHot: boolean;
  updatedAt: number;
}

export interface CommunitySummary {
  totalCampaigns: number;
  totalDownloads: number;
  weekDownloads: number;
  totalCreators: number;
}

export interface CommunityFeed {
  items: CommunityItem[];
  summary: CommunitySummary;
  sort: CommunitySort;
}

interface RawRow extends CampaignRow {
  creator_name: string;
  creator_org: string;
}

interface EventAggRow {
  campaign_id: string;
  d48: number;
  s48: number;
  v48: number;
  d7: number;
  v7: number;
  d30: number;
  v30: number;
  d_all: number;
  v_all: number;
}

const CACHE_TTL = 60_000;
const g = globalThis as unknown as {
  __godaCommunity?: { at: number; allItems: Omit<CommunityItem, "rank">[]; summary: CommunitySummary };
};

export function invalidateCommunityCache() {
  g.__godaCommunity = undefined;
}

async function loadAllCommunity(fresh = false) {
  if (!fresh && g.__godaCommunity && Date.now() - g.__godaCommunity.at < CACHE_TTL) {
    return g.__godaCommunity;
  }

  const rows = await all<RawRow>(
    `SELECT c.*, u.name AS creator_name, u.org_name AS creator_org
     FROM campaigns c
     JOIN users u ON u.id = c.owner_id
     WHERE c.status = 'published' AND u.status = 'active'
     ORDER BY c.updated_at DESC
     LIMIT 300`,
  );

  const communityRows = rows
    .map((r) => ({ raw: r, c: hydrate(r) }))
    .filter(({ c }) => Boolean(c.config.isCommunity));

  if (communityRows.length === 0) {
    const empty = {
      at: Date.now(),
      allItems: [] as Omit<CommunityItem, "rank">[],
      summary: { totalCampaigns: 0, totalDownloads: 0, weekDownloads: 0, totalCreators: 0 },
    };
    g.__godaCommunity = empty;
    return empty;
  }

  const ids = communityRows.map((x) => x.c.id);
  const now = Date.now();
  const t48 = now - 48 * 3600_000;
  const t7 = now - 7 * 86400_000;
  const t30 = now - 30 * 86400_000;

  const placeholders = ids.map(() => "?").join(",");
  const aggs = await all<EventAggRow>(
    `SELECT
       campaign_id,
       SUM(CASE WHEN type = 'download' AND created_at >= ? THEN 1 ELSE 0 END) AS d48,
       SUM(CASE WHEN type = 'share' AND created_at >= ? THEN 1 ELSE 0 END) AS s48,
       SUM(CASE WHEN type = 'view' AND created_at >= ? THEN 1 ELSE 0 END) AS v48,
       SUM(CASE WHEN type = 'download' AND created_at >= ? THEN 1 ELSE 0 END) AS d7,
       SUM(CASE WHEN type = 'view' AND created_at >= ? THEN 1 ELSE 0 END) AS v7,
       SUM(CASE WHEN type = 'download' AND created_at >= ? THEN 1 ELSE 0 END) AS d30,
       SUM(CASE WHEN type = 'view' AND created_at >= ? THEN 1 ELSE 0 END) AS v30,
       SUM(CASE WHEN type = 'download' THEN 1 ELSE 0 END) AS d_all,
       SUM(CASE WHEN type = 'view' THEN 1 ELSE 0 END) AS v_all
     FROM events
     WHERE campaign_id IN (${placeholders})
     GROUP BY campaign_id`,
    [t48, t48, t48, t7, t7, t30, t30, ...ids],
  );

  const aggMap = new Map<string, EventAggRow>();
  for (const a of aggs) aggMap.set(a.campaign_id, a);

  const creators = new Set<string>();
  let totalDownloads = 0;
  let weekDownloads = 0;

  const allItems: (Omit<CommunityItem, "rank"> & {
    _d7: number;
    _v7: number;
    _d30: number;
    _v30: number;
  })[] = communityRows.map(({ raw, c }) => {
    creators.add(c.owner_id);
    const a = aggMap.get(c.id);
    const d48 = Number(a?.d48 || 0);
    const s48 = Number(a?.s48 || 0);
    const v48 = Number(a?.v48 || 0);
    const d7 = Number(a?.d7 || 0);
    const v7 = Number(a?.v7 || 0);
    const d30 = Number(a?.d30 || 0);
    const v30 = Number(a?.v30 || 0);
    const dAll = Number(a?.d_all || 0);
    const vAll = Number(a?.v_all || 0);

    totalDownloads += dAll;
    weekDownloads += d7;

    // Velocity-weighted trending score: 48h momentum + 7d tail + freshness bonus for newly shared campaigns
    const ageHours = Math.max(1, (now - c.updated_at) / 3600_000);
    const freshness = ageHours < 72 ? Math.round((72 - ageHours) * 0.25) : 0;
    const trendScore = Math.round(d48 * 5 + s48 * 3 + v48 * 0.4 + d7 * 1.2 + v7 * 0.1 + freshness);

    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      type: c.type,
      frameUrl: c.config.frameUrl,
      width: c.config.width,
      height: c.config.height,
      headline: c.theme.headline || c.title,
      hashtag: c.theme.hashtag || "",
      primaryColor: c.theme.primary || "#FF5A1F",
      creatorName: (raw.creator_org || raw.creator_name || "Thành viên GODA").trim(),
      category: (c.config.communityCategory || (c.type === "invitation" ? "thiep-moi" : "su-kien")) as CommunityCategory,
      publicStats: Boolean(c.config.publicStats),
      periodDownloads: d48,
      periodViews: v48,
      periodShares: s48,
      totalDownloads: dAll,
      totalViews: vAll,
      trendScore,
      isHot: d48 >= 3 || v48 >= 15 || trendScore >= 20,
      updatedAt: c.updated_at,
      _d7: d7,
      _v7: v7,
      _d30: d30,
      _v30: v30,
    };
  });

  const cached = {
    at: Date.now(),
    allItems,
    summary: {
      totalCampaigns: allItems.length,
      totalDownloads,
      weekDownloads,
      totalCreators: creators.size,
    },
  };
  g.__godaCommunity = cached;
  return cached;
}

export async function getCommunityFeed(opts: {
  sort?: CommunitySort;
  type?: "all" | "avatar" | "invitation";
  category?: string;
  q?: string;
  limit?: number;
  fresh?: boolean;
} = {}): Promise<CommunityFeed> {
  const sort: CommunitySort = opts.sort === "week" || opts.sort === "month" ? opts.sort : "trending";
  const data = await loadAllCommunity(opts.fresh);

  type InternalItem = Omit<CommunityItem, "rank"> & { _d7?: number; _v7?: number; _d30?: number; _v30?: number };
  let list = (data.allItems as InternalItem[]).map((it) => {
    const periodDownloads =
      sort === "week" ? (it._d7 ?? it.periodDownloads) : sort === "month" ? (it._d30 ?? it.periodDownloads) : it.periodDownloads;
    const periodViews =
      sort === "week" ? (it._v7 ?? it.periodViews) : sort === "month" ? (it._v30 ?? it.periodViews) : it.periodViews;
    return {
      id: it.id,
      slug: it.slug,
      title: it.title,
      type: it.type,
      frameUrl: it.frameUrl,
      width: it.width,
      height: it.height,
      headline: it.headline,
      hashtag: it.hashtag,
      primaryColor: it.primaryColor,
      creatorName: it.creatorName,
      category: it.category,
      publicStats: it.publicStats,
      periodDownloads,
      periodViews,
      periodShares: it.periodShares,
      totalDownloads: it.totalDownloads,
      totalViews: it.totalViews,
      trendScore: it.trendScore,
      isHot: it.isHot,
      updatedAt: it.updatedAt,
    };
  });

  if (opts.type && opts.type !== "all") {
    list = list.filter((x) => x.type === opts.type);
  }
  if (opts.category && opts.category !== "all") {
    list = list.filter((x) => x.category === opts.category);
  }
  const q = (opts.q || "").trim().toLowerCase();
  if (q) {
    list = list.filter(
      (x) =>
        x.title.toLowerCase().includes(q) ||
        x.headline.toLowerCase().includes(q) ||
        x.creatorName.toLowerCase().includes(q) ||
        x.hashtag.toLowerCase().includes(q),
    );
  }

  list.sort((a, b) => {
    if (sort === "trending") {
      if (b.trendScore !== a.trendScore) return b.trendScore - a.trendScore;
      return b.totalDownloads - a.totalDownloads || b.updatedAt - a.updatedAt;
    }
    if (b.periodDownloads !== a.periodDownloads) return b.periodDownloads - a.periodDownloads;
    if (b.periodViews !== a.periodViews) return b.periodViews - a.periodViews;
    return b.totalDownloads - a.totalDownloads || b.updatedAt - a.updatedAt;
  });

  const limit = Math.max(1, Math.min(60, opts.limit || 24));
  const items: CommunityItem[] = list.slice(0, limit).map((x, i) => ({ ...x, rank: i + 1 }));

  return { items, summary: data.summary, sort };
}
