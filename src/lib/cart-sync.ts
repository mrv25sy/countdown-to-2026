// Saves each signed-in customer's cart to their account so it follows them across devices and sign-ins.
import { supabase } from "@/lib/store-client";
import { cartLines, mergeAccountCart, subscribeCart, type CartLine } from "@/lib/cart";

let userId: string | null = null;
let last = "";
let timer: ReturnType<typeof setTimeout> | undefined;

async function pull() {
  const { data } = await supabase.auth.getUser();
  const u = data.user;
  userId = u?.id ?? null;
  if (!u) return;
  const saved = (u.user_metadata?.["cart"] ?? []) as CartLine[];
  const tryMerge = () => { if (cartLines()) { mergeAccountCart(saved); push(); } else setTimeout(tryMerge, 300); };
  tryMerge();
}
function push() {
  const lines = cartLines();
  if (!userId || !lines) return;
  const json = JSON.stringify(lines);
  if (json === last) return;
  clearTimeout(timer);
  timer = setTimeout(() => { last = json; void supabase.auth.updateUser({ data: { cart: lines } }); }, 800);
}

export function startCartSync() {
  void pull();
  const { data } = supabase.auth.onAuthStateChange((e) => {
    if (e === "SIGNED_IN") void pull();
    if (e === "SIGNED_OUT") { userId = null; last = ""; }
  });
  const off = subscribeCart(push);
  return () => { data.subscription.unsubscribe(); off(); };
}
