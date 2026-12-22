import { mockMenu } from "@/data/mockMenu";
import { calculateTotals, formatRp } from "@/lib/format";
import type { BookingForm, MenuItem } from "@/types/kopitiam";
export function reservationMessage(b: BookingForm, code: string, menu: MenuItem[] = mockMenu.MENU_ITEMS): string {
 const zone = mockMenu.SEATING_ZONES.find(z => z.id === b.zone);
 const date = new Date(b.date + "T12:00:00");
 const day = date.toLocaleDateString("id-ID", { weekday: "long" });
 const month = date.toLocaleDateString("id-ID", { month: "long" });
 const lines = b.items.flatMap(e => {
  const item = menu.find(i => i.id === e.id);
  return item ? [{ name: item.name, qty: e.qty, line: item.price * e.qty }] : [];
 });
 const totals = calculateTotals(lines.reduce((sum, l) => sum + l.line, 0));
 const count = lines.reduce((sum, l) => sum + l.qty, 0);
 const result = [
  "Halo Royal Oriental Kopitiam, saya ingin reservasi meja.", "",
  "KODE BOOKING: " + code, "", "DETAIL RESERVASI",
  "- Nama: " + b.name, "- No. WhatsApp: " + b.phone,
  "- Jumlah Tamu: " + (b.guests >= 6 ? "6+" : b.guests) + " orang",
  "- Tanggal: " + day + ", " + date.getDate() + " " + month + " " + date.getFullYear(),
  "- Jam: " + b.time + " WIB", "- Zona: " + (zone ? zone.name + " (" + zone.sub + ")" : b.zone)
 ];
 if (b.note) result.push("- Catatan: " + b.note);
 result.push("", "PRE-ORDER MEJA (" + count + " item)");
 if (lines.length) lines.forEach((l, i) => result.push((i + 1) + ". " + l.qty + "x " + l.name + " — " + formatRp(l.line)));
 else result.push("- Belum ada pre-order (akan dipesan di tempat)");
 result.push("", "Subtotal: " + formatRp(totals.subtotal), "PB1 (10%): " + formatRp(totals.pb1),
  "Service (5%): " + formatRp(totals.service), "EST. TOTAL: " + formatRp(totals.grandTotal), "",
  "Mohon konfirmasi ketersediaan meja saya. Terima kasih!");
 return result.join("\n");
}
