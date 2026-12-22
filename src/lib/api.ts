import { reservationMessage } from "@/lib/reservationMessage";
import { mockMenu } from "@/data/mockMenu";
import { calculateTotals } from "@/lib/format";
import { bookingCode, whatsappUrl } from "@/lib/whatsapp";
import type { BookingForm, Catalog, ReservationResult, MenuItem } from "@/types/kopitiam";
const live = process.env.NEXT_PUBLIC_USE_LIVE_API === "true";
export async function getCatalog(): Promise<Catalog> {
 if (!live) return mockMenu;
 const response = await fetch("/api/menu");
 if (!response.ok) throw new Error("Catalog unavailable");
 return response.json() as Promise<Catalog>;
}
export async function submitReservation(payload: BookingForm, menu: MenuItem[] = mockMenu.MENU_ITEMS): Promise<ReservationResult> {
 if (live) {
  const response = await fetch("/api/reservations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!response.ok) throw new Error("Reservation failed");
  return response.json() as Promise<ReservationResult>;
 }
 const subtotal = payload.items.reduce((sum, entry) => sum + (menu.find(i => i.id === entry.id)?.price || 0) * entry.qty, 0);
 const totals = calculateTotals(subtotal);
 const code = bookingCode();
 return { bookingCode: code, totals, whatsappUrl: whatsappUrl(reservationMessage(payload, code, menu)) };
}
