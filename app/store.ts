import { create } from "zustand";
import { persist } from "zustand/middleware";
import { products } from "./catalog";
type State = {
  cart: Record<string, number>;
  likes: string[];
  toggle: (id: string) => void;
  change: (id: string, amount: number) => void;
  orders: {
    date: number;
    reference?: string;
    pickup: string;
    items: {
      slug: string;
      name: string;
      detail: string;
      qty: number;
      price: number;
    }[];
  }[];
  checkout: (pickup: string) => void;
};
export type Order = State["orders"][number];
export const useShop = create<State>()(
  persist(
    (set) => ({
      cart: {},
      likes: [],
      toggle: (id) =>
        set(({ likes }) => ({
          likes: likes.includes(id)
            ? likes.filter((x) => x !== id)
            : [...likes, id],
        })),
      change: (id, amount) =>
        set(({ cart }) => ({
          cart: {
            ...cart,
            [id]: Math.max(0, Math.min(10, (cart[id] || 0) + amount)),
          },
        })),
      orders: [],
      checkout: (pickup) =>
        set(({ cart, orders }) => {
          const items = products
            .filter((p) => cart[p.id])
            .map(({ id, slug, name, detail, price }) => ({
              slug,
              name,
              detail,
              price,
              qty: cart[id],
            }));
          return items.length
            ? {
                cart: {},
                orders: [{ date: Date.now(), items, pickup }, ...orders].slice(
                  0,
                  20,
                ),
              }
            : {};
        }),
    }),
    { name: "volta-v1", skipHydration: true },
  ),
);
