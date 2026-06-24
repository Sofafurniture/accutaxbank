import { createHash } from "crypto";
import { getServiceSupabase } from "./supabase";
import type { UserTier } from "./types";

const GUEST_DAILY_LIMIT = 1;
const FREE_MONTHLY_LIMIT = 5;
const PREMIUM_MONTHLY_DEFAULT = 500;

export function hashIp(ip: string): string {
  return createHash("sha256").update(ip + (process.env.IP_SALT ?? "ledger-salt")).digest("hex");
}

export async function checkGuestRateLimit(ipHash: string): Promise<{
  allowed: boolean;
  remaining: number;
}> {
  const supabase = getServiceSupabase();
  if (!supabase) {
    return { allowed: true, remaining: GUEST_DAILY_LIMIT };
  }

  const { data } = await supabase
    .from("ip_ratelimit_logs")
    .select("*")
    .eq("ip_hash", ipHash)
    .single();

  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  if (!data) {
    return { allowed: true, remaining: GUEST_DAILY_LIMIT };
  }

  const lastAction = new Date(data.last_action_timestamp);
  if (lastAction < oneDayAgo) {
    return { allowed: true, remaining: GUEST_DAILY_LIMIT };
  }

  const remaining = Math.max(0, GUEST_DAILY_LIMIT - data.daily_count);
  return { allowed: remaining > 0, remaining };
}

export async function incrementGuestRateLimit(ipHash: string): Promise<void> {
  const supabase = getServiceSupabase();
  if (!supabase) return;

  const { data } = await supabase
    .from("ip_ratelimit_logs")
    .select("*")
    .eq("ip_hash", ipHash)
    .single();

  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  if (!data) {
    await supabase.from("ip_ratelimit_logs").insert({
      ip_hash: ipHash,
      last_action_timestamp: now.toISOString(),
      daily_count: 1,
    });
    return;
  }

  const lastAction = new Date(data.last_action_timestamp);
  const count =
    lastAction < oneDayAgo ? 1 : (data.daily_count as number) + 1;

  await supabase
    .from("ip_ratelimit_logs")
    .upsert({
      ip_hash: ipHash,
      last_action_timestamp: now.toISOString(),
      daily_count: count,
    });
}

export async function checkUserCredits(
  userId: string,
  pagesNeeded: number,
  tier: UserTier
): Promise<{ allowed: boolean; remaining: number; message?: string }> {
  const supabase = getServiceSupabase();
  if (!supabase) {
    return { allowed: true, remaining: FREE_MONTHLY_LIMIT };
  }

  await supabase.rpc("reset_expired_credits");

  const { data: ledger } = await supabase
    .from("credit_ledgers")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (!ledger) {
    return {
      allowed: false,
      remaining: 0,
      message: "No credit ledger found for user.",
    };
  }

  const allocated =
    tier === "premium" ? ledger.allocated_pages : FREE_MONTHLY_LIMIT;
  const remaining = allocated - ledger.used_pages;

  if (pagesNeeded > remaining) {
    return {
      allowed: false,
      remaining,
      message: `Insufficient page credits. Need ${pagesNeeded}, have ${remaining}.`,
    };
  }

  return { allowed: true, remaining };
}

export async function deductUserCredits(
  userId: string,
  pagesUsed: number
): Promise<void> {
  const supabase = getServiceSupabase();
  if (!supabase) return;

  const { data: ledger } = await supabase
    .from("credit_ledgers")
    .select("used_pages")
    .eq("user_id", userId)
    .single();

  if (!ledger) return;

  await supabase
    .from("credit_ledgers")
    .update({
      used_pages: ledger.used_pages + pagesUsed,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
}

export async function logConversion(
  userId: string | null,
  filename: string,
  pagesCounted: number,
  formatExported: string
): Promise<void> {
  const supabase = getServiceSupabase();
  if (!supabase) return;

  await supabase.from("conversion_history").insert({
    user_id: userId,
    filename,
    pages_counted: pagesCounted,
    format_exported: formatExported,
  });
}

export async function provisionPremiumCredits(
  userId: string,
  pages: number = PREMIUM_MONTHLY_DEFAULT
): Promise<void> {
  const supabase = getServiceSupabase();
  if (!supabase) return;

  const renewsAt = new Date();
  renewsAt.setMonth(renewsAt.getMonth() + 1);
  renewsAt.setDate(1);

  await supabase
    .from("credit_ledgers")
    .upsert({
      user_id: userId,
      allocated_pages: pages,
      used_pages: 0,
      renews_at: renewsAt.toISOString(),
      updated_at: new Date().toISOString(),
    });

  await supabase
    .from("user_profiles")
    .update({ tier: "premium", updated_at: new Date().toISOString() })
    .eq("id", userId);
}

export async function suspendPremiumCredits(userId: string): Promise<void> {
  const supabase = getServiceSupabase();
  if (!supabase) return;

  await supabase
    .from("user_profiles")
    .update({ tier: "free_tier", updated_at: new Date().toISOString() })
    .eq("id", userId);

  await supabase
    .from("credit_ledgers")
    .update({
      allocated_pages: FREE_MONTHLY_LIMIT,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
}

export { GUEST_DAILY_LIMIT, FREE_MONTHLY_LIMIT, PREMIUM_MONTHLY_DEFAULT };
