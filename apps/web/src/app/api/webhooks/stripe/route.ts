import { applyCheckoutCompleted, verifyStripeSignature } from "@metalbasket/db";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (!secret || secret.startsWith("dummy") || secret.includes("dummy")) {
    return Response.json({ error: "Stripe webhook secret is a dummy. No event was accepted." }, { status: 503 });
  }
  const payload = await request.text();
  const signature = request.headers.get("stripe-signature") ?? "";
  if (!verifyStripeSignature(payload, signature, secret)) {
    return Response.json({ error: "Bad signature" }, { status: 400 });
  }
  const event = JSON.parse(payload) as {
    id?: string;
    type?: string;
    data?: { object?: { id?: string; client_reference_id?: string; payment_intent?: string; amount_total?: number; metadata?: { accountId?: string } } };
  };
  if (event.type === "checkout.session.completed" && event.id && event.data?.object) {
    const session = event.data.object;
    const accountId = session.metadata?.accountId ?? session.client_reference_id;
    const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : "";
    if (!accountId || !paymentIntentId || !session.id) {
      return Response.json({ error: "Checkout session is missing the account or payment intent." }, { status: 400 });
    }
    await applyCheckoutCompleted({
      id: event.id,
      accountId,
      paymentIntentId,
      checkoutSessionId: session.id,
      amountUsd: (session.amount_total ?? 0) / 100,
    });
  }
  return Response.json({ received: true });
}
