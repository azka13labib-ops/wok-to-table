import { mockMenu } from "@/data/mockMenu";
import { calculateTotals, formatRp } from "@/lib/format";
import type {
 AdminMenuItem, AdminOrder, AdminState, DailyLedgerEntry, FloorTable, OrderStatus,
 ReservationRecord, StationType, TableStatus, ZoneId,
} from "@/types/admin";
import type { CartEntry, Totals } from "@/types/kopitiam";

export const DAILY_TARGET = 5500000;
export const ADMIN_TIME_SLOTS = ["10:00", "11:30", "13:00", "15:00", "18:00", "19:30", "20:30"] as const;
export type AdminTimeSlot = (typeof ADMIN_TIME_SLOTS)[number];
export const ADMIN_HISTORY_DAYS = 30;

export const ZONE_ORDER: ZoneId[] = ["indoor", "outdoor", "vip"];
export const ZONE_LABEL: Record<ZoneId, string> = { indoor: "Indoor AC", outdoor: "Outdoor", vip: "VIP Booth" };
export const ZONE_SHORT: Record<ZoneId, string> = { indoor: "Indoor", outdoor: "Outdoor", vip: "VIP" };
export const ZONE_IMG: Record<ZoneId, string> = {
 indoor: "/images/zone-indoor.jpg", outdoor: "/images/zone-outdoor.jpg", vip: "/images/zone-vip.jpg",
};
export const STATIONS: StationType[] = ["Wok", "Steamer", "Bar Kopi"];
export const ORDER_STATUSES: OrderStatus[] = ["BARU", "DIMASAK", "SIAP SAJI", "SELESAI"];
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = { BARU: "Baru", DIMASAK: "Dimasak", "SIAP SAJI": "Siap Saji", SELESAI: "Selesai" };
export const TABLE_STATUS_LABEL: Record<TableStatus, string> = { KOSONG: "Kosong", RESERVED: "Reserved", TERISI: "Terisi", BILL: "Bill" };

export type MenuIndex = Map<string, AdminMenuItem>;
export function indexMenu(menu: AdminMenuItem[]): MenuIndex {
 return new Map(menu.map(item => [item.id, item]));
}

/* ------------------------------------------------------------------ */
/* Dates — always local time so the ledger never drifts across UTC     */
/* ------------------------------------------------------------------ */
export function localDateKey(d: Date): string {
 return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function parseDateKey(key: string): Date {
 const [y, m, d] = key.split("-").map(Number);
 return new Date(y || 2026, (m || 1) - 1, d || 1);
}
export function addDaysKey(key: string, delta: number): string {
 const d = parseDateKey(key);
 d.setDate(d.getDate() + delta);
 return localDateKey(d);
}
export function dateKeyOfIso(iso: string): string {
 return localDateKey(new Date(iso));
}

const WEEKDAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatDateLong(key: string, withWeekday = true): string {
 const d = parseDateKey(key);
 const base = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
 return withWeekday ? `${WEEKDAYS[d.getDay()]}, ${base}` : base;
}
export function formatDateShort(key: string): string {
 const d = parseDateKey(key);
 return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}
export function formatDateCompact(key: string): string {
 const d = parseDateKey(key);
 return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}
export function weekdayOfKey(key: string): number {
 return parseDateKey(key).getDay();
}
export function weekdayShort(day: number): string {
 return ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][day] || "";
}
export function clockOfIso(iso: string): string {
 const d = new Date(iso);
 return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
export function clockWithSeconds(date: Date): string {
 return `${clockOfIso(date.toISOString())}:${String(date.getSeconds()).padStart(2, "0")}`;
}
export function minutesSinceIso(iso: string, now: number): number {
 return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}
export function elapsedLabel(iso: string, now: number): string {
 const mins = minutesSinceIso(iso, now);
 if (mins < 1) return "baru saja";
 if (mins < 60) return `${mins} mnt lalu`;
 const h = Math.floor(mins / 60);
 const m = mins % 60;
 return m ? `${h} j ${m} mnt lalu` : `${h} jam lalu`;
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */
export interface OrderLine { id: string; name: string; price: number; qty: number; line: number; station: StationType }
export interface OrderSummary extends Totals { qty: number; lines: OrderLine[] }

export function orderLines(order: AdminOrder, index: MenuIndex): OrderLine[] {
 const lines: OrderLine[] = [];
 for (const entry of order.items) {
  const item = index.get(entry.id);
  if (!item || entry.qty <= 0) continue;
  lines.push({ id: item.id, name: item.name, price: item.price, qty: entry.qty, line: item.price * entry.qty, station: item.station });
 }
 return lines;
}
export function orderSummary(order: AdminOrder, index: MenuIndex): OrderSummary {
 const lines = orderLines(order, index);
 const subtotal = lines.reduce((sum, l) => sum + l.line, 0);
 const qty = lines.reduce((sum, l) => sum + l.qty, 0);
 return { ...calculateTotals(subtotal), qty, lines };
}
export function orderStation(order: AdminOrder, index: MenuIndex): StationType | "Campuran" {
 const stations = new Set(orderLines(order, index).map(l => l.station));
 if (stations.size === 1) return Array.from(stations)[0];
 return "Campuran";
}
export function orderItemText(order: AdminOrder, index: MenuIndex): string {
 return orderLines(order, index).map(l => `${l.qty}× ${l.name}`).join(" · ");
}
export function nextOrderId(state: AdminState): string {
 let max = 100;
 for (const o of state.orders) {
  const m = /^ORD-(\d+)$/.exec(o.id);
  if (m) max = Math.max(max, Number(m[1]));
 }
 return `ORD-${max + 1}`;
}
export function orderById(state: AdminState, id: string | undefined): AdminOrder | undefined {
 return id ? state.orders.find(o => o.id === id) : undefined;
}
export function orderByTable(state: AdminState, table: FloorTable): AdminOrder | undefined {
 return orderById(state, table.orderId);
}
export function activeOrders(state: AdminState): AdminOrder[] {
 return state.orders.filter(o => o.status !== "SELESAI");
}
export function ledgerOrderIds(state: AdminState, dateKey: string): string[] {
 const entry = state.ledger.find(e => e.date === dateKey);
 if (entry) return entry.orderIds;
 return state.orders
  .filter(o => o.status === "SELESAI" && dateKeyOfIso(o.createdAt) === dateKey)
  .map(o => o.id);
}
export function completedOrdersFor(state: AdminState, dateKey: string): AdminOrder[] {
 const ids = new Set(ledgerOrderIds(state, dateKey));
 return state.orders
  .filter(o => ids.has(o.id) && o.status === "SELESAI")
  .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}
export function latestCompletedOrder(state: AdminState, todayKey: string): AdminOrder | undefined {
 const list = completedOrdersFor(state, todayKey);
 return list[list.length - 1];
}

/* ------------------------------------------------------------------ */
/* Aggregates                                                          */
/* ------------------------------------------------------------------ */
export interface DayStat {
 date: string; count: number; qty: number;
 subtotal: number; pb1: number; service: number; grand: number;
}
export function summarizeOrders(orders: AdminOrder[], date: string, index: MenuIndex): DayStat {
 let subtotal = 0, pb1 = 0, service = 0, grand = 0, qty = 0;
 for (const order of orders) {
  const s = orderSummary(order, index);
  subtotal += s.subtotal; pb1 += s.pb1; service += s.service; grand += s.grandTotal; qty += s.qty;
 }
 return { date, count: orders.length, qty, subtotal, pb1, service, grand };
}
export function ledgerSeries(state: AdminState, todayKey: string, index: MenuIndex, days = ADMIN_HISTORY_DAYS): DayStat[] {
 const byId = new Map(state.orders.map(o => [o.id, o] as const));
 const ledgerByDate = new Map<string, DailyLedgerEntry>(state.ledger.map(e => [e.date, e] as const));
 const series: DayStat[] = [];
 for (let offset = days - 1; offset >= 0; offset--) {
  const date = addDaysKey(todayKey, -offset);
  const ids = ledgerByDate.get(date)?.orderIds ?? state.orders.filter(o => o.status === "SELESAI" && dateKeyOfIso(o.createdAt) === date).map(o => o.id);
  const orders = ids.map(id => byId.get(id)).filter((o): o is AdminOrder => !!o && o.status === "SELESAI");
  series.push(summarizeOrders(orders, date, index));
 }
 return series;
}

export interface OverviewMetrics {
 today: string;
 completed: AdminOrder[];
 revenue: number; subtotal: number; pb1: number; service: number;
 completedCount: number; itemsSold: number;
 target: number; targetPct: number;
 active: AdminOrder[];
 activeByStatus: Record<"BARU" | "DIMASAK" | "SIAP SAJI", number>;
 station: Record<StationType, number>;
 mixedStation: number;
 tables: { total: number; occupied: number; bill: number; reserved: number; empty: number; pct: number };
 zones: { zone: ZoneId; total: number; occupied: number }[];
 reservations: { total: number; guests: number; vip: number; waiting: number; confirmed: number; checkedIn: number; done: number; cancelled: number };
}
export function isTableOccupied(status: TableStatus): boolean {
 return status === "TERISI" || status === "BILL";
}
export function computeOverview(state: AdminState, now: number, index: MenuIndex): OverviewMetrics {
 const today = localDateKey(new Date(now));
 const completed = completedOrdersFor(state, today);
 const day = summarizeOrders(completed, today, index);
 const active = activeOrders(state);
 const activeByStatus = { BARU: 0, DIMASAK: 0, "SIAP SAJI": 0 } as Record<"BARU" | "DIMASAK" | "SIAP SAJI", number>;
 const station: Record<StationType, number> = { Wok: 0, Steamer: 0, "Bar Kopi": 0 };
 let mixedStation = 0;
 for (const order of active) {
  if (order.status !== "SELESAI") activeByStatus[order.status] += 1;
  const st = orderStation(order, index);
  if (st === "Campuran") mixedStation += 1; else station[st] += 1;
 }
 const occupied = state.tables.filter(t => isTableOccupied(t.status)).length;
 const bill = state.tables.filter(t => t.status === "BILL").length;
 const reserved = state.tables.filter(t => t.status === "RESERVED").length;
 const totalTables = state.tables.length;
 const zones = ZONE_ORDER.map(zone => {
  const list = state.tables.filter(t => t.zone === zone);
  return { zone, total: list.length, occupied: list.filter(t => isTableOccupied(t.status)).length };
 });
 const todaysRes = state.reservations.filter(r => r.date === today);
 const reservations = {
  total: todaysRes.length,
  guests: todaysRes.filter(r => r.status !== "Batal").reduce((sum, r) => sum + r.guests, 0),
  vip: todaysRes.filter(r => r.zone === "vip" && r.status !== "Batal").length,
  waiting: todaysRes.filter(r => r.status === "Menunggu").length,
  confirmed: todaysRes.filter(r => r.status === "Dikonfirmasi").length,
  checkedIn: todaysRes.filter(r => r.status === "Check-In").length,
  done: todaysRes.filter(r => r.status === "Selesai").length,
  cancelled: todaysRes.filter(r => r.status === "Batal").length,
 };
 return {
  today, completed,
  revenue: day.grand, subtotal: day.subtotal, pb1: day.pb1, service: day.service,
  completedCount: day.count, itemsSold: day.qty,
  target: DAILY_TARGET, targetPct: Math.round((day.grand / DAILY_TARGET) * 100),
  active, activeByStatus, station, mixedStation,
  tables: { total: totalTables, occupied, bill, reserved, empty: totalTables - occupied - reserved, pct: totalTables ? Math.round((occupied / totalTables) * 100) : 0 },
  zones, reservations,
 };
}

/* ------------------------------------------------------------------ */
/* Leaderboards                                                        */
/* ------------------------------------------------------------------ */
export interface DishStat { id: string; name: string; img: string; cat: string; qty: number; revenue: number }
export function topDishes(orders: AdminOrder[], index: MenuIndex, limit = 8): DishStat[] {
 const map = new Map<string, DishStat>();
 for (const order of orders) {
  for (const l of orderLines(order, index)) {
   const item = index.get(l.id);
   if (!item) continue;
   const cur = map.get(l.id) ?? { id: item.id, name: item.name, img: item.img, cat: item.cat, qty: 0, revenue: 0 };
   cur.qty += l.qty; cur.revenue += l.line;
   map.set(l.id, cur);
  }
 }
 return Array.from(map.values()).sort((a, b) => b.qty - a.qty || b.revenue - a.revenue || a.name.localeCompare(b.name)).slice(0, limit);
}

export interface PlateStat { img: string; name: string; dishId: string; qty: number; revenue: number }
/** Aggregates sales by plate photograph — used by Mini Lazy Susan so each plate photo appears once. */
export function topPlateImages(orders: AdminOrder[], index: MenuIndex, limit = 7): PlateStat[] {
 const map = new Map<string, PlateStat & { dishes: Map<string, { qty: number; revenue: number; name: string; id: string }> }>();
 for (const order of orders) {
  for (const l of orderLines(order, index)) {
   const item = index.get(l.id);
   if (!item || !item.img.endsWith(".png")) continue;
   const cur = map.get(item.img) ?? { img: item.img, name: item.name, dishId: item.id, qty: 0, revenue: 0, dishes: new Map() };
   cur.qty += l.qty; cur.revenue += l.line;
   const d = cur.dishes.get(item.id) ?? { qty: 0, revenue: 0, name: item.name, id: item.id };
   d.qty += l.qty; d.revenue += l.line;
   cur.dishes.set(item.id, d);
   map.set(item.img, cur);
  }
 }
 return Array.from(map.values())
  .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
  .slice(0, limit)
  .map(p => {
   const best = Array.from(p.dishes.values()).sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)[0];
   return { img: p.img, qty: p.qty, revenue: p.revenue, name: best?.name ?? p.name, dishId: best?.id ?? p.dishId };
  });
}

export interface HourBucket { hour: number; label: string; count: number; revenue: number }
export function hourBuckets(orders: AdminOrder[], index: MenuIndex): HourBucket[] {
 const map = new Map<number, HourBucket>();
 for (let h = 10; h <= 22; h++) map.set(h, { hour: h, label: `${String(h).padStart(2, "0")}:00`, count: 0, revenue: 0 });
 for (const order of orders) {
  const h = new Date(order.createdAt).getHours();
  const cur = map.get(h) ?? { hour: h, label: `${String(h).padStart(2, "0")}:00`, count: 0, revenue: 0 };
  cur.count += 1; cur.revenue += orderSummary(order, index).grandTotal;
  map.set(h, cur);
 }
 return Array.from(map.values()).sort((a, b) => a.hour - b.hour);
}

export interface WeekdayBucket { day: number; label: string; days: number; average: number; total: number }
export function weekdayBuckets(series: DayStat[]): WeekdayBucket[] {
 const map = new Map<number, { total: number; days: number }>();
 for (const d of series) {
  const w = weekdayOfKey(d.date);
  const cur = map.get(w) ?? { total: 0, days: 0 };
  cur.total += d.grand; cur.days += 1; map.set(w, cur);
 }
 return [1, 2, 3, 4, 5, 6, 0].map(day => {
  const cur = map.get(day) ?? { total: 0, days: 0 };
  return { day, label: weekdayShort(day), days: cur.days, total: cur.total, average: cur.days ? Math.round(cur.total / cur.days) : 0 };
 });
}

export interface SplitStat { key: string; label: string; count: number; total: number }
export function splitBy(orders: AdminOrder[], index: MenuIndex, pick: (o: AdminOrder) => string, label: (k: string) => string): SplitStat[] {
 const map = new Map<string, { count: number; total: number }>();
 for (const order of orders) {
  const k = pick(order);
  const cur = map.get(k) ?? { count: 0, total: 0 };
  cur.count += 1; cur.total += orderSummary(order, index).grandTotal;
  map.set(k, cur);
 }
 return Array.from(map.entries())
  .map(([key, v]) => ({ key, label: label(key), count: v.count, total: v.total }))
  .sort((a, b) => b.total - a.total);
}

/* ------------------------------------------------------------------ */
/* Reservations & slots                                                */
/* ------------------------------------------------------------------ */
export function slotKey(date: string, time: string): string {
 return `${date}|${time}`;
}
/** Mirrors the storefront rule: 19:30 is closed by default unless dapur overrides it. */
export function slotIsFull(state: AdminState, date: string, time: string): boolean {
 const override = state.slotOverrides[slotKey(date, time)];
 return override === undefined ? time === "19:30" : override;
}
export function slotHasOverride(state: AdminState, date: string, time: string): boolean {
 return state.slotOverrides[slotKey(date, time)] !== undefined;
}
export function slotReservations(reservations: ReservationRecord[], date: string, time: string): ReservationRecord[] {
 return reservations.filter(r => r.date === date && r.time === time && r.status !== "Batal");
}
export function zoneMeta(zone: string): { id: ZoneId; name: string; sub: string; img: string; alt: string } {
 const found = mockMenu.SEATING_ZONES.find(z => z.id === zone) ?? mockMenu.SEATING_ZONES[0];
 const id = (found.id as ZoneId) ?? "indoor";
 return { id, name: found.name, sub: found.sub, img: found.img, alt: found.alt };
}
export function normalizeWaPhone(phone: string): string {
 const digits = phone.replace(/\D/g, "");
 if (digits.startsWith("0")) return `62${digits.slice(1)}`;
 if (digits.startsWith("8")) return `62${digits}`;
 return digits;
}
export function waHref(phone: string, message: string): string {
 return `https://wa.me/${normalizeWaPhone(phone)}?text=${encodeURIComponent(message)}`;
}

/** Admin → guest WhatsApp message (confirmation, check-in info, or cancellation). */
export function adminReservationMessage(res: ReservationRecord, menu: AdminMenuItem[]): string {
 const zone = zoneMeta(res.zone);
 const date = parseDateKey(res.date);
 const lines = res.items.flatMap(entry => {
  const item = menu.find(m => m.id === entry.id);
  return item ? [{ name: item.name, qty: entry.qty, line: item.price * entry.qty }] : [];
 });
 const totals = calculateTotals(lines.reduce((sum, l) => sum + l.line, 0));
 const count = lines.reduce((sum, l) => sum + l.qty, 0);
 const salutation: Record<ReservationRecord["status"], string> = {
  Menunggu: "Terima kasih sudah memesan meja di Royal Oriental Kopitiam. Reservasi Anda sedang kami tinjau.",
  Dikonfirmasi: "Reservasi Anda sudah kami konfirmasi. Meja ditahan 15 menit dari jam kedatangan.",
  "Check-In": res.tableId ? `Anda sudah check-in di meja ${res.tableId} (${zone.name}). Selamat menikmati hidangan kami.` : "Anda sudah check-in. Staf kami akan mengantar Anda ke meja.",
  Selesai: "Terima kasih sudah berkunjung dan menikmati hidangan kami. Sampai jumpa lagi.",
  Batal: "Reservasi ini telah kami batalkan. Silakan balas pesan ini bila ingin memilih jadwal lain.",
 };
 const out: string[] = [
  `Halo ${res.name}, salam dari Royal Oriental Kopitiam.`,
  "", salutation[res.status], "",
  `KODE BOOKING: ${res.code}`, "",
  "DETAIL RESERVASI",
  `- Nama: ${res.name}`,
  `- Jumlah Tamu: ${res.guests >= 6 ? "6+" : res.guests} orang`,
  `- Tanggal: ${formatDateLong(res.date)}`,
  `- Jam: ${res.time} WIB`,
  `- Zona: ${zone.name} (${zone.sub})`,
 ];
 if (res.tableId) out.push(`- Meja: ${res.tableId}`);
 if (res.note) out.push(`- Catatan: ${res.note}`);
 out.push("", `PRE-ORDER MEJA (${count} item)`);
 if (lines.length) lines.forEach((l, i) => out.push(`${i + 1}. ${l.qty}× ${l.name} - ${formatRp(l.line)}`));
 else out.push("- Belum ada pre-order (dipesan di tempat)");
 out.push(
  "",
  `Subtotal: ${formatRp(totals.subtotal)}`,
  `PB1 (10%): ${formatRp(totals.pb1)}`,
  `Service (5%): ${formatRp(totals.service)}`,
  `EST. TOTAL: ${formatRp(totals.grandTotal)}`,
  "",
  "Royal Oriental Kopitiam · No Pork · No Lard",
  "Balas pesan ini bila ada perubahan jumlah tamu atau jam kedatangan.",
 );
 return out.join("\n");
}
export function reservationItemsCount(res: ReservationRecord): number {
 return res.items.reduce((sum, e) => sum + e.qty, 0);
}
export function reservationEstimate(res: ReservationRecord, menu: AdminMenuItem[]): number {
 const subtotal = res.items.reduce((sum, e) => {
  const item = menu.find(m => m.id === e.id);
  return sum + (item ? item.price * e.qty : 0);
 }, 0);
 return calculateTotals(subtotal).grandTotal;
}
export function cartEntryList(entries: Array<[string, number]>): CartEntry[] {
 return entries.map(([id, qty]) => ({ id, qty }));
}
export function plateThumbLabel(item: AdminMenuItem): string {
 return `${item.name} · ${formatRp(item.price)}`;
}
