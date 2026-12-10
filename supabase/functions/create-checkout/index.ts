// Starts a Stripe Checkout session for the logged-in user.
import Stripe from "https://esm.sh/stripe@14.21.0?target=denonext";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await asUser.auth.getUser();
    if (!user) return json({ error: "Please log in again." }, 401);

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { interval } = await req.json().catch(() => ({ interval: "month" }));
    const price = interval === "year" ? Deno.env.get("STRIPE_PRICE_YEARLY") : Deno.env.get("STRIPE_PRICE_MONTHLY");
    if (!price) return json({ error: "Pricing is not configured." }, 500);

    const { data: sub } = await admin.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle();
    if (sub && ["active", "trialing"].includes(sub.status)) return json({ error: "You are already on Pro." }, 400);

    let customer = sub?.stripe_customer_id as string | undefined;
    if (!customer) {
      const c = await stripe.customers.create({ email: user.email!, metadata: { supabase_user_id: user.id } });
      customer = c.id;
      await admin.from("subscriptions").upsert({ user_id: user.id, stripe_customer_id: customer, status: "none" });
    }
    const site = (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: user.id,
      line_items: [{ price, quantity: 1 }],
      allow_promotion_codes: true,
      subscription_data: { metadata: { supabase_user_id: user.id } },
      success_url: `${site}/?paid=1`,
      cancel_url: `${site}/#plans`,
    });
    return json({ url: session.url });
  } catch (e) {
    console.error(e);
    return json({ error: "Could not start checkout." }, 500);
  }
});
