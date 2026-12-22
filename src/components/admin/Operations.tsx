"use client";
import { useEffect, useMemo, useState } from "react";
import {
 ArrowLeft, ArrowRight, Check, CheckCheck, Clock3, MapPin, Plus, Printer, ReceiptText, Search, Users,
} from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { formatRp } from "@/lib/format";
import {
 ORDER_STATUS_LABEL, TABLE_STATUS_LABEL, ZONE_IMG, ZONE_LABEL, ZONE_ORDER, ZONE_SHORT,
 clockOfIso, computeOverview, elapsedLabel, formatDateLong, indexMenu, orderLines, orderStation, orderSummary,
 zoneMeta, type MenuIndex,
} from "@/lib/adminMetrics";
import {
 applyClearTable, applyServeAndClose, applySetOrderStatus, applyStepOrder,
} from "@/lib/adminOps";
import { printThermalReceipt } from "@/lib/adminPrint";
import { Modal, cx, useToast } from "./ui";
import ThermalTicket from "./ThermalTicket";
import OrderBuilder from "./OrderBuilder";
import type { AdminOrder, FloorTable, OrderStatus, ZoneId } from "@/types/admin";

type LaneStatus = "BARU" | "DIMASAK" | "SIAP SAJI";
const LANES: Array<{ status: LaneStatus; title: string; sub: string; num: string }> = [
 { status: "BARU", title: "Baru", sub: "Tiket baru masuk dari kasir & web", num: "01" },
 { status: "DIMASAK", title: "Dimasak", sub: "Sedang di wok, steamer, atau bar kopi", num: "02" },
 { status: "SIAP SAJI", title: "Siap Saji", sub: "Siap diantar atau diambil tamu", num: "03" },
];
const FLOW: OrderStatus[] = ["BARU", "DIMASAK", "SIAP SAJI", "SELESAI"];

export default function Operations({ openNew, focusOrder, onFocusConsumed, now }: {
 openNew: number;
 focusOrder: string;
 onFocusConsumed: () => void;
 now: number;
}) {
 const { state, update } = useAdmin();
 const { push } = useToast();
 const [zoneFilter, setZoneFilter] = useState<"all" | ZoneId>("all");
 const [queueQuery, setQueueQuery] = useState("");
 const [tableDrawerId, setTableDrawerId] = useState("");
 const [ticketId, setTicketId] = useState("");
 const [flip, setFlip] = useState(false);
 const [dragOver, setDragOver] = useState<LaneStatus | "">("");
 const [builderOpen, setBuilderOpen] = useState(false);
 const [builderTable, setBuilderTable] = useState("");
 const [builderKey, setBuilderKey] = useState(0);

 const openBuilder = (table = "") => {
  setBuilderTable(table);
  setBuilderKey(key => key + 1);
  setBuilderOpen(true);
 };

 useEffect(() => {
  if (openNew > 0) {
   setBuilderTable("");
   setBuilderKey(key => key + 1);
   setBuilderOpen(true);
  }
 }, [openNew]);

 useEffect(() => {
  if (!focusOrder) return;
  if (state?.orders.some(o => o.id === focusOrder)) {
   setTicketId(focusOrder);
   setFlip(false);
   setTableDrawerId("");
  }
  onFocusConsumed();
 }, [focusOrder, state?.orders, onFocusConsumed]);

 if (!state) return null;

 const index: MenuIndex = indexMenu(state.menu);
 const overview = computeOverview(state, now, index);
 const active = overview.active;
 const q = queueQuery.trim().toLowerCase();
 const orderMatches = (order: AdminOrder) => {
  if (!q) return true;
  const haystack = [order.id, order.guest, order.tableId ?? "", order.source, ...order.items.map(e => index.get(e.id)?.name ?? "")].join(" ").toLowerCase();
  return haystack.includes(q);
 };
 const laneOrders = (status: LaneStatus) => active
  .filter(o => o.status === status && orderMatches(o))
  .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

 const tableDrawer = tableDrawerId ? state.tables.find(t => t.id === tableDrawerId) : undefined;
 const tableOrder = tableDrawer?.orderId ? state.orders.find(o => o.id === tableDrawer.orderId) : undefined;
 const tableReservation = tableDrawer?.reservationCode ? state.reservations.find(r => r.code === tableDrawer.reservationCode) : undefined;
 const ticketOrder = ticketId ? state.orders.find(o => o.id === ticketId) : undefined;
 const ticketTable = ticketOrder?.tableId ? state.tables.find(t => t.id === ticketOrder.tableId) : undefined;
 const ticketIndex = ticketOrder ? FLOW.indexOf(ticketOrder.status) : -1;

 const doStep = (orderId: string, direction: -1 | 1) => {
  const order = state.orders.find(o => o.id === orderId);
  if (!order) return;
  const flowIdx = FLOW.indexOf(order.status);
  const next = FLOW[flowIdx + direction];
  if (!next || next === "SELESAI") return;
  void update(s => applyStepOrder(s, orderId, direction, new Date()));
  push(`${orderId} → ${ORDER_STATUS_LABEL[next]}`);
 };
 const doMoveToLane = (orderId: string, target: LaneStatus) => {
  setDragOver("");
  const order = state.orders.find(o => o.id === orderId);
  if (!order || order.status === "SELESAI" || order.status === target) return;
  const fromIdx = LANES.findIndex(l => l.status === order.status);
  const toIdx = LANES.findIndex(l => l.status === target);
  if (toIdx > fromIdx + 1) {
   push("Lewati satu tahap: proses dulu ke tahap berikutnya sebelum Siap Saji.", "warn");
   return;
  }
  void update(s => applySetOrderStatus(s, orderId, target, new Date()));
  push(`${orderId} → ${ORDER_STATUS_LABEL[target]}`);
 };
 const doServe = (orderId: string) => {
  const order = state.orders.find(o => o.id === orderId);
  if (!order || order.status !== "SIAP SAJI") return;
  void update(s => applyServeAndClose(s, orderId, new Date()));
  push(`${orderId} disajikan · ${order.tableId ? `meja ${order.tableId} masuk daftar bill` : "pembayaran diterima"}`);
 };
 const doClearTable = (table: FloorTable) => {
  const linked = table.orderId ? state.orders.find(o => o.id === table.orderId) : undefined;
  if (linked && linked.status !== "SELESAI") {
   push("Selesaikan pesanan dulu sebelum membersihkan meja.", "warn");
   return;
  }
  void update(s => applyClearTable(s, table.id, new Date()));
  push(`Meja ${table.id} lunas & kosong`);
  setTableDrawerId("");
  if (ticketId && ticketId === table.orderId) setTicketId("");
 };
 const doPrint = (order: AdminOrder) => {
  printThermalReceipt(order, index);
  push(`Struk ${order.id} dikirim ke printer 80mm`);
 };
 const openTicket = (id: string) => { setTicketId(id); setFlip(false); setTableDrawerId(""); };
 const closeTicket = () => setTicketId("");

 const zoneStats = ZONE_ORDER.map(zone => {
  const list = state.tables.filter(t => t.zone === zone);
  return { zone, total: list.length, occupied: list.filter(t => t.status === "TERISI" || t.status === "BILL").length };
 });

 return (
  <div className="rok-floor-page">
   <header className="rok-page-head">
    <div>
     <span className="rok-kicker">Meja &amp; Struk · {formatDateLong(overview.today)}</span>
     <h1 className="rok-page-title">Lantai <em>&amp;</em> Antrean</h1>
     <p className="rok-page-sub">Pantau 16 meja, pindahkan tiket antar-stasiun, dan selesaikan bill dari satu layar.</p>
    </div>
    <div className="rok-head-side">
     <div className="rok-head-stat">
      <span>Meja terisi</span>
      <b>{overview.tables.occupied}<small>/{overview.tables.total}</small></b>
     </div>
     <div className="rok-head-stat">
      <span>Bill menunggu</span>
      <b>{overview.tables.bill}<small> meja</small></b>
     </div>
     <button type="button" className="rok-btn rok-btn-gold" onClick={() => openBuilder("")}>
      <Plus size={16} strokeWidth={2.6} aria-hidden="true" /> Order Baru
     </button>
    </div>
   </header>

   <section className="rok-zone-filter" aria-label="Filter zona meja">
    <button type="button" className={cx("rok-zone-chip rok-zone-chip-all", zoneFilter === "all" && "is-active")} onClick={() => setZoneFilter("all")} aria-pressed={zoneFilter === "all"}>
     <span className="rok-zone-chip-copy"><b>Semua Zona</b><small>{overview.tables.occupied}/{overview.tables.total} terisi · 16 meja</small></span>
    </button>
    {zoneStats.map(({ zone, total, occupied }) => (
     <button
      key={zone} type="button"
      className={cx("rok-zone-chip", zoneFilter === zone && "is-active")}
      onClick={() => setZoneFilter(zone)} aria-pressed={zoneFilter === zone}
     >
      <img src={ZONE_IMG[zone]} alt="" aria-hidden="true" />
      <span className="rok-zone-chip-copy"><b>{ZONE_LABEL[zone]}</b><small>{occupied}/{total} terisi · {zoneMeta(zone).sub.split("·")[0].trim()}</small></span>
     </button>
    ))}
   </section>

   <section className="rok-floor-zones" aria-label="Denah meja per zona">
    {ZONE_ORDER.filter(zone => zoneFilter === "all" || zoneFilter === zone).map(zone => {
     const meta = zoneMeta(zone);
     const tables = state.tables.filter(t => t.zone === zone);
     const occupied = tables.filter(t => t.status === "TERISI" || t.status === "BILL").length;
     return (
      <article className="rok-card rok-zone" key={zone}>
       <div className="rok-zone-photo">
        <img src={ZONE_IMG[zone]} alt={meta.alt} />
        <div className="rok-zone-photo-copy">
         <span className="rok-kicker">Zona {ZONE_SHORT[zone]}</span>
         <h3>{meta.name}</h3>
         <p>{occupied} dari {tables.length} meja terisi</p>
        </div>
       </div>
       <div className="rok-zone-tables">
        {tables.map(table => {
         const order = table.orderId ? state.orders.find(o => o.id === table.orderId) : undefined;
         const summary = order ? orderSummary(order, index) : null;
         const reservation = table.reservationCode ? state.reservations.find(r => r.code === table.reservationCode) : undefined;
         const guest = order?.guest ?? reservation?.name ?? (table.status === "KOSONG" ? "Meja kosong" : "Tamu reservasi");
         const sub = table.status === "BILL" && summary
          ? `Bill · ${formatRp(summary.grandTotal)}`
          : table.status === "TERISI" && summary
           ? `${order?.id} · ${formatRp(summary.grandTotal)}`
           : table.status === "RESERVED"
            ? `${table.reservationCode ?? "Reservasi"} · menunggu`
            : "Siap ditempati";
         return (
          <button
           key={table.id} type="button" className={`rok-table-tile is-${table.status.toLowerCase()}`}
           onClick={() => setTableDrawerId(table.id)}
           aria-label={`Meja ${table.id}, ${TABLE_STATUS_LABEL[table.status]}, ${guest}`}
          >
           <span className="rok-table-ring" aria-hidden="true">
            <b>{table.id}</b>
            <small>{TABLE_STATUS_LABEL[table.status]}</small>
           </span>
           <span className="rok-table-guest">{guest}</span>
           <span className="rok-table-sub">{sub}</span>
          </button>
         );
        })}
       </div>
      </article>
     );
    })}
   </section>

   <section className="rok-queue" aria-label="Antrean pesanan aktif">
    <div className="rok-queue-head">
     <div>
      <span className="rok-kicker">Antrean Dapur · {active.length} tiket aktif</span>
      <h2 className="rok-section-title">Papan tiket live</h2>
     </div>
     <div className="rok-queue-tools">
      <span className="rok-queue-stations">Wok {overview.station.Wok} · Steamer {overview.station.Steamer} · Bar Kopi {overview.station["Bar Kopi"]}</span>
      <label className="rok-search rok-search-sm">
       <Search size={14} aria-hidden="true" />
       <input value={queueQuery} onChange={event => setQueueQuery(event.target.value)} placeholder="Cari tiket, tamu, meja…" aria-label="Cari tiket antrean" />
      </label>
     </div>
    </div>

    <div className="rok-lanes">
     {LANES.map(lane => {
      const list = laneOrders(lane.status);
      return (
       <section
        key={lane.status} className={cx("rok-lane", `rok-lane-${lane.status.toLowerCase().replace(" ", "-")}`, dragOver === lane.status && "is-dragover")}
        onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; if (dragOver !== lane.status) setDragOver(lane.status); }}
        onDragLeave={event => {
         if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver("");
        }}
        onDrop={event => {
         event.preventDefault();
         const id = event.dataTransfer.getData("text/plain");
         if (id) doMoveToLane(id, lane.status);
         setDragOver("");
        }}
        aria-label={`Antrean ${lane.title}`}
       >
        <header className="rok-lane-head">
         <span className="rok-lane-num">{lane.num}</span>
         <div><h3>{lane.title}</h3><p>{lane.sub}</p></div>
         <span className="rok-lane-count">{list.length}</span>
        </header>
        <div className="rok-lane-body">
         {list.length === 0 && (
          <div className="rok-lane-empty">
           <ReceiptText size={18} aria-hidden="true" />
           <span>{q ? "Tidak ada tiket yang cocok." : "Tarik tiket ke sini atau tunggu order baru."}</span>
          </div>
         )}
         {list.map(order => {
          const summary = orderSummary(order, index);
          const lines = orderLines(order, index);
          const station = orderStation(order, index);
          return (
           <article
            key={order.id} className="rok-ticket-card" draggable
            onDragStart={event => {
             event.dataTransfer.setData("text/plain", order.id);
             event.dataTransfer.effectAllowed = "move";
            }}
            onDragEnd={() => setDragOver("")}
           >
            <button type="button" className="rok-ticket-card-main" onClick={() => openTicket(order.id)}>
             <header className="rok-ticket-card-top">
              <span className="rok-ticket-id">{order.id}</span>
              <span className="rok-ticket-table-chip">
               {order.tableId ? <><MapPin size={12} aria-hidden="true" /> {order.tableId}</> : order.source}
              </span>
             </header>
             <div className="rok-ticket-guest">
              <b>{order.guest}</b>
              <span><Clock3 size={12} aria-hidden="true" /> {elapsedLabel(order.createdAt, now)}</span>
             </div>
             <ul className="rok-ticket-lines">
              {lines.slice(0, 3).map(line => (
               <li key={line.id}><b>{line.qty}×</b><span>{line.name}</span></li>
              ))}
              {lines.length > 3 && <li className="is-more">+{lines.length - 3} item lain</li>}
             </ul>
             <footer className="rok-ticket-card-foot">
              <span className={`rok-station-tag rok-station-${station.toLowerCase().replace(" ", "-")}`}>{station}</span>
              <b>{formatRp(summary.grandTotal)}</b>
             </footer>
            </button>
            <div className="rok-ticket-card-actions">
             <button
              type="button" className="rok-arrow-btn" disabled={lane.status === "BARU"}
              onClick={() => doStep(order.id, -1)} aria-label={`Kembalikan ${order.id} ke tahap sebelumnya`}
             ><ArrowLeft size={14} aria-hidden="true" /></button>
             <span className="rok-drag-hint" aria-hidden="true">⋮⋮</span>
             {lane.status === "SIAP SAJI" ? (
              <button type="button" className="rok-serve-btn" onClick={() => doServe(order.id)}>
               <CheckCheck size={14} aria-hidden="true" /> Sajikan &amp; Tutup Bill
              </button>
             ) : (
              <button type="button" className="rok-step-btn" onClick={() => doStep(order.id, 1)}>
               {lane.status === "BARU" ? "Mulai Masak" : "Tandai Siap"} <ArrowRight size={14} aria-hidden="true" />
              </button>
             )}
             <button type="button" className="rok-arrow-btn" onClick={() => doPrint(order)} aria-label={`Cetak struk ${order.id}`}>
              <Printer size={14} aria-hidden="true" />
             </button>
            </div>
           </article>
          );
         })}
        </div>
       </section>
      );
     })}
    </div>
   </section>

   {/* ---------------- Ticket drawer ---------------- */}
   <Modal
    open={!!ticketId} onClose={closeTicket} variant="drawer" className="rok-modal-ticket"
    eyebrow={ticketOrder ? `Tiket Pesanan · ${ticketOrder.tableId ? `Meja ${ticketOrder.tableId}` : ticketOrder.source}` : "Tiket Pesanan"}
    title={ticketOrder ? `${ticketOrder.id} · ${ticketOrder.guest}` : "Tiket"} labelledBy="rok-ticket-modal-title"
   >
    {ticketOrder ? (
     <div className="rok-ticket-detail">
      <div className="rok-steps" aria-label="Tahap pesanan">
       {FLOW.map((status, i) => (
        <div key={status} className={cx("rok-step", i <= ticketIndex && "is-done", i === ticketIndex && "is-current")}>
         <span>{i < ticketIndex ? <Check size={12} aria-hidden="true" /> : i + 1}</span>
         <b>{ORDER_STATUS_LABEL[status]}</b>
        </div>
       ))}
      </div>

      <div className="rok-ticket-detail-grid">
       <div className="rok-receipt-stage rok-receipt-stage-modal">
        <ThermalTicket
         order={ticketOrder} index={index} flipped={flip} onFlip={() => setFlip(f => !f)} now={now}
         tableLabel={ticketTable ? `MEJA ${ticketTable.id}` : undefined}
        />
       </div>
       <aside className="rok-ticket-facts">
        <dl>
         <div><dt>Nomor</dt><dd>{ticketOrder.id}</dd></div>
         <div><dt>Waktu masuk</dt><dd>{clockOfIso(ticketOrder.createdAt)} WIB · {elapsedLabel(ticketOrder.createdAt, now)}</dd></div>
         <div><dt>Sumber</dt><dd>{ticketOrder.source}</dd></div>
         <div><dt>Meja</dt><dd>{ticketTable ? `${ticketTable.id} · ${ZONE_LABEL[ticketTable.zone]}` : "—"}</dd></div>
         <div><dt>Stasiun</dt><dd>{orderStation(ticketOrder, index)}</dd></div>
         <div><dt>Pembayaran</dt><dd>{ticketOrder.payment}</dd></div>
        </dl>
        <div className="rok-ticket-note">
         <span>Catatan tamu</span>
         <p>{ticketOrder.note?.trim() ? ticketOrder.note : "Tanpa catatan khusus."}</p>
        </div>
        {ticketTable?.reservationCode && (
         <div className="rok-ticket-res">
          <span>Reservasi terhubung</span>
          <b>{ticketTable.reservationCode}</b>
         </div>
        )}
        <div className="rok-ticket-detail-actions">
         {ticketOrder.status !== "SELESAI" ? (
          <>
           <div className="rok-action-row">
            <button type="button" className="rok-btn rok-btn-outline" disabled={ticketOrder.status === "BARU"} onClick={() => doStep(ticketOrder.id, -1)}>
             <ArrowLeft size={14} aria-hidden="true" /> Sebelumnya
            </button>
            <button
             type="button" className="rok-btn rok-btn-gold rok-btn-grow"
             onClick={() => { if (ticketOrder.status === "SIAP SAJI") doServe(ticketOrder.id); else doStep(ticketOrder.id, 1); }}
            >
             {ticketOrder.status === "SIAP SAJI" ? <><CheckCheck size={15} aria-hidden="true" /> Sajikan &amp; Tutup Bill</> : <>Proses ke {ORDER_STATUS_LABEL[FLOW[ticketIndex + 1] ?? "DIMASAK"]} <ArrowRight size={14} aria-hidden="true" /></>}
            </button>
           </div>
           <button type="button" className="rok-btn rok-btn-outline rok-btn-block" onClick={() => doPrint(ticketOrder)}>
            <Printer size={15} aria-hidden="true" /> Cetak Struk 80mm
           </button>
          </>
         ) : ticketTable?.status === "BILL" ? (
          <>
           <p className="rok-form-hint">Pesanan sudah selesai. Meja {ticketTable.id} masih menunggu pembayaran.</p>
           <div className="rok-action-row">
            <button type="button" className="rok-btn rok-btn-gold rok-btn-grow" onClick={() => doClearTable(ticketTable)}>
             <CheckCheck size={15} aria-hidden="true" /> Tandai Lunas &amp; Kosongkan Meja
            </button>
           </div>
           <button type="button" className="rok-btn rok-btn-outline rok-btn-block" onClick={() => doPrint(ticketOrder)}>
            <Printer size={15} aria-hidden="true" /> Cetak Ulang Struk
           </button>
          </>
         ) : (
          <div className="rok-action-row">
           <span className="rok-chip rok-chip-gold"><Check size={12} aria-hidden="true" /> Sudah lunas</span>
           <button type="button" className="rok-btn rok-btn-outline rok-btn-grow" onClick={() => doPrint(ticketOrder)}>
            <Printer size={15} aria-hidden="true" /> Cetak Ulang Struk
           </button>
          </div>
         )}
        </div>
       </aside>
      </div>
     </div>
    ) : <p className="rok-empty-line">Pesanan tidak ditemukan.</p>}
   </Modal>

   {/* ---------------- Table drawer ---------------- */}
   <Modal
    open={!!tableDrawerId} onClose={() => setTableDrawerId("")} variant="drawer" className="rok-modal-table"
    eyebrow={tableDrawer ? `Denah Meja · ${ZONE_LABEL[tableDrawer.zone]}` : "Denah Meja"}
    title={tableDrawer ? `Meja ${tableDrawer.id}` : "Meja"} labelledBy="rok-table-modal-title"
   >
    {tableDrawer ? (
     <div className="rok-table-detail">
      <div className="rok-detail-photo">
       <img src={ZONE_IMG[tableDrawer.zone]} alt={zoneMeta(tableDrawer.zone).alt} />
       <span>{ZONE_LABEL[tableDrawer.zone]} · {zoneMeta(tableDrawer.zone).sub}</span>
      </div>
      <div className="rok-detail-status-row">
       <span className={`rok-status rok-status-${tableDrawer.status.toLowerCase()}`}>{TABLE_STATUS_LABEL[tableDrawer.status]}</span>
       <span className="rok-detail-meta">{tableDrawer.status === "KOSONG" ? "Meja siap ditempati" : tableDrawer.status === "BILL" ? "Menunggu pelunasan kasir" : tableDrawer.status === "RESERVED" ? "Ditahan untuk reservasi" : "Tamu sedang bersantap"}</span>
      </div>

      {tableOrder && (
       <div className="rok-detail-order">
        <div className="rok-detail-order-top">
         <div><small>Pesanan terhubung</small><b>{tableOrder.id} · {tableOrder.guest}</b></div>
         <span className={`rok-status rok-status-${tableOrder.status === "SELESAI" ? "bill" : tableOrder.status.toLowerCase().replace(" ", "-")}`}>
          {tableOrder.status === "SELESAI" ? "Bill" : ORDER_STATUS_LABEL[tableOrder.status]}
         </span>
        </div>
        <ul className="rok-detail-lines">
         {orderLines(tableOrder, index).map(line => (
          <li key={line.id}><span>{line.qty}× {line.name}</span><b>{formatRp(line.line)}</b></li>
         ))}
        </ul>
        {(() => { const s = orderSummary(tableOrder, index); return (
         <dl className="rok-detail-totals">
          <div><dt>Subtotal</dt><dd>{formatRp(s.subtotal)}</dd></div>
          <div><dt>PB1 10%</dt><dd>{formatRp(s.pb1)}</dd></div>
          <div><dt>Service 5%</dt><dd>{formatRp(s.service)}</dd></div>
          <div className="is-grand"><dt>Total</dt><dd>{formatRp(s.grandTotal)}</dd></div>
         </dl>
        ); })()}
       </div>
      )}

      {tableReservation && (
       <div className="rok-detail-res">
        <span className="rok-kicker">Reservasi terhubung</span>
        <b>{tableReservation.code} · {tableReservation.name}</b>
        <p><Users size={13} aria-hidden="true" /> {tableReservation.guests} tamu · {tableReservation.time} WIB · status {tableReservation.status}</p>
       </div>
      )}

      <div className="rok-detail-actions">
       {tableDrawer.status === "KOSONG" || tableDrawer.status === "RESERVED" ? (
        <button type="button" className="rok-btn rok-btn-gold rok-btn-grow" onClick={() => { setTableDrawerId(""); openBuilder(tableDrawer.id); }}>
         <Plus size={15} aria-hidden="true" /> Buat Order di Meja Ini
        </button>
       ) : null}
       {tableDrawer.status === "BILL" ? (
        <button type="button" className="rok-btn rok-btn-gold rok-btn-grow" onClick={() => doClearTable(tableDrawer)}>
         <CheckCheck size={15} aria-hidden="true" /> Tandai Lunas &amp; Kosongkan Meja
        </button>
       ) : null}
       {tableOrder && tableDrawer.status !== "BILL" && tableOrder.status !== "SELESAI" ? (
        <button type="button" className="rok-btn rok-btn-gold rok-btn-grow" onClick={() => openTicket(tableOrder.id)}>
         <ReceiptText size={15} aria-hidden="true" /> Buka Tiket Pesanan
        </button>
       ) : null}
       {tableOrder && tableDrawer.status === "BILL" ? (
        <button type="button" className="rok-btn rok-btn-outline" onClick={() => openTicket(tableOrder.id)}>
         <ReceiptText size={15} aria-hidden="true" /> Lihat Struk
        </button>
       ) : null}
       {tableDrawer.status !== "KOSONG" && tableDrawer.status !== "BILL" && tableOrder && tableOrder.status !== "SELESAI" && (
        <p className="rok-form-hint">Meja hanya bisa dikosongkan setelah pesanan disajikan dan dilunasi.</p>
       )}
       {tableDrawer.status === "RESERVED" && (
        <button type="button" className="rok-btn rok-btn-outline" onClick={() => { setTableDrawerId(""); setZoneFilter(tableDrawer.zone); }}>
         <MapPin size={14} aria-hidden="true" /> Lihat Zona {ZONE_SHORT[tableDrawer.zone]}
        </button>
       )}
      </div>
     </div>
    ) : <p className="rok-empty-line">Meja tidak ditemukan.</p>}
   </Modal>

   {/* ---------------- Walk-in builder ---------------- */}
   <Modal
    open={builderOpen} onClose={() => setBuilderOpen(false)} variant="drawer"
    className="rok-modal-builder" eyebrow="Kasir · Walk-in, Takeaway & Pre-Order WA"
    title="Order Baru" labelledBy="rok-builder-title"
   >
    <OrderBuilder
     key={builderKey} state={state} index={index} initialTable={builderTable}
     onCancel={() => setBuilderOpen(false)}
     onCreated={orderId => { setBuilderOpen(false); setTicketId(orderId); setFlip(false); }}
    />
   </Modal>
  </div>
 );
}
