import type { Handler } from "@netlify/functions";
import Stripe from "stripe";
import {
  provisionPremiumCredits,
  suspendPremiumCredits,
  PREMIUM_MONTHLY_DEFAULT,
} from "../../lib/rate-limit";
import { getServiceSupabase } from "../../lib/supabase";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "");

const handler: Handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return { statusCode: 500, body: "Webhook secret not configured" };
  }

  const sig = event.headers["stripe-signature"];
  if (!sig || !event.body) {
    return { statusCode: 400, body: "Missing signature or body" };
  }

  let stripeEvent: Stripe.Event;
  try {
    stripeEvent = stripe.webhooks.constructEvent(
      event.body,
      sig,
      webhookSecret
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid signature";
    return { statusCode: 400, body: `Webhook Error: ${message}` };
  }

  const supabase = getServiceSupabase();

  try {
    switch (stripeEvent.type) {
      case "invoice.paid": {
        const invoice = stripeEvent.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id;

        if (!customerId || !supabase) break;

        const { data: profile } = await supabase
          .from("user_profiles")
          .select("id")
          .eq("stripe_customer_id", customerId)
          .single();

        if (profile) {
          await provisionPremiumCredits(profile.id, PREMIUM_MONTHLY_DEFAULT);
          await supabase
            .from("user_profiles")
            .update({
              stripe_customer_id: customerId,
              tier: "premium",
              updated_at: new Date().toISOString(),
            })
            .eq("id", profile.id);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = stripeEvent.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer?.id;

        if (!customerId || !supabase) break;

        const { data: profile } = await supabase
          .from("user_profiles")
          .select("id")
          .eq("stripe_customer_id", customerId)
          .single();

        if (profile) {
          await suspendPremiumCredits(profile.id);
        }
        break;
      }

      default:
        break;
    }

    return { statusCode: 200, body: JSON.stringify({ received: true }) };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook handler failed";
    return { statusCode: 500, body: message };
  }
};

export { handler };
