import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// Favorites are saved on the signed-in user's account (user metadata), so no extra table is needed.
let favs: string[] = [];
let signedIn = false;
let started = false;
let version = 0;
const subs = new Set<() => void>();
const emit = () => { version++; subs.forEach((f) => f()); };

async function refresh() {
  const { data } = await supabase.auth.getSession();
  const u = data.session?.user;
  signedIn = !!u;
  const raw = u?.user_metadata?.["favorites"];
  favs = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  emit();
}
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  refresh();
  supabase.auth.onAuthStateChange((e) => { if (e === "SIGNED_IN" || e === "SIGNED_OUT" || e === "USER_UPDATED") refresh(); });
}
export function useFavorites() {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version, () => 0);
  useEffect(start, []);
  return { favorites: favs, signedIn };
}
async function toggle(id: string) {
  const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
  favs = next; emit();
  const { error } = await supabase.auth.updateUser({ data: { favorites: next } });
  if (error) await refresh();
  return !error;
}

export function FavoriteButton({ productId, className = "" }: { productId: string; className?: string }) {
  const { favorites, signedIn } = useFavorites();
  const [msg, setMsg] = useState(false);
  const on = favorites.includes(productId);
  return (
    <div className={`relative ${className}`}>
      <button type="button" aria-pressed={on} aria-label={on ? "Remove from favorites" : "Add to favorites"}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (!signedIn) { setMsg(true); return; } setMsg(false); toggle(productId); }}
        className={`fav-btn ${on ? "is-on" : ""}`}>
        <Heart size={16} fill={on ? "currentColor" : "none"} strokeWidth={1.8} />
      </button>
      {msg && (
        <p className="absolute right-0 top-full z-10 mt-1 w-40 bg-popover p-2 text-right text-[11px] text-popover-foreground shadow">
          <Link to="/account" className="text-primary underline">Sign up or sign in</Link> to save favorites.
        </p>
      )}
    </div>
  );
}
