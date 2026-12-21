import { handle, ok } from "@/lib/api";
import { getCommunityFeed, type CommunitySort } from "@/lib/community";

export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const sortRaw = sp.get("sort") || "trending";
  const sort: CommunitySort = sortRaw === "week" || sortRaw === "month" ? sortRaw : "trending";
  const typeRaw = sp.get("type") || "all";
  const type = typeRaw === "avatar" || typeRaw === "invitation" ? typeRaw : "all";
  const category = sp.get("category") || "all";
  const q = sp.get("q") || "";
  const limit = Math.min(48, Math.max(1, Number(sp.get("limit")) || 24));

  const feed = await getCommunityFeed({ sort, type, category, q, limit });
  return ok(feed);
});
