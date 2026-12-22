import {
 ORDER_STATUS_LABEL, ZONE_LABEL, formatDateCompact, localDateKey, nextOrderId, orderSummary,
 slotIsFull, slotKey,
} from "@/lib/adminMetrics";
import type { AdminMenuItem, AdminOrder, AdminState, OrderStatus, ReservationRecord } from "@/types/admin";
import type { CartEntry, Taste } from "@/types/kopitiam";

const ACTIVITY_LIMIT = 40;

export function withActivity(state: AdminState, message: string, now: Date): AdminState {
 const entry = { id: `act-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, message, at: now.toISOString() };
 return { ...state, activity: [entry, ...state.activity].slice(0, ACTIVITY_LIMIT) };
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */
export function applySetOrderStatus(state: AdminState, orderId: string, next: OrderStatus, now: Date): AdminState {
 const order = state.orders.find(o => o.id === orderId);
 if (!order || order.status === next || order.status === "SELESAI") return state;
 if (order.status === "BARU" && next === "SIAP SAJI") return state;
 const linkedTable = state.tables.find(t => t.orderId === orderId) ?? state.tables.find(t => t.orderId === undefined && t.id === order.tableId);
 let tables = state.tables;
 let ledger = state.ledger;
 if (next === "SELESAI") {
  const today = localDateKey(now);
  const existing = ledger.find(e => e.date === today);
  if (existing) {
   if (!existing.orderIds.includes(orderId)) {
    ledger = ledger.map(e => (e === existing ? { ...e, orderIds: [...e.orderIds, orderId] } : e));
   }
  } else {
   ledger = [{ date: today, orderIds: [orderId] }, ...ledger];
  }
  if (linkedTable) {
   tables = tables.map(t => (t.id === linkedTable.id ? { ...t, status: "BILL" as const, orderId } : t));
  }
 } else if (linkedTable && linkedTable.status === "RESERVED") {
  tables = tables.map(t => (t.id === linkedTable.id ? { ...t, status: "TERISI" as const, orderId } : t));
 }
 const orders = state.orders.map(o => (o.id === orderId ? { ...o, status: next } : o));
 const message = next === "SELESAI"
  ? `${orderId} selesai · ${linkedTable ? `meja ${linkedTable.id} menunggu pembayaran` : `${order.source} lunas`}`
  : `${orderId} → ${ORDER_STATUS_LABEL[next]}${linkedTable ? ` · meja ${linkedTable.id}` : ""}`;
 const nextState = { ...state, orders, tables, ledger };
 return withActivity(nextState, message, now);
}

export function applyStepOrder(state: AdminState, orderId: string, direction: -1 | 1, now: Date): AdminState {
 const order = state.orders.find(o => o.id === orderId);
 if (!order || order.status === "SELESAI") return state;
 const flow: OrderStatus[] = ["BARU", "DIMASAK", "SIAP SAJI"];
 const idx = flow.indexOf(order.status);
 const target = idx + direction;
 if (target < 0 || target >= flow.length) return state;
 return applySetOrderStatus(state, orderId, flow[target], now);
}

/** Serves the order and settles it: SELESAI, revenue enters today's ledger, table waits as BILL. */
export function applyServeAndClose(state: AdminState, orderId: string, now: Date): AdminState {
 const order = state.orders.find(o => o.id === orderId);
 if (!order || order.status !== "SIAP SAJI") return state;
 return applySetOrderStatus(state, orderId, "SELESAI", now);
}

export function applyClearTable(state: AdminState, tableId: string, now: Date): AdminState {
 const table = state.tables.find(t => t.id === tableId);
 if (!table || table.status === "KOSONG") return state;
 const linkedOrder = table.orderId ? state.orders.find(o => o.id === table.orderId) : undefined;
 if (linkedOrder && linkedOrder.status !== "SELESAI") return state;
 const reservationCode = table.reservationCode;
 const tables = state.tables.map(t => {
  if (t.id !== tableId) return t;
  const { orderId: _orderId, reservationCode: _reservationCode, ...rest } = t;
  return { ...rest, status: "KOSONG" as const };
 });
 const reservations = reservationCode
  ? state.reservations.map(r => (r.code === reservationCode && r.status === "Check-In" ? { ...r, status: "Selesai" as const } : r))
  : state.reservations;
 const message = `Meja ${tableId} dibersihkan${reservationCode ? ` · reservasi ${reservationCode} selesai` : ""}`;
 return withActivity({ ...state, tables, reservations }, message, now);
}

export interface WalkInDraft {
 guest: string; source: AdminOrder["source"]; tableId?: string; note?: string;
 payment: AdminOrder["payment"]; items: CartEntry[];
}

export function applyCreateOrder(state: AdminState, draft: WalkInDraft, now: Date): AdminState {
 const validIds = new Set(state.menu.filter(m => !m.soldOut).map(m => m.id));
 const items = draft.items.filter(e => e.qty > 0 && validIds.has(e.id));
 if (!items.length) return state;
 const id = nextOrderId(state);
 const table = draft.tableId
  ? state.tables.find(t => t.id === draft.tableId && (t.status === "KOSONG" || t.status === "RESERVED"))
  : undefined;
 const note = draft.note?.trim();
 const order: AdminOrder = {
  id,
  guest: draft.guest.trim() || "Tamu Walk-In",
  source: draft.source,
  status: "BARU",
  createdAt: now.toISOString(),
  items,
  payment: draft.payment,
  ...(table ? { tableId: table.id } : {}),
  ...(note ? { note } : {}),
 };
 const tables = table
  ? state.tables.map(t => {
   if (t.id !== table.id) return t;
   return { id: t.id, zone: t.zone, status: "TERISI" as const, orderId: id, ...(t.reservationCode ? { reservationCode: t.reservationCode } : {}) };
  })
  : state.tables;
 const qty = items.reduce((sum, e) => sum + e.qty, 0);
 return withActivity(
  { ...state, orders: [order, ...state.orders], tables },
  `${id} masuk dapur${table ? ` · meja ${table.id}` : ` · ${order.source}`} (${qty} item)`,
  now,
 );
}

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */
export const PRICE_MIN = 1000;
export const PRICE_MAX = 999500;
export const PRICE_STEP = 500;
export const HERO_LIMIT = 7;

export function isValidMenuPrice(price: number): boolean {
 return Number.isFinite(price) && Math.round(price) === price && price >= PRICE_MIN && price <= PRICE_MAX && price % PRICE_STEP === 0;
}
export function applySetMenuPrice(state: AdminState, itemId: string, price: number, now: Date): AdminState {
 const item = state.menu.find(m => m.id === itemId);
 if (!item || !isValidMenuPrice(price) || item.price === price) return state;
 const menu = state.menu.map(m => (m.id === itemId ? { ...m, price } : m));
 return withActivity({ ...state, menu }, `Harga ${item.name} diubah ke Rp ${price.toLocaleString("id-ID")}`, now);
}
export function applyToggleSoldOut(state: AdminState, itemId: string, now: Date): AdminState {
 const item = state.menu.find(m => m.id === itemId);
 if (!item) return state;
 const soldOut = !item.soldOut;
 const menu = state.menu.map(m => (m.id === itemId ? { ...m, soldOut } : m));
 return withActivity({ ...state, menu }, `${item.name} ${soldOut ? "ditandai habis" : "tersedia kembali"}`, now);
}
export function heroCount(menu: AdminMenuItem[]): number {
 return menu.filter(m => m.hero && !m.soldOut).length;
}
export function applyToggleHero(state: AdminState, itemId: string, now: Date): AdminState {
 const item = state.menu.find(m => m.id === itemId);
 if (!item) return state;
 if (!item.hero && (item.soldOut || heroCount(state.menu) >= HERO_LIMIT)) return state;
 const hero = !item.hero;
 const menu = state.menu.map(m => (m.id === itemId ? { ...m, hero } : m));
 return withActivity({ ...state, menu }, `${item.name} ${hero ? "dipasang di Lazy Susan hero" : "dilepas dari Lazy Susan hero"}`, now);
}
export function applySetTaste(state: AdminState, itemId: string, taste: Taste): AdminState {
 const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
 const nextTaste: Taste = { sweet: clamp(taste.sweet), savory: clamp(taste.savory), spicy: clamp(taste.spicy) };
 const item = state.menu.find(m => m.id === itemId);
 if (!item) return state;
 if (item.taste.sweet === nextTaste.sweet && item.taste.savory === nextTaste.savory && item.taste.spicy === nextTaste.spicy) return state;
 const menu = state.menu.map(m => (m.id === itemId ? { ...m, taste: nextTaste } : m));
 return { ...state, menu };
}
export function applySaveMenuItem(state: AdminState, item: AdminMenuItem, now: Date): AdminState {
 const prev = state.menu.find(m => m.id === item.id);
 if (!prev || !item.name.trim() || !isValidMenuPrice(item.price)) return state;
 const menu = state.menu.map(m => (m.id === item.id ? { ...item, name: item.name.trim() } : m));
 return withActivity({ ...state, menu }, `Menu ${item.name.trim()} diperbarui`, now);
}

/* ------------------------------------------------------------------ */
/* Slots                                                               */
/* ------------------------------------------------------------------ */
export function applyToggleSlot(state: AdminState, date: string, time: string, now: Date): AdminState {
 const nextFull = !slotIsFull(state, date, time);
 const slotOverrides = { ...state.slotOverrides, [slotKey(date, time)]: nextFull };
 return withActivity(
  { ...state, slotOverrides },
  `Slot ${time} · ${formatDateCompact(date)} ${nextFull ? "ditutup untuk tamu" : "dibuka untuk tamu"}`,
  now,
 );
}

/* ------------------------------------------------------------------ */
/* Reservations                                                        */
/* ------------------------------------------------------------------ */
export function applyConfirmReservation(state: AdminState, code: string, now: Date): AdminState {
 const res = state.reservations.find(r => r.code === code);
 if (!res || res.status !== "Menunggu") return state;
 const reservations = state.reservations.map(r => (r.code === code ? { ...r, status: "Dikonfirmasi" as const } : r));
 return withActivity({ ...state, reservations }, `Reservasi ${code} dikonfirmasi · ${res.name}`, now);
}

export function applyCheckInReservation(state: AdminState, code: string, tableId: string | null, now: Date): AdminState {
 const res = state.reservations.find(r => r.code === code);
 if (!res || (res.status !== "Menunggu" && res.status !== "Dikonfirmasi")) return state;
 const table = tableId ? state.tables.find(t => t.id === tableId) : undefined;
 if (tableId && (!table || (table.status !== "KOSONG" && table.status !== "RESERVED"))) return state;
 const tables = state.tables.map(t => {
  if (!table || t.id !== table.id) return t;
  const { orderId: _orderId, ...rest } = t;
  return { ...rest, status: "RESERVED" as const, reservationCode: code };
 });
 const reservations = state.reservations.map(r => (
  r.code === code ? { ...r, status: "Check-In" as const, ...(table ? { tableId: table.id } : {}) } : r
 ));
 return withActivity(
  { ...state, tables, reservations },
  `Reservasi ${code} check-in${table ? ` di meja ${table.id} (${ZONE_LABEL[table.zone]})` : " tanpa meja"}`,
  now,
 );
}

function releaseReservationTable(state: AdminState, tableId: string | undefined, code: string): AdminState["tables"] {
 if (!tableId) return state.tables;
 return state.tables.map(t => {
  if (t.id !== tableId || t.reservationCode !== code) return t;
  if (t.status === "RESERVED") {
   const { reservationCode: _code, orderId: _orderId, ...rest } = t;
   return { ...rest, status: "KOSONG" as const };
  }
  return { ...t, reservationCode: undefined };
 });
}

export function applyCompleteReservation(state: AdminState, code: string, now: Date): AdminState {
 const res = state.reservations.find(r => r.code === code);
 if (!res || (res.status !== "Check-In" && res.status !== "Dikonfirmasi")) return state;
 const reservations = state.reservations.map(r => (r.code === code ? { ...r, status: "Selesai" as const } : r));
 const tables = releaseReservationTable(state, res.tableId, code);
 return withActivity({ ...state, reservations, tables }, `Reservasi ${code} selesai · ${res.name}`, now);
}

export function applyCancelReservation(state: AdminState, code: string, now: Date): AdminState {
 const res = state.reservations.find(r => r.code === code);
 if (!res || res.status === "Selesai" || res.status === "Batal") return state;
 const reservations = state.reservations.map(r => (r.code === code ? { ...r, status: "Batal" as const } : r));
 const tables = releaseReservationTable(state, res.tableId, code);
 return withActivity({ ...state, reservations, tables }, `Reservasi ${code} dibatalkan · ${res.name}`, now);
}

/** Helper used by UI previews before committing a state change. */
export function previewOrderTotal(state: AdminState, items: CartEntry[]): number {
 const order: AdminOrder = {
  id: "PREVIEW", guest: "", source: "Dine-In", status: "BARU", createdAt: new Date().toISOString(),
  items, payment: "Tunai",
 };
 const index = new Map(state.menu.map(m => [m.id, m] as const));
 return orderSummary(order, index).grandTotal;
}

export type ReservationAction = "konfirmasi" | "checkin" | "selesai" | "batal";

export function reservationActionsFor(res: ReservationRecord): ReservationAction[] {
 switch (res.status) {
  case "Menunggu": return ["konfirmasi", "checkin", "batal"];
  case "Dikonfirmasi": return ["checkin", "selesai", "batal"];
  case "Check-In": return ["selesai", "batal"];
  default: return [];
 }
}
