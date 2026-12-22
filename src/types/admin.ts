import type { CartEntry, MenuItem, BookingForm } from "@/types/kopitiam";
export type OrderStatus = "BARU" | "DIMASAK" | "SIAP SAJI" | "SELESAI";
export type StationType = "Wok" | "Steamer" | "Bar Kopi";
export type ZoneId = "indoor" | "outdoor" | "vip";
export type TableStatus = "KOSONG" | "RESERVED" | "TERISI" | "BILL";
export type ReservationStatus = "Menunggu" | "Dikonfirmasi" | "Check-In" | "Selesai" | "Batal";
export interface AdminMenuItem extends MenuItem {
 station: StationType; soldOut: boolean; hero: boolean; heroThemeColor: string;
}
export interface AdminOrder {
 id: string; guest: string; source: "Dine-In" | "Pre-Order WA" | "Takeaway";
 status: OrderStatus; createdAt: string; items: CartEntry[]; tableId?: string;
 note?: string; payment: "Tunai" | "QRIS" | "Transfer" | "Pre-Order WA";
}
export interface FloorTable { id: string; zone: ZoneId; status: TableStatus; orderId?: string; reservationCode?: string }
export interface ReservationRecord extends BookingForm {
 code: string; status: ReservationStatus; createdAt: string; tableId?: string;
}
export interface DailyLedgerEntry { date: string; orderIds: string[] }
export interface ActivityEntry { id: string; message: string; at: string }
export interface AdminState {
 version: 1; menu: AdminMenuItem[]; orders: AdminOrder[]; reservations: ReservationRecord[];
 tables: FloorTable[]; ledger: DailyLedgerEntry[]; slotOverrides: Record<string, boolean>; activity: ActivityEntry[];
}
export type AdminTab = "overview" | "floor" | "menu" | "reservations" | "ledger";
export interface AdminUIState { tab: AdminTab; theme: "light" | "night" }
