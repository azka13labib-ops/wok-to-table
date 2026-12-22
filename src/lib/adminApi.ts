import { createMockAdmin } from "@/data/mockAdmin";
import type { AdminState } from "@/types/admin";
export const ADMIN_KEY = "rok_admin_state_v5";
export const ADMIN_CHANNEL = "rok_admin_sync_v1";
const live = process.env.NEXT_PUBLIC_USE_LIVE_API === "true";
export async function readAdmin(): Promise<AdminState> {
 if (live) { // TODO: connect to FastAPI / Supabase / POS Kasir endpoint
  throw new Error("Admin live adapter belum dikonfigurasi");
 }
 const raw=localStorage.getItem(ADMIN_KEY);
 if (raw) {
  try { const value=JSON.parse(raw) as AdminState; if(value.version===1 && Array.isArray(value.menu) && Array.isArray(value.orders) && Array.isArray(value.tables) && Array.isArray(value.reservations)) return value; } catch { /* restore seed */ }
 }
 const seed=createMockAdmin(new Date());
 await writeAdmin(seed);
 return seed;
}
export async function writeAdmin(state: AdminState): Promise<void> {
 if (live) { // TODO: connect to FastAPI / Supabase / POS Kasir endpoint
  throw new Error("Admin live adapter belum dikonfigurasi");
 }
 localStorage.setItem(ADMIN_KEY,JSON.stringify(state));
 if (typeof BroadcastChannel !== "undefined") {
  const channel=new BroadcastChannel(ADMIN_CHANNEL); channel.postMessage("updated"); channel.close();
 }
 window.dispatchEvent(new Event(ADMIN_CHANNEL));
}
export async function resetAdmin(): Promise<AdminState> {
 const seed=createMockAdmin(new Date()); await writeAdmin(seed); return seed;
}
export function subscribeAdmin(callback: () => void): () => void {
 const channel=typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(ADMIN_CHANNEL) : null;
 const onStorage=(e: StorageEvent)=>{if(e.key===ADMIN_KEY) callback();};
 if(channel) channel.onmessage=callback;
 window.addEventListener("storage",onStorage);
 window.addEventListener(ADMIN_CHANNEL,callback);
 return ()=>{channel?.close();window.removeEventListener("storage",onStorage);window.removeEventListener(ADMIN_CHANNEL,callback);};
}
