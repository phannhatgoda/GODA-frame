import { apiUser, handle, ok } from "@/lib/api";
import { getAiStatus } from "@/lib/ai";

export const GET = handle(async () => {
  const user = await apiUser();
  return ok(await getAiStatus(user.id));
});
