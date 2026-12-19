import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const attempts = new Map<string, { count: number; until: number }>();
function constantTimeEqual(a: string, b: string) {
  const encoder = new TextEncoder();
  const aa = encoder.encode(a), bb = encoder.encode(b);
  let diff = aa.length ^ bb.length;
  for (let i = 0; i < Math.max(aa.length, bb.length); i++) diff |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const now = Date.now();
  const current = attempts.get(ip);
  if (current && current.until > now && current.count >= 8) return json({ error: "बहुत अधिक प्रयास हुए हैं। कुछ देर बाद कोशिश करें।" }, 429);
  if (!Deno.env.get("RENTSAATHI_ADMIN_ID") || !Deno.env.get("RENTSAATHI_ADMIN_KEY") ||
      !Deno.env.get("SUPABASE_URL") || !Deno.env.get("SUPABASE_ANON_KEY") ||
      !Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) {
    return json({ error: "Admin login अभी configure नहीं हुआ है।" }, 503);
  }

  let input: { adminId?: string; adminKey?: string };
  try { input = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const expectedId = Deno.env.get("RENTSAATHI_ADMIN_ID")!;
  const expectedKey = Deno.env.get("RENTSAATHI_ADMIN_KEY")!;
  const valid = constantTimeEqual(input.adminId ?? "", expectedId) &&
    constantTimeEqual(input.adminKey ?? "", expectedKey);
  if (!valid) {
    const next = current && current.until > now ? current : { count: 0, until: now + 10 * 60_000 };
    next.count++;
    attempts.set(ip, next);
    return json({ error: "Admin User ID या Access Key गलत है।" }, 401);
  }
  attempts.delete(ip);

  const email = "tanshuonline@gmail.com";
  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const publicClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError || !linkData?.properties?.hashed_token) {
    return json({ error: "Admin sign-in link तैयार नहीं हो सका।" }, 503);
  }
  const { data: authData, error: authError } = await publicClient.auth.verifyOtp({
    email, token_hash: linkData.properties.hashed_token, type: "magiclink",
  });
  if (authError || !authData.session || !authData.user) {
    return json({ error: "Admin session जारी नहीं हो सका।" }, 503);
  }
  const { error: profileError } = await admin.from("rentsaathi_profiles")
    .upsert({ id: authData.user.id, role: "admin" }, { onConflict: "id" });
  if (profileError) return json({ error: "Admin profile तैयार नहीं हो सका।" }, 503);

  return json({ session: authData.session });
});
