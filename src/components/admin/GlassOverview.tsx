"use client";
import { useEffect, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import {
 ArrowRight, CalendarDays, CheckCheck, ChevronRight, Clock3, Printer, ReceiptText, Users,
} from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { formatRp } from "@/lib/format";
import {
 ZONE_LABEL, ZONE_SHORT, clockOfIso, elapsedLabel, formatDateLong, hourBuckets, indexMenu,
 orderByTable, orderSummary, computeOverview, orderStation, orderItemText, topPlateImages,
 type MenuIndex,
} from "@/lib/adminMetrics";
import {
 applyServeAndClose, applyStepOrder,
} from "@/lib/adminOps";
import { printThermalReceipt } from "@/lib/adminPrint";
import MiniLazySusan from "./MiniLazySusan";
import StationSplit from "./StationSplit";
import ThermalTicket from "./ThermalTicket";
import { useToast } from "./ui";
import type { AdminOrder, TableStatus } from "@/types/admin";

function SpringRupiah({ value }: { value: number }) {
 const count = useMotionValue(value);
 const [shown, setShown] = useState(value);
 const reduced = useReducedMotion();
 useEffect(() => {
  const unsub = count.on("change", v => setShown(Math.round(v)));
  const controls = animate(count, value, reduced ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 24 });
  return () => { controls.stop(); unsub(); };
 }, [value, count, reduced]);
 return <>{formatRp(shown)}</>;
}

const NEXT_STATUS: Record<string, { label: string; short: string }> = {
 BARU: { label: "Mulai Masak", short: "Dimasak" },
 DIMASAK: { label: "Tandai Siap Saji", short: "Siap Saji" },
 "SIAP SAJI": { label: "Sajikan & Tutup Bill", short: "Selesai" },
};

function statusTone(status: TableStatus): "gold" | "crimson" | "neutral" | "muted" {
 if (status === "BILL") return "crimson";
 if (status === "TERISI") return "gold";
 if (status === "RESERVED") return "neutral";
 return "muted";
}

export default function GlassOverview({ goOrders, goFloor, goBooking, now }: {
 goOrders: (orderId: string) => void;
 goFloor: () => void;
 goBooking: () => void;
 now: number;
}) {
 const { state, update } = useAdmin();
 const { push } = useToast();
 const [selectedId, setSelectedId] = useState("");
 const [flipped, setFlipped] = useState(false);
 if (!state) return null;

 const index: MenuIndex = indexMenu(state.menu);
 const m = computeOverview(state, now, index);
 const plates = topPlateImages(m.completed, index, 7);
 const hours = hourBuckets(m.completed, index);
 const hourMax = Math.max(1, ...hours.map(h => h.revenue));
 const active = m.active;
 const billTables = state.tables.filter(t => t.status === "BILL");
 const occupiedTables = state.tables.filter(t => t.status === "TERISI" || t.status === "BILL");
 const selectedDirect = selectedId ? state.orders.find(o => o.id === selectedId) : undefined;
 const selectedFallback = selectedDirect ?? active[0] ?? m.completed[m.completed.length - 1] ?? state.orders[0];
 const selectedOrder: AdminOrder | undefined = selectedFallback;
 const selectedTable = selectedOrder?.tableId ? state.tables.find(t => t.id === selectedOrder.tableId) : undefined;
 const selectedActiveFlag = !!selectedOrder && selectedOrder.status !== "SELESAI";
 const selectedSummary = selectedOrder ? orderSummary(selectedOrder, index) : null;

 const pickOrder = (id: string) => { setSelectedId(id); setFlipped(false); };
 const advance = () => {
  if (!selectedOrder || !selectedActiveFlag) return;
  if (selectedOrder.status === "SIAP SAJI") {
   void update(s => applyServeAndClose(s, selectedOrder.id, new Date()));
   push(`${selectedOrder.id} selesai · ${selectedOrder.tableId ? `meja ${selectedOrder.tableId} menunggu pembayaran` : "pembayaran diterima"}`);
  } else {
   const nextLabel = NEXT_STATUS[selectedOrder.status]?.short ?? "berikutnya";
   void update(s => applyStepOrder(s, selectedOrder.id, 1, new Date()));
   push(`${selectedOrder.id} → ${nextLabel}`);
  }
 };
 const print = () => {
  if (!selectedOrder) return;
  printThermalReceipt(selectedOrder, index);
  push(`Struk ${selectedOrder.id} dikirim ke printer`);
 };

 const targetLeft = m.target - m.revenue;

 return (
  <div className="rok-overview">
   <header className="rok-page-head">
    <div>
     <span className="rok-kicker">Ringkasan · {formatDateLong(m.today)}</span>
     <h1 className="rok-page-title">Dapur <em>&amp;</em> Kasir</h1>
     <p className="rok-page-sub">Satu ruang kendali untuk pesanan, meja, buku menu, reservasi, dan pembukuan shift hari ini.</p>
    </div>
    <div className="rok-head-side">
     <div className="rok-shift-clock">
      <Clock3 size={15} aria-hidden="true" />
      <div><small>Jam kasir</small><b>{clockOfIso(new Date(now).toISOString())} WIB</b></div>
     </div>
     <button type="button" className="rok-btn rok-btn-outline" onClick={goBooking}>
      <CalendarDays size={15} aria-hidden="true" /> Reservasi Hari Ini
     </button>
    </div>
   </header>

   <section className="rok-kpi-grid" aria-label="Indikator utama hari ini">
    <article className="rok-card rok-kpi rok-kpi-revenue">
     <div className="rok-kpi-top">
      <span className="rok-kicker">Omzet Hari Ini</span>
      <span className="rok-chip rok-chip-gold">{m.targetPct}% target</span>
     </div>
     <strong className="rok-kpi-big" data-testid="kpi-revenue"><SpringRupiah value={m.revenue} /></strong>
     <p className="rok-kpi-note">{m.completedCount} order selesai · {m.itemsSold} item terjual</p>
     <div className="rok-target">
      <div className="rok-target-bar"><i style={{ width: `${Math.min(100, m.targetPct)}%` }} /></div>
      <div className="rok-target-meta">
       <span>Target {formatRp(m.target)}</span>
       <b>{targetLeft <= 0 ? `Lewat ${formatRp(Math.abs(targetLeft))}` : `Kurang ${formatRp(targetLeft)}`}</b>
      </div>
     </div>
     <dl className="rok-kpi-breakdown">
      <div><dt>Subtotal</dt><dd>{formatRp(m.subtotal)}</dd></div>
      <div><dt>PB1 10%</dt><dd>{formatRp(m.pb1)}</dd></div>
      <div><dt>Service 5%</dt><dd>{formatRp(m.service)}</dd></div>
     </dl>
     <svg className="rok-kpi-spark" viewBox="0 0 220 38" preserveAspectRatio="none" aria-hidden="true">
      {hours.map((h, i) => {
       const barH = Math.max(2, Math.round((h.revenue / hourMax) * 34));
       const x = i * (220 / Math.max(1, hours.length));
       const w = 220 / Math.max(1, hours.length) - 3;
       return <motion.rect key={h.hour} x={x} y={38 - barH} width={Math.max(2, w)} height={barH} rx={1.5} fill={h.revenue === hourMax ? "#EAB93E" : "rgba(234,185,62,.42)"} initial={{ height: 0, y: 38 }} animate={{ height: barH, y: 38 - barH }} transition={{ delay: i * 0.025, duration: 0.4 }} />;
      })}
     </svg>
    </article>

    <article className="rok-card rok-kpi">
     <div className="rok-kpi-top">
      <span className="rok-kicker">Pesanan Aktif</span>
      <span className="rok-kpi-icon"><ReceiptText size={17} aria-hidden="true" /></span>
     </div>
     <strong className="rok-kpi-big">{String(active.length).padStart(2, "0")}<small> tiket</small></strong>
     <p className="rok-kpi-note">Wok {m.station.Wok} · Steamer {m.station.Steamer} · Bar Kopi {m.station["Bar Kopi"]}</p>
     <div className="rok-kpi-status">
      <span><i className="rok-dot rok-dot-gold" aria-hidden="true" /> Baru <b>{m.activeByStatus.BARU}</b></span>
      <span><i className="rok-dot rok-dot-crimson" aria-hidden="true" /> Dimasak <b>{m.activeByStatus.DIMASAK}</b></span>
      <span><i className="rok-dot rok-dot-cream" aria-hidden="true" /> Siap Saji <b>{m.activeByStatus["SIAP SAJI"]}</b></span>
     </div>
     <button type="button" className="rok-kpi-link" onClick={goFloor}>Buka antrean dapur <ArrowRight size={14} aria-hidden="true" /></button>
    </article>

    <article className="rok-card rok-kpi">
     <div className="rok-kpi-top">
      <span className="rok-kicker">Meja Terisi</span>
      <div className="rok-occupancy" aria-hidden="true">
       <svg viewBox="0 0 52 52">
        <circle cx="26" cy="26" r="21" className="rok-occupancy-track" />
        <motion.circle
         cx="26" cy="26" r="21" className="rok-occupancy-arc" pathLength={100}
         strokeDasharray={`${m.tables.pct} ${100 - m.tables.pct}`} strokeDashoffset={25}
         initial={{ strokeDasharray: "0 100" }} animate={{ strokeDasharray: `${m.tables.pct} ${100 - m.tables.pct}` }}
         transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
       </svg>
       <b>{m.tables.pct}%</b>
      </div>
     </div>
     <strong className="rok-kpi-big">{m.tables.occupied}<small> / {m.tables.total} meja</small></strong>
     <p className="rok-kpi-note">{m.tables.bill} meja menunggu bill · {m.tables.empty} kosong</p>
     <div className="rok-zone-bars">
      {m.zones.map(z => (
       <div key={z.zone}>
        <span>{ZONE_SHORT[z.zone]}</span>
        <div><i style={{ width: `${z.total ? (z.occupied / z.total) * 100 : 0}%` }} /></div>
        <b>{z.occupied}/{z.total}</b>
       </div>
      ))}
     </div>
     <button type="button" className="rok-kpi-link" onClick={goFloor}>Lihat denah 16 meja <ArrowRight size={14} aria-hidden="true" /></button>
    </article>

    <article className="rok-card rok-kpi">
     <div className="rok-kpi-top">
      <span className="rok-kicker">Reservasi Hari Ini</span>
      <span className="rok-kpi-icon"><Users size={17} aria-hidden="true" /></span>
     </div>
     <strong className="rok-kpi-big">{m.reservations.total}<small> reservasi</small></strong>
     <p className="rok-kpi-note">{m.reservations.guests} tamu · {m.reservations.vip} VIP booth · {m.reservations.checkedIn} check-in</p>
     <div className="rok-kpi-status rok-kpi-status-4">
      <span>Menunggu <b>{m.reservations.waiting}</b></span>
      <span>Dikonfirmasi <b>{m.reservations.confirmed}</b></span>
      <span>Check-In <b>{m.reservations.checkedIn}</b></span>
      <span>Selesai <b>{m.reservations.done}</b></span>
     </div>
     <button type="button" className="rok-kpi-link" onClick={goBooking}>Atur slot &amp; daftar tamu <ArrowRight size={14} aria-hidden="true" /></button>
    </article>
   </section>

   <div className="rok-ov-row1">
    <MiniLazySusan
     plates={plates.map(p => ({ id: p.img, img: p.img, name: p.name, qty: p.qty, revenue: p.revenue }))}
    />

    <StationSplit wok={m.station.Wok} steamer={m.station.Steamer} kopi={m.station["Bar Kopi"]} />

    <section className="rok-card rok-ov-receipt" aria-label="Struk pesanan aktif">
     <div className="rok-card-head">
      <div>
       <span className="rok-kicker">Struk Aktif · 80mm</span>
       <h3 className="rok-card-title">Tiket berjalan</h3>
      </div>
      <span className="rok-chip">{active.length} aktif</span>
     </div>

     {active.length > 0 && (
      <div className="rok-ticket-tabs" role="tablist" aria-label="Pilih tiket aktif">
       {active.map(order => (
        <button
         key={order.id} type="button" role="tab"
         aria-selected={selectedOrder?.id === order.id}
         className={`rok-ticket-tab${selectedOrder?.id === order.id ? " is-active" : ""}`}
         onClick={() => pickOrder(order.id)}
        >
         <b>{order.tableId ?? order.source === "Takeaway" ? (order.tableId ?? "TA") : "WA"}</b>
         <small>{order.status === "SIAP SAJI" ? "Siap" : order.status === "DIMASAK" ? "Masak" : "Baru"}</small>
        </button>
       ))}
      </div>
     )}

     {selectedOrder && selectedSummary ? (
      <>
       <div className="rok-receipt-stage">
        <ThermalTicket
         order={selectedOrder} index={index} flipped={flipped}
         onFlip={() => setFlipped(f => !f)} now={now}
         tableLabel={selectedTable ? `MEJA ${selectedTable.id}` : undefined}
        />
       </div>
       <div className="rok-ticket-meta">
        <span className={`rok-status rok-status-${selectedOrder.status.toLowerCase().replace(" ", "-")}`}>
         {selectedOrder.status === "SELESAI" ? "Lunas" : selectedOrder.status}
        </span>
        <span className="rok-ticket-station">{orderStation(selectedOrder, index)} · {elapsedLabel(selectedOrder.createdAt, now)}</span>
        {selectedOrder.tableId && <span className="rok-ticket-table">{ZONE_LABEL[selectedTable?.zone ?? "indoor"]} · {selectedOrder.tableId}</span>}
       </div>
       <div className="rok-ticket-actions">
        {selectedActiveFlag ? (
         <button type="button" className="rok-btn rok-btn-gold rok-btn-grow" onClick={advance}>
          <CheckCheck size={15} aria-hidden="true" /> {NEXT_STATUS[selectedOrder.status]?.label ?? "Lanjutkan"}
         </button>
        ) : (
         <button type="button" className="rok-btn rok-btn-gold rok-btn-grow" onClick={() => goOrders(selectedOrder.id)}>
          Buka di Meja &amp; Struk <ArrowRight size={15} aria-hidden="true" />
         </button>
        )}
        <button type="button" className="rok-btn rok-btn-outline rok-btn-icon" onClick={print} aria-label={`Cetak struk ${selectedOrder.id}`} title="Cetak struk 80mm">
         <Printer size={16} aria-hidden="true" />
        </button>
       </div>
       <p className="rok-ticket-caption">
        {selectedOrder.id} · {selectedOrder.guest} · {orderItemText(selectedOrder, index)}
       </p>
      </>
     ) : (
      <div className="rok-empty">
       <ReceiptText size={22} aria-hidden="true" />
       <b>Belum ada pesanan hari ini</b>
       <span>Buat order baru dari kasir untuk mulai mencatat.</span>
       <button type="button" className="rok-btn rok-btn-gold" onClick={goFloor}>Ke Meja &amp; Struk</button>
      </div>
     )}
    </section>
   </div>

   <div className="rok-ov-row2">
    <section className="rok-card rok-live" aria-label="Meja live">
     <div className="rok-card-head">
      <div>
       <span className="rok-kicker">Meja Live · {occupiedTables.length} dari {state.tables.length} terisi</span>
       <h3 className="rok-card-title">Meja yang sedang hidup</h3>
      </div>
      <div className="rok-live-legend">
       <span><i className="rok-dot rok-dot-gold" aria-hidden="true" /> Terisi {state.tables.filter(t => t.status === "TERISI").length}</span>
       <span><i className="rok-dot rok-dot-crimson" aria-hidden="true" /> Bill {billTables.length}</span>
       <button type="button" className="rok-text-btn" onClick={goFloor}>Semua 16 meja <ChevronRight size={14} aria-hidden="true" /></button>
      </div>
     </div>
     <div className="rok-live-grid">
      {occupiedTables.map(table => {
       const order = orderByTable(state, table);
       const summary = order ? orderSummary(order, index) : null;
       const firstItem = order?.items[0] ? index.get(order.items[0].id) : undefined;
       const selected = selectedOrder?.id === table.orderId;
       return (
        <button
         key={table.id} type="button"
         className={`rok-live-card${selected ? " is-selected" : ""}`}
         onClick={() => { if (table.orderId) pickOrder(table.orderId); }}
         aria-pressed={selected}
        >
         <span className={`rok-table-ring rok-table-ring-${table.status.toLowerCase()}`} aria-hidden="true">
          <b>{table.id.replace("T-", "")}</b>
          <small>{ZONE_SHORT[table.zone]}</small>
         </span>
         <span className="rok-live-main">
          <span className="rok-live-top">
           <b>{table.id}</b>
           <span className={`rok-status rok-status-${table.status === "BILL" ? "bill" : (order?.status ?? "baru").toLowerCase().replace(" ", "-")}`}>
            {table.status === "BILL" ? "Bill" : order?.status ?? "Terisi"}
           </span>
          </span>
          <span className="rok-live-guest">{order?.guest ?? "Tamu"} · {order ? elapsedLabel(order.createdAt, now) : "baru"}</span>
          <span className="rok-live-foot">
           <span>{summary ? `${summary.qty} item · ${formatRp(summary.grandTotal)}` : "Tanpa order"}</span>
           {table.reservationCode && <em>{table.reservationCode}</em>}
          </span>
         </span>
         {firstItem && <img className="rok-live-thumb" src={firstItem.img} alt={firstItem.name} />}
        </button>
       );
      })}
     </div>
     <p className="rok-live-note">
      <span className="rok-dot rok-dot-crimson" aria-hidden="true" /> {m.tables.bill} meja dengan status BILL menunggu pelunasan di kasir. Meja terisi dihitung dari status TERISI + BILL.
     </p>
    </section>

    <aside className="rok-card rok-activity" aria-label="Catatan shift">
     <div className="rok-card-head">
      <div>
       <span className="rok-kicker">Catatan Shift</span>
       <h3 className="rok-card-title">Jejak terbaru</h3>
      </div>
      <span className="rok-chip">{state.activity.length} catatan</span>
     </div>
     <ol className="rok-activity-list">
      {state.activity.slice(0, 6).map(entry => (
       <li key={entry.id}>
        <time dateTime={entry.at}>{clockOfIso(entry.at)}</time>
        <span>{entry.message}</span>
       </li>
      ))}
     </ol>
     <div className="rok-activity-foot">
      <span><i className="rok-dot rok-dot-gold" aria-hidden="true" /> Tersimpan lokal di perangkat kasir</span>
      <small>Kunci layar lewat menu Sync Kasir saat meninggalkan meja.</small>
     </div>
    </aside>
   </div>
  </div>
 );
}
