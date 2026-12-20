import "server-only";
import { createAdminClient } from "./client";

/** Blocks (or re-enables) sign-in at the auth layer. The caller has already been authorised in SQL. */
export async function setAuthBan(userId: string, banned: boolean) {
  const { error } = await createAdminClient().auth.admin.updateUserById(
    userId,
    { ban_duration: banned ? "876000h" : "none" },
  );
  return error;
}
