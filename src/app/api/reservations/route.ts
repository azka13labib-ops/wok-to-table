import { reservationMessage } from "@/lib/reservationMessage";
import { mockMenu } from "@/data/mockMenu";
import { calculateTotals, formatRp } from "@/lib/format";
import { bookingCode, whatsappUrl } from "@/lib/whatsapp";
import type { BookingForm } from "@/types/kopitiam";
// Replace this adapter with the reservation persistence service.
export async function POST(request: Request) {
 let body: unknown;
 try { body = await request.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }
 if (!body || typeof body !== "object") return Response.json({ error: "Invalid booking" }, { status: 400 });
 const b = body as Partial<BookingForm>;
 if (typeof b.name !== "string" || b.name.trim().length < 2 ||
 typeof b.phone !== "string" || !/^(?:\+?62|0)8[1-9][0-9]{6,11}$/.test(b.phone.replace(/[\s\-().]/g, "")) ||
 !Number.isInteger(b.guests) || !b.guests || b.guests < 1 || b.guests > 6 ||
 typeof b.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) ||
 typeof b.time !== "string" || !/^\d{2}:\d{2}$/.test(b.time) ||
 !mockMenu.SEATING_ZONES.some(z => z.id === b.zone) || !Array.isArray(b.items))
 return Response.json({ error: "Invalid booking" }, { status: 400 });
 let subtotal = 0;
 const lines: string[] = [];
 for (const entry of b.items) {
  if (!entry || typeof entry.id !== "string" || !Number.isInteger(entry.qty) || entry.qty < 1 || entry.qty > 99)
   return Response.json({ error: "Invalid item" }, { status: 400 });
  const item = mockMenu.MENU_ITEMS.find(i => i.id === entry.id);
  if (!item) return Response.json({ error: "Unknown item" }, { status: 400 });
  subtotal += item.price * entry.qty;
  lines.push(entry.qty + " x " + item.name);
 }
 const totals = calculateTotals(subtotal);
 const code = bookingCode();
 const message = [code, b.name, b.phone, b.date + " " + b.time, b.zone, ...lines, "TOTAL " + formatRp(totals.grandTotal)].join("\n");
 return Response.json({ bookingCode: code, whatsappUrl: whatsappUrl(reservationMessage(b as BookingForm, code)), totals });
}
