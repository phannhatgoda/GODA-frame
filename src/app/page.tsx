import { HomeView } from "@/components/home/HomeView";
import { getUser } from "@/lib/auth";
import { getPlans } from "@/lib/plans";
import { getAccess, getSite } from "@/lib/site";

export default async function Home() {
  const [user, site, access, plans] = await Promise.all([getUser(), getSite(), getAccess(), getPlans()]);
  return <HomeView site={site} loggedIn={!!user} userId={user?.id} plans={plans} signupOpen={access.allowSignup} />;
}
