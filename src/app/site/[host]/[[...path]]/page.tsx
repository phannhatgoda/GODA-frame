import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { findVerifiedDomain } from "@/lib/domains";
import { campaignMetadata, loadCampaign, renderCampaign } from "@/lib/guestPage";
import { loadPortal, Portal, portalMetadata } from "@/lib/portal";
import { getSite } from "@/lib/site";

type P = { params: Promise<{ host: string; path?: string[] }> };

/**
 * Custom domains AND Platform Shared Free Domains.
 * Middleware rewrites `<host>/<path>` → `/site/<host>/<path>`.
 *  - Shared free domain (configured by Admin in /admin/site):
 *      `/f/<slug>` or `/<slug>` → any published campaign
 *  - Customer custom domain:
 *      `/`       → the campaign mapped to this domain (or customer's portal)
 *      `/<slug>` → any campaign of the same owner
 */
async function resolve({ params }: P) {
  const { host, path } = await params;
  const decodedHost = decodeURIComponent(host).toLowerCase();

  // Check Admin-configured shared free domains first
  const site = await getSite();
  if (site.sharedDomains.includes(decodedHost)) {
    const slug = path?.[0] === "f" ? path?.[1] : path?.[0];
    if (slug) return { ...(await loadCampaign({ slug })), sharedDomain: true };
    return { sharedRoot: true as const };
  }

  const d = await findVerifiedDomain(decodedHost);
  if (!d) return null;
  const slug = path?.[0] === "f" ? path?.[1] : path?.[0];
  if (slug) return loadCampaign({ slug, ownerId: d.owner_id });
  if (d.campaign_id) return loadCampaign({ id: d.campaign_id, ownerId: d.owner_id });
  return null;
}

async function portalFor({ params }: P) {
  const { host, path } = await params;
  if (path?.length) return null;
  const d = await findVerifiedDomain(decodeURIComponent(host));
  return d && !d.campaign_id ? loadPortal(d.owner_id, "domain") : null;
}

export async function generateMetadata(p: P): Promise<Metadata> {
  const portal = await portalFor(p);
  if (portal) return portalMetadata(portal.site, portal.owner.id);
  const d = await resolve(p);
  if (d && "sharedRoot" in d) return {};
  return campaignMetadata(d?.c, d?.brand);
}

export default async function Page(p: P) {
  const portal = await portalFor(p);
  if (portal) return <Portal site={portal.site} campaigns={portal.campaigns} />;
  const d = await resolve(p);
  if (d && "sharedRoot" in d) {
    redirect(process.env.NEXT_PUBLIC_APP_URL || "https://frame.goda.media");
  }
  if (d && !("sharedDomain" in d && d.sharedDomain) && d.perms && !d.perms.customDomain) return renderCampaign(null);
  return renderCampaign(d && d.c ? (d as Awaited<ReturnType<typeof loadCampaign>>) : null);
}
