import { products } from "./catalog";
import { saveOrder } from "./cloud";
import { useShop } from "./store";

type Pending = {
  id: string;
  session: string;
  owner: string;
  items: Record<string, number>;
  pickup: string;
};
const key = "volta-stripe";
async function request(data: unknown) {
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Checkout unavailable");
  return res.json();
}
export async function startPayment(
  owner: string,
  id: string,
  pickup: string,
  items: Pending["items"],
  locale: "es" | "en",
) {
  const order = { id, pickup, items, locale };
  const response = await request(order);
  if (
    new URL(response.url).origin !== "https://checkout.stripe.com" ||
    !response.id.startsWith("cs_test_")
  )
    throw new Error();
  const pending: Pending = { ...order, owner, session: response.id };
  sessionStorage.setItem(key, JSON.stringify(pending));
  location.assign(response.url);
}
export async function completePayment(owner: string, session: string | null) {
  const pending: Pending = JSON.parse(sessionStorage.getItem(key) || "null");
  if (
    !pending ||
    !session ||
    pending.session !== session ||
    pending.owner !== owner
  )
    throw new Error();
  const { id, pickup, items } = pending;
  const receipt = await request({ id, pickup, items, session });
  if (receipt.paid !== true) throw new Error();
  if (owner) await saveOrder(owner, id, pickup, items);
  useShop.setState((state) => {
    if (state.orders.some((o) => o.reference === id)) return {};
    const cart = { ...state.cart };
    const lines = products
      .filter((p) => items[p.slug])
      .map((p) => {
        const qty = items[p.slug];
        cart[p.id] = Math.max(0, (cart[p.id] || 0) - qty);
        return {
          slug: p.slug,
          name: p.name,
          detail: p.detail,
          qty,
          price: p.price,
        };
      });
    if (owner) return { cart };
    return {
      cart,
      orders: [
        { reference: id, date: Date.now(), pickup, items: lines },
        ...state.orders,
      ].slice(0, 20),
    };
  });
  sessionStorage.removeItem(key);
}
