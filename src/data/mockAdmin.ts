import { mockMenu } from "@/data/mockMenu";
import { addDaysKey, localDateKey, type AdminTimeSlot } from "@/lib/adminMetrics";
import type {
 AdminMenuItem, AdminOrder, AdminState, FloorTable, ReservationRecord, ReservationStatus,
 StationType,
} from "@/types/admin";
import type { CartEntry } from "@/types/kopitiam";

/* ------------------------------------------------------------------ */
/* Seed constants — 5.950.000 subtotal → PB1 595.000 + Service 297.500 */
/* Grand total hari ini: Rp 6.842.500 dari 42 order SELESAI            */
/* ------------------------------------------------------------------ */
const HERO_THEME: Record<string, string> = {
 "rice-hainan-fried": "#623015", "rice-hainan-white": "#5A3921", "rice-nasgor": "#5C1D0E",
 "noodle-ckt": "#4A1418", "bev-kaya-toast": "#5A3921", "dim-royal-platter": "#4A1418", "roast-chicken": "#5C1D0E",
};

function stationOf(cat: string): StationType {
 if (cat === "BEVERAGES") return "Bar Kopi";
 if (cat === "DIMSUM") return "Steamer";
 return "Wok";
}

function buildMenu(): AdminMenuItem[] {
 return mockMenu.MENU_ITEMS.map(item => {
  const hero = mockMenu.HERO_DISHES.some(h => h.id === item.id);
  return {
   ...item,
   station: stationOf(item.cat),
   soldOut: false,
   hero,
   heroThemeColor: HERO_THEME[item.id] ?? "#560D11",
  };
 });
}

type SeedItem = [string, number];
type SeedRow = [string, string, AdminOrder["source"], AdminOrder["payment"], string, string | null, SeedItem[]];

/** 8 order aktif: 5 stasiun Wok, 3 stasiun Steamer. */
const ACTIVE_SEED: Array<{
 id: string; guest: string; source: AdminOrder["source"]; payment: AdminOrder["payment"];
 tableId: string; status: AdminOrder["status"]; minutesAgo: number; note: string; items: SeedItem[];
}> = [
 { id: "ORD-104", guest: "Keluarga Tan", source: "Dine-In", payment: "Tunai", tableId: "T-03", status: "DIMASAK", minutesAgo: 12, note: "Hainan fried gurih, CKT tanpa kerang.", items: [["rice-hainan-fried", 2], ["noodle-ckt", 1]] },
 { id: "ORD-105", guest: "Pak Hendra", source: "Dine-In", payment: "QRIS", tableId: "T-06", status: "BARU", minutesAgo: 4, note: "Nasi goreng pedas, telur mata sapi.", items: [["rice-nasgor", 1], ["roast-wings", 1]] },
 { id: "ORD-106", guest: "Mbak Ayu", source: "Dine-In", payment: "QRIS", tableId: "T-07", status: "DIMASAK", minutesAgo: 17, note: "Kecap manis dipisah.", items: [["noodle-hokkien", 1], ["rice-ayam-kecap", 1]] },
 { id: "ORD-107", guest: "Keluarga Lim", source: "Dine-In", payment: "Transfer", tableId: "T-13", status: "SIAP SAJI", minutesAgo: 9, note: "VIP · potong 8 bagian, sambal terpisah.", items: [["roast-chicken-half", 1], ["rice-hainan-white", 1]] },
 { id: "ORD-108", guest: "Mas Dimas", source: "Dine-In", payment: "Tunai", tableId: "T-08", status: "BARU", minutesAgo: 3, note: "CKT ekstra pedas.", items: [["noodle-ckt-prawn", 2], ["roast-satay", 1]] },
 { id: "ORD-109", guest: "Ibu Wati", source: "Dine-In", payment: "QRIS", tableId: "T-02", status: "SIAP SAJI", minutesAgo: 6, note: "Dim sum dikukus dua kali.", items: [["dim-royal-platter", 1], ["dim-hargow", 1], ["dim-eggtart", 1]] },
 { id: "ORD-110", guest: "Bang Rizal", source: "Dine-In", payment: "QRIS", tableId: "T-14", status: "DIMASAK", minutesAgo: 15, note: "VIP · tanpa cilantro.", items: [["dim-siewmai", 2], ["dim-cheongfun", 1], ["dim-bakpao", 1]] },
 { id: "ORD-111", guest: "Ibu Lina", source: "Dine-In", payment: "Tunai", tableId: "T-01", status: "SIAP SAJI", minutesAgo: 8, note: "Sajikan bersama teh hangat.", items: [["dim-hargow", 1], ["dim-springroll", 1], ["dim-ode", 1]] },
];

/** 42 order SELESAI hari ini (termasuk 3 order meja BILL: T-15, T-04, T-09). */
const COMPLETED_SEED: SeedRow[] = [
 ["ORD-112", "Mbak Ayu", "Dine-In", "QRIS", "11:00", null, [["roast-chicken", 1], ["bev-teh-tarik", 1]]],
 ["ORD-113", "Kak Sinta", "Dine-In", "Tunai", "11:30", null, [["rice-hainan-fried", 1], ["rice-beef-blackbean", 1]]],
 ["ORD-114", "Keluarga Lim", "Takeaway", "Tunai", "11:30", null, [["rice-hainan-white", 2], ["bev-teh-tarik", 1], ["bev-kaya-toast", 2]]],
 ["ORD-115", "Pak Teguh", "Dine-In", "QRIS", "11:45", null, [["rice-hainan-fried", 3], ["rice-hainan-white", 2]]],
 ["ORD-116", "Pak Salim", "Dine-In", "QRIS", "11:45", null, [["rice-hainan-white", 3], ["rice-nasgor", 2], ["dim-eggtart", 2]]],
 ["ORD-117", "Mas Yoga", "Pre-Order WA", "Tunai", "12:15", null, [["roast-chicken-half", 2], ["bev-kaya-toast", 1], ["rice-hainan-white", 1]]],
 ["ORD-118", "Bang Iwan", "Takeaway", "Transfer", "12:45", null, [["bev-kopi-c", 1], ["bev-kaya-toast", 3], ["rice-ayam-kari", 3]]],
 ["ORD-119", "Pak Hendra", "Dine-In", "QRIS", "12:45", null, [["bev-teh-tarik", 3], ["bev-teh-o", 2], ["rice-hainan-fried", 1]]],
 ["ORD-120", "Pak Yusuf", "Dine-In", "QRIS", "13:15", null, [["bev-milo-dino", 1]]],
 ["ORD-121", "Mbak Putri", "Takeaway", "Tunai", "13:30", null, [["roast-chicken", 1], ["dim-guotie", 1], ["roast-wings", 2]]],
 ["ORD-122", "Kak Nadia", "Dine-In", "Tunai", "13:30", null, [["rice-hainan-fried", 2], ["bev-kelapa", 1], ["roast-chicken", 2]]],
 ["ORD-123", "Mbak Rara", "Dine-In", "QRIS", "14:15", null, [["rice-hainan-fried", 1], ["dim-siubao", 1], ["bev-kopi-c", 1]]],
 ["ORD-124", "Mbak Tari", "Pre-Order WA", "QRIS", "14:45", null, [["dim-springroll", 1], ["bev-aren-latte", 1]]],
 ["ORD-125", "Kak Vina", "Takeaway", "Tunai", "15:15", null, [["dim-siubao", 1], ["roast-satay", 2]]],
 ["ORD-126", "Ibu Wati", "Dine-In", "Transfer", "17:30", null, [["bev-kopi-o", 2], ["rice-ayam-kari", 2]]],
 ["ORD-127", "Ibu Lina", "Dine-In", "QRIS", "17:30", null, [["bev-teh-tarik", 2], ["bev-kaya-toast", 2]]],
 ["ORD-128", "Pak Gunawan", "Takeaway", "QRIS", "17:45", null, [["rice-nasgor-seafood", 1], ["roast-platter", 2]]],
 ["ORD-129", "Mas Fajar", "Dine-In", "Tunai", "18:00", null, [["bev-yuan-yang", 2], ["dim-eggtart", 2]]],
 ["ORD-130", "Keluarga Ong", "Dine-In", "Tunai", "18:00", null, [["rice-nasgor", 1], ["noodle-ckt", 1], ["roast-wings", 1]]],
 ["ORD-131", "Pak Bambang", "Pre-Order WA", "QRIS", "18:00", null, [["rice-hainan-white", 1], ["dim-guotie", 1]]],
 ["ORD-132", "Pak Joko", "Takeaway", "QRIS", "18:15", null, [["bev-kaya-toast", 3]]],
 ["ORD-133", "Keluarga Widjaja", "Dine-In", "Tunai", "18:15", null, [["bev-matcha", 1], ["rice-nasgor", 1], ["dim-hargow", 1]]],
 ["ORD-134", "Keluarga Tan", "Dine-In", "Transfer", "18:15", null, [["bev-lemon-tea", 2], ["rice-hainan-white", 2], ["rice-ayam-kecap", 2]]],
 ["ORD-135", "Ibu Ratna", "Takeaway", "QRIS", "18:15", null, [["dim-bakpao", 2], ["bev-kaya-toast", 1]]],
 ["ORD-136", "Ibu Yuni", "Dine-In", "QRIS", "18:30", null, [["rice-hainan-fried", 2]]],
 ["ORD-137", "Bang Dedi", "Dine-In", "Tunai", "18:30", null, [["bev-kopi-o", 1], ["dim-siewmai", 1], ["bev-aren-latte", 2]]],
 ["ORD-138", "Ibu Dewi", "Pre-Order WA", "Tunai", "18:45", null, [["bev-kaya-toast", 1], ["rice-hainan-fried", 1], ["roast-platter", 1]]],
 ["ORD-139", "Ibu Sari", "Takeaway", "QRIS", "19:00", null, [["rice-teriyaki", 1]]],
 ["ORD-140", "Pak Rudi", "Dine-In", "QRIS", "19:00", null, [["noodle-ckt", 2], ["rice-hainan-fried", 1]]],
 ["ORD-141", "Mas Dimas", "Dine-In", "Tunai", "19:00", null, [["dim-hargow", 2], ["bev-kaya-toast", 2]]],
 ["ORD-142", "Bang Rizal", "Takeaway", "Transfer", "19:00", null, [["dim-eggtart", 1]]],
 ["ORD-143", "Pak Adi", "Dine-In", "QRIS", "19:15", null, [["rice-hainan-white", 2], ["noodle-hokkien", 2]]],
 ["ORD-144", "Ibu Melati", "Dine-In", "QRIS", "19:15", null, [["rice-ayam-kecap", 2], ["dim-siewmai", 1]]],
 ["ORD-145", "Keluarga Ngo", "Pre-Order WA", "Tunai", "19:30", null, [["rice-hainan-combo", 1], ["dim-hargow", 1]]],
 ["ORD-146", "Keluarga Halim", "Takeaway", "Tunai", "20:00", null, [["noodle-hokkien", 1], ["rice-nasgor", 2]]],
 ["ORD-147", "Ibu Nia", "Dine-In", "QRIS", "20:15", null, [["bev-kaya-toast", 1], ["rice-nasgor-seafood", 1]]],
 ["ORD-148", "Mbak Ayu", "Dine-In", "QRIS", "20:45", null, [["noodle-pedas", 2], ["noodle-ckt", 2], ["rice-hainan-fried", 2]]],
 ["ORD-149", "Kak Sinta", "Takeaway", "Tunai", "21:45", null, [["rice-ikan-asin", 2], ["bev-teh-tarik", 2], ["bev-jeruk", 1]]],
 ["ORD-150", "Keluarga Lim", "Dine-In", "Transfer", "21:45", null, [["rice-hainan-white", 1], ["rice-hainan-fried", 1], ["rice-ikan-asin", 2]]],
 ["ORD-151", "Pak Teguh", "Dine-In", "QRIS", "19:50", "T-15", [["rice-nasgor-seafood", 1], ["rice-hainan-fried", 3], ["roast-chicken", 2], ["dim-lobak", 1], ["bev-pandan-latte", 2], ["rice-nasgor", 1]]],
 ["ORD-152", "Pak Salim", "Dine-In", "QRIS", "20:15", "T-04", [["rice-hainan-white", 1], ["noodle-ckt", 2], ["roast-chicken-half", 2], ["rice-ayam-penyet", 2], ["roast-herbal", 3], ["rice-hainan-fried", 2]]],
 ["ORD-153", "Mas Yoga", "Dine-In", "QRIS", "21:05", "T-09", [["dim-springroll", 1], ["dim-bakpao", 1], ["noodle-udang-mentega", 1], ["bev-teh-o", 1], ["dim-ode", 1], ["noodle-sayur", 1]]],
];

interface ReservationSeed {
 code: string; name: string; phone: string; guests: number; time: AdminTimeSlot;
 zone: string; status: ReservationStatus; tableId?: string; note?: string; items?: SeedItem[]; createdMinsAgo: number;
}

/** 12 reservasi hari ini: 48 tamu, 3 VIP, 3 check-in (ROK-2102 → T-13, ROK-2103 → T-01, ROK-2110 → T-14). */
const TODAY_RESERVATIONS: ReservationSeed[] = [
 { code: "ROK-2100", name: "Ibu Wati", phone: "0812-3456-7800", guests: 4, time: "10:00", zone: "indoor", status: "Dikonfirmasi", note: "Meja dekat jendela bila memungkinkan.", createdMinsAgo: 1560 },
 { code: "ROK-2101", name: "Pak Yusuf", phone: "0812-3456-7801", guests: 4, time: "11:30", zone: "outdoor", status: "Dikonfirmasi", note: "Ada 1 kursi bayi.", createdMinsAgo: 1420 },
 { code: "ROK-2102", name: "Keluarga Lim", phone: "0812-3456-7802", guests: 4, time: "11:30", zone: "vip", status: "Check-In", tableId: "T-13", note: "Perayaan ulang tahun — kami bawa kue sendiri.", items: [["dim-royal-platter", 1], ["rice-hainan-white", 2]], createdMinsAgo: 2880 },
 { code: "ROK-2103", name: "Ibu Lina", phone: "0812-3456-7803", guests: 4, time: "13:00", zone: "indoor", status: "Check-In", tableId: "T-01", createdMinsAgo: 960 },
 { code: "ROK-2104", name: "Kak Sinta", phone: "0812-3456-7804", guests: 4, time: "13:00", zone: "outdoor", status: "Menunggu", note: "Datang dengan dua anak.", createdMinsAgo: 180 },
 { code: "ROK-2105", name: "Pak Gunawan", phone: "0812-3456-7805", guests: 4, time: "15:00", zone: "indoor", status: "Dikonfirmasi", createdMinsAgo: 720 },
 { code: "ROK-2106", name: "Mbak Putri", phone: "0812-3456-7806", guests: 4, time: "15:00", zone: "outdoor", status: "Menunggu", createdMinsAgo: 95 },
 { code: "ROK-2107", name: "Keluarga Tan", phone: "0812-3456-7807", guests: 4, time: "18:00", zone: "vip", status: "Dikonfirmasi", note: "Salah satu tamu vegetarian.", items: [["roast-chicken-half", 1], ["rice-hainan-fried", 2], ["bev-teh-tarik", 4]], createdMinsAgo: 610 },
 { code: "ROK-2108", name: "Pak Adi", phone: "0812-3456-7808", guests: 4, time: "18:00", zone: "indoor", status: "Dikonfirmasi", createdMinsAgo: 420 },
 { code: "ROK-2109", name: "Ibu Ratna", phone: "0812-3456-7809", guests: 4, time: "20:30", zone: "indoor", status: "Dikonfirmasi", items: [["roast-platter", 1], ["bev-kaya-toast", 2]], createdMinsAgo: 300 },
 { code: "ROK-2110", name: "Bang Rizal", phone: "0812-3456-7810", guests: 4, time: "20:30", zone: "vip", status: "Check-In", tableId: "T-14", note: "Meja VIP, musik pelan.", createdMinsAgo: 200 },
 { code: "ROK-2111", name: "Ibu Melati", phone: "0812-3456-7811", guests: 4, time: "20:30", zone: "outdoor", status: "Menunggu", createdMinsAgo: 22 },
];

const ARCHIVE_RESERVATIONS: Array<ReservationSeed & { daysAgo: number }> = [
 { code: "ROK-2092", name: "Ibu Dewi", phone: "0812-3456-7792", guests: 4, time: "11:30", zone: "indoor", status: "Selesai", items: [["rice-hainan-white", 2], ["bev-kaya-toast", 2]], daysAgo: 1, createdMinsAgo: 1800 },
 { code: "ROK-2093", name: "Pak Bambang", phone: "0812-3456-7793", guests: 4, time: "13:00", zone: "outdoor", status: "Selesai", daysAgo: 1, createdMinsAgo: 1700 },
 { code: "ROK-2094", name: "Mbak Tari", phone: "0812-3456-7794", guests: 4, time: "18:00", zone: "vip", status: "Selesai", items: [["roast-chicken-half", 1], ["bev-teh-tarik", 2]], daysAgo: 1, createdMinsAgo: 1600 },
 { code: "ROK-2095", name: "Mas Fajar", phone: "0812-3456-7795", guests: 4, time: "20:30", zone: "indoor", status: "Batal", note: "Berhalangan hadir.", daysAgo: 1, createdMinsAgo: 1500 },
 { code: "ROK-2096", name: "Ibu Sari", phone: "0812-3456-7796", guests: 4, time: "10:00", zone: "indoor", status: "Selesai", daysAgo: 2, createdMinsAgo: 3200 },
 { code: "ROK-2097", name: "Pak Joko", phone: "0812-3456-7797", guests: 4, time: "15:00", zone: "outdoor", status: "Selesai", items: [["dim-royal-platter", 1], ["dim-hargow", 1]], daysAgo: 2, createdMinsAgo: 3100 },
 { code: "ROK-2098", name: "Kak Vina", phone: "0812-3456-7798", guests: 4, time: "19:30", zone: "vip", status: "Selesai", items: [["rice-hainan-fried", 2], ["bev-aren-latte", 2]], daysAgo: 2, createdMinsAgo: 3000 },
 { code: "ROK-2099", name: "Pak Rudi", phone: "0812-3456-7799", guests: 4, time: "20:30", zone: "indoor", status: "Batal", daysAgo: 2, createdMinsAgo: 2900 },
];

const TABLES_SEED: FloorTable[] = [
 { id: "T-01", zone: "indoor", status: "TERISI", orderId: "ORD-111", reservationCode: "ROK-2103" },
 { id: "T-02", zone: "indoor", status: "TERISI", orderId: "ORD-109" },
 { id: "T-03", zone: "indoor", status: "TERISI", orderId: "ORD-104" },
 { id: "T-04", zone: "indoor", status: "BILL", orderId: "ORD-152" },
 { id: "T-05", zone: "indoor", status: "KOSONG" },
 { id: "T-06", zone: "indoor", status: "TERISI", orderId: "ORD-105" },
 { id: "T-07", zone: "outdoor", status: "TERISI", orderId: "ORD-106" },
 { id: "T-08", zone: "outdoor", status: "TERISI", orderId: "ORD-108" },
 { id: "T-09", zone: "outdoor", status: "BILL", orderId: "ORD-153" },
 { id: "T-10", zone: "outdoor", status: "KOSONG" },
 { id: "T-11", zone: "outdoor", status: "KOSONG" },
 { id: "T-12", zone: "outdoor", status: "KOSONG" },
 { id: "T-13", zone: "vip", status: "TERISI", orderId: "ORD-107", reservationCode: "ROK-2102" },
 { id: "T-14", zone: "vip", status: "TERISI", orderId: "ORD-110", reservationCode: "ROK-2110" },
 { id: "T-15", zone: "vip", status: "BILL", orderId: "ORD-151" },
 { id: "T-16", zone: "vip", status: "KOSONG" },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function atLocal(day: Date, hhmm: string): Date {
 const [h, m] = hhmm.split(":").map(Number);
 return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
}
function cart(items: SeedItem[]): CartEntry[] {
 return items.map(([id, qty]) => ({ id, qty }));
}
function mulberry32(seed: number): () => number {
 let a = seed >>> 0;
 return () => {
  a = (a + 0x6D2B79F5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}
function pick<T>(rand: () => number, list: T[]): T {
 return list[Math.floor(rand() * list.length) % list.length];
}

/* History pool — deterministic 29 prior days for Laporan 30 hari. */
const HIST_WEIGHTS: Array<[string, number]> = [
 ["rice-hainan-fried", 7], ["rice-hainan-white", 7], ["rice-nasgor", 6], ["noodle-ckt", 5], ["roast-chicken", 5],
 ["bev-kaya-toast", 5], ["bev-teh-tarik", 5], ["dim-hargow", 4], ["dim-siewmai", 4], ["dim-royal-platter", 3],
 ["roast-chicken-half", 3], ["bev-kopi-c", 4], ["bev-aren-latte", 4], ["rice-nasgor-seafood", 3], ["roast-wings", 3],
 ["noodle-hokkien", 3], ["bev-milo-dino", 3], ["rice-hainan-combo", 2], ["roast-platter", 2], ["dim-eggtart", 3],
 ["noodle-ckt-prawn", 2], ["bev-yuan-yang", 3], ["bev-kopi-o", 3], ["rice-ayam-kecap", 3], ["rice-ayam-kari", 3],
 ["roast-satay", 2], ["roast-duck", 2], ["bev-lemon-tea", 2], ["dim-springroll", 2], ["roast-herbal", 2],
];
const HIST_GUESTS = [
 "Ibu Wati", "Pak Hendra", "Mbak Ayu", "Mas Dimas", "Keluarga Tan", "Ibu Lina", "Pak Yusuf", "Kak Sinta",
 "Bang Rizal", "Ibu Ratna", "Pak Gunawan", "Mbak Putri", "Keluarga Lim", "Pak Adi", "Ibu Yuni", "Mas Fajar",
 "Kak Nadia", "Pak Teguh", "Ibu Melati", "Bang Dedi", "Keluarga Ong", "Mbak Rara", "Pak Salim", "Keluarga Ngo",
 "Ibu Dewi", "Pak Bambang", "Mbak Tari", "Mas Yoga", "Keluarga Halim", "Ibu Sari", "Pak Joko", "Kak Vina",
];
const HIST_SOURCES: AdminOrder["source"][] = ["Dine-In", "Dine-In", "Dine-In", "Dine-In", "Takeaway", "Pre-Order WA"];
const HIST_PAYMENTS: AdminOrder["payment"][] = ["QRIS", "QRIS", "QRIS", "Tunai", "Tunai", "Transfer"];
const HIST_WEIGHT_TOTAL = HIST_WEIGHTS.reduce((sum, [, w]) => sum + w, 0);

function pickHistItem(rand: () => number, used: Set<string>): string {
 for (let attempt = 0; attempt < 12; attempt++) {
  let r = rand() * HIST_WEIGHT_TOTAL;
  for (const [id, w] of HIST_WEIGHTS) {
   r -= w;
   if (r <= 0) {
    if (!used.has(id)) { used.add(id); return id; }
    break;
   }
  }
 }
 const fallback = mockMenu.MENU_ITEMS.find(m => !used.has(m.id));
 const id = fallback?.id ?? mockMenu.MENU_ITEMS[0].id;
 used.add(id);
 return id;
}

function buildHistory(now: Date, todayKey: string): { orders: AdminOrder[]; ledger: Array<{ date: string; orderIds: string[] }> } {
 const orders: AdminOrder[] = [];
 const ledger: Array<{ date: string; orderIds: string[] }> = [];
 for (let d = 1; d < 30; d++) {
  const dateKey = addDaysKey(todayKey, -d);
  const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d);
  const wd = dayDate.getDay();
  const weekend = wd === 5 || wd === 6 || wd === 0;
  const rand = mulberry32(0x524f4b + d * 7919);
  const count = (weekend ? 15 : 12) + Math.floor(rand() * 4);
  const minutes: number[] = [];
  for (let i = 0; i < count; i++) {
   const r = rand();
   const band = r < 0.36 ? [11 * 60, 14 * 60 + 30] : r < 0.48 ? [14 * 60 + 30, 17 * 60 + 30] : [17 * 60 + 30, 21 * 60 + 45];
   const m = band[0] + Math.floor(rand() * (band[1] - band[0]));
   minutes.push(Math.round(m / 5) * 5);
  }
  minutes.sort((a, b) => a - b);
  const ids: string[] = [];
  minutes.forEach((mins, i) => {
   const used = new Set<string>();
   const lineCount = 3 + Math.floor(rand() * 3);
   const items: CartEntry[] = [];
   for (let l = 0; l < lineCount; l++) {
    const id = pickHistItem(rand, used);
    const q = rand();
    const qty = q < 0.35 ? 1 : q < 0.7 ? 2 : q < 0.9 ? 3 : 4;
    items.push({ id, qty });
   }
   const id = `HIST-${dateKey}-${String(i + 1).padStart(2, "0")}`;
   ids.push(id);
   orders.push({
    id,
    guest: pick(rand, HIST_GUESTS),
    source: pick(rand, HIST_SOURCES),
    status: "SELESAI",
    createdAt: new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(mins / 60), mins % 60, 0, 0).toISOString(),
    items,
    payment: pick(rand, HIST_PAYMENTS),
   });
  });
  ledger.push({ date: dateKey, orderIds: ids });
 }
 return { orders, ledger };
}

/* ------------------------------------------------------------------ */
/* Seed factory                                                        */
/* ------------------------------------------------------------------ */
export function createMockAdmin(now: Date): AdminState {
 const todayKey = localDateKey(now);
 const menu = buildMenu();

 const activeOrders: AdminOrder[] = ACTIVE_SEED.map(o => ({
  id: o.id,
  guest: o.guest,
  source: o.source,
  status: o.status,
  createdAt: new Date(now.getTime() - o.minutesAgo * 60000).toISOString(),
  items: cart(o.items),
  tableId: o.tableId,
  note: o.note,
  payment: o.payment,
 }));

 const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
 const completedOrders: AdminOrder[] = COMPLETED_SEED.map(([id, guest, source, payment, time, tableId, items]) => ({
  id, guest, source, payment, status: "SELESAI",
  createdAt: atLocal(todayDate, time).toISOString(),
  items: cart(items),
  ...(tableId ? { tableId } : {}),
 }));

 const history = buildHistory(now, todayKey);
 const todayIds = [...completedOrders]
  .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  .map(o => o.id);

 const mapTodayRes = (r: ReservationSeed): ReservationRecord => ({
  code: r.code, name: r.name, phone: r.phone, guests: r.guests, date: todayKey, time: r.time, zone: r.zone,
  note: r.note ?? "", items: cart(r.items ?? []), status: r.status,
  createdAt: new Date(now.getTime() - r.createdMinsAgo * 60000).toISOString(),
  ...(r.tableId ? { tableId: r.tableId } : {}),
 });
 const mapArchiveRes = (r: ReservationSeed & { daysAgo: number }): ReservationRecord => {
  const dateKey = addDaysKey(todayKey, -r.daysAgo);
  return {
   code: r.code, name: r.name, phone: r.phone, guests: r.guests, date: dateKey, time: r.time, zone: r.zone,
   note: r.note ?? "", items: cart(r.items ?? []), status: r.status,
   createdAt: new Date(now.getTime() - (r.daysAgo * 1440 + r.createdMinsAgo) * 60000).toISOString(),
  };
 };

 const reservations: ReservationRecord[] = [
  ...TODAY_RESERVATIONS.map(mapTodayRes),
  ...ARCHIVE_RESERVATIONS.map(mapArchiveRes),
 ];

 const orders: AdminOrder[] = [...activeOrders, ...completedOrders, ...history.orders];
 const ledger = [{ date: todayKey, orderIds: todayIds }, ...history.ledger];
 const tables: FloorTable[] = TABLES_SEED.map(t => ({ ...t }));

 const minutesAgo = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
 const activity = [
  { id: "seed-act-1", message: "Pembayaran ORD-152 · Meja T-04 lunas via QRIS", at: minutesAgo(6) },
  { id: "seed-act-2", message: "ORD-111 → Siap Saji · Meja T-01", at: minutesAgo(8) },
  { id: "seed-act-3", message: "ORD-104 → Dimasak · Meja T-03", at: minutesAgo(11) },
  { id: "seed-act-4", message: "Reservasi ROK-2111 masuk dari Web Tamu", at: minutesAgo(22) },
  { id: "seed-act-5", message: "Target harian Rp 5.500.000 terlampaui · 124%", at: minutesAgo(34) },
 ];

 return { version: 1, menu, orders, reservations, tables, ledger, slotOverrides: {}, activity };
}
