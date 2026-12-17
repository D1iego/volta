import Stripe from "stripe";
import { products } from "../../catalog";

export function settings() {
  const key = process.env.STRIPE_SECRET_KEY;
  const origin = process.env.VOLTA_URL;
  if (!key?.startsWith("sk_test_") || !origin) return null;
  try {
    const url = new URL(origin);
    if (url.origin !== origin.replace(/\/$/, "")) return null;
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && url.hostname === "localhost")
    )
      return null;
    return { key, origin: url.origin };
  } catch {
    return null;
  }
}

type RequestData = {
  id: string;
  pickup: string;
  items: Record<string, number>;
  session?: string;
  locale?: "es" | "en";
};

export function parseOrder(body: RequestData) {
  if (
    !body ||
    typeof body.id !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      body.id,
    )
  )
    return null;
  if (
    !["Miraflores", "San Isidro"].includes(body.pickup) ||
    !body.items ||
    typeof body.items !== "object" ||
    Array.isArray(body.items)
  )
    return null;
  const entries = Object.entries(body.items).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  if (!entries.length || entries.length > products.length) return null;
  const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  let amount = 0;
  for (const [slug, qty] of entries) {
    const item = products.find((p) => p.slug === slug);
    if (!item || !Number.isInteger(qty) || qty < 1 || qty > 10) return null;
    amount += item.price * 100 * qty;
    line_items.push({
      quantity: qty,
      price_data: {
        currency: "pen",
        unit_amount: item.price * 100,
        product_data: { name: item.name, description: item.detail },
      },
    });
  }
  return {
    id: body.id,
    metadata: {
      pickup: body.pickup,
      cart: JSON.stringify(entries),
      app: "volta",
    },
    line_items,
    amount,
  };
}

export async function handle(
  body: RequestData,
  origin: string,
  sessions: Stripe["checkout"]["sessions"],
) {
  const order = parseOrder(body);
  if (!order)
    return Response.json({ error: "Pedido inválido" }, { status: 400 });
  const { id, metadata, line_items, amount } = order;
  if (body.session !== undefined) {
    if (
      typeof body.session !== "string" ||
      !/^cs_test_[A-Za-z0-9]{1,200}$/.test(body.session)
    )
      return Response.json({ paid: false }, { status: 400 });
    const s = await sessions.retrieve(body.session);
    const paid =
      s.id === body.session &&
      s.livemode === false &&
      s.mode === "payment" &&
      s.status === "complete" &&
      s.payment_status === "paid" &&
      s.currency === "pen" &&
      s.amount_total === amount &&
      s.client_reference_id === id &&
      s.metadata?.app === metadata.app &&
      s.metadata.pickup === metadata.pickup &&
      s.metadata.cart === metadata.cart;
    return Response.json({ paid }, { status: paid ? 200 : 409 });
  }
  const session = await sessions.create(
    {
      mode: "payment",
      allowed_payment_method_types: ["card"],
      locale: body.locale === "en" ? "en" : "es",
      line_items,
      metadata,
      client_reference_id: id,
      success_url: origin + "/?volta=ok&session={CHECKOUT_SESSION_ID}",
      cancel_url: origin + "/?volta=cancel",
    },
    { idempotencyKey: "volta-" + id },
  );
  if (
    session.livemode !== false ||
    !session.id.startsWith("cs_test_") ||
    !session.url ||
    new URL(session.url).origin !== "https://checkout.stripe.com"
  )
    throw new Error("Invalid Checkout session");
  return Response.json({ url: session.url, id: session.id });
}
