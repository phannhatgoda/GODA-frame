import { apiUser, handle, ok } from "@/lib/api";
import { getAiStatus } from "@/lib/ai";

export const GET = handle(async () => {
  await apiUser();
  return ok(await getAiStatus());
});
