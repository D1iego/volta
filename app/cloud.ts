import { createClient, type User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { type Order } from "./store";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const cloud = url && key ? createClient(url, key) : null;
export function useAccount() {
  const [user, set] = useState<User | null | undefined>(
    cloud ? undefined : null,
  );
  useEffect(() => {
    if (!cloud) return;
    const { data } = cloud.auth.onAuthStateChange((_, session) =>
      set(session?.user ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return user;
}
export function useHistory(id: string | undefined, active: boolean) {
  const [result, set] = useState<{
    id: string;
    list?: Order[];
    error?: boolean;
  }>();
  const [refresh, retry] = useState(0);
  useEffect(() => {
    set(undefined);
    if (!active || !id || !cloud) return;
    let ignore = false;
    cloud
      .from("demo_orders")
      .select("created_at, pickup, items")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (!ignore)
          set({
            id,
            error: !!error,
            list: data?.map((row) => ({
              date: Date.parse(row.created_at),
              pickup: row.pickup,
              items: row.items,
            })),
          });
      });
    return () => {
      ignore = true;
    };
  }, [id, active, refresh]);
  return {
    result: result?.id === id ? result : undefined,
    reload: () => retry((x) => x + 1),
  };
}
export async function saveOrder(
  userId: string,
  id: string,
  pickup: string,
  items: Record<string, number>,
) {
  if (!cloud) throw new Error();
  const { data } = await cloud.auth.getUser();
  if (data.user?.id !== userId) throw new Error();
  const { error } = await cloud
    .from("demo_orders")
    .insert({ id, pickup, items });
  if (!error) return;
  if (error.code === "23505") {
    const { data } = await cloud
      .from("demo_orders")
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (data) return;
  }
  throw error;
}
