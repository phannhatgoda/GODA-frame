import { HomeView } from "@/components/home/HomeView";
import { getUser } from "@/lib/auth";
import { getCommunityFeed } from "@/lib/community";
import { getPlans } from "@/lib/plans";
import { getAccess, getSite } from "@/lib/site";

export default async function Home() {
  const [user, site, access, plans, communityFeed] = await Promise.all([
    getUser(),
    getSite(),
    getAccess(),
    getPlans(),
    getCommunityFeed({ sort: "trending", limit: 6 }).catch(() => undefined),
  ]);
  return <HomeView site={site} loggedIn={!!user} userId={user?.id} plans={plans} communityFeed={communityFeed} signupOpen={access.allowSignup} />;
}
