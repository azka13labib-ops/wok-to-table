"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import {
 ArrowLeft, ArrowRight, BookOpenText, ChevronLeft, ChevronRight, Download, FileText,
 Landmark, Printer, ReceiptText, TrendingUp, UtensilsCrossed,
} from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { formatRp } from "@/lib/format";
import { exportCsv } from "@/lib/exportCsv";
import { printZReport } from "@/lib/adminPrint";
import {
 ZONE_SHORT, clockOfIso, computeOverview, dateKeyOfIso, formatDateLong, formatDateShort, indexMenu,
 ledgerSeries, orderLines, orderSummary, splitBy, topDishes, weekdayBuckets,
 type DayStat, type MenuIndex,
} from "@/lib/adminMetrics";
import type { AdminOrder, AdminState } from "@/types/admin";
import { cx, useToast } from "./ui";

const CHAPTERS = [
 { id: 0, label: "Ringkasan", kicker: "Bab 01", Icon: TrendingUp },
 { id: 1, label: "Pajak & PB1", kicker: "Bab 02", Icon: Landmark },
 { id: 2, label: "Top Menu", kicker: "Bab 03", Icon: UtensilsCrossed },
 { id: 3, label: "Arsip", kicker: "Bab 04", Icon: BookOpenText },
] as const;
const RANGES = [
 { days: 1, label: "Hari Ini" },
 { days: 7, label: "7 Hari" },
 { days: 30, label: "30 Hari" },
] as const;

function orderSourceLabel(source: string): string {
 return source === "Pre-Order WA" ? "Pre-Order WA" : source === "Takeaway" ? "Takeaway" : "Dine-In";
}

function ordersForSeries(state: AdminState, days: DayStat[]): AdminOrder[] {
 const byId = new Map(state.orders.map(o => [o.id, o] as const));
 const wanted = new Set(days.map(d => d.date));
 const dates = new Set(days.map(d => d.date));
 const seen = new Set<string>();
 const ledgerIds: string[] = [];
 for (const entry of state.ledger) {
  if (!wanted.has(entry.date)) continue;
  for (const id of entry.orderIds) {
   if (seen.has(id)) continue;
   seen.add(id);
   ledgerIds.push(id);
  }
 }
 const fromLedger = ledgerIds.map(id => byId.get(id)).filter((o): o is AdminOrder => !!o && o.status === "SELESAI");
 const fromOrders = state.orders.filter(o => o.status === "SELESAI" && dates.has(dateKeyOfIso(o.createdAt)) && !seen.has(o.id));
 return [...fromLedger, ...fromOrders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export default function SalesLedger({ now }: { now: number }) {
 const { state } = useAdmin();
 const { push } = useToast();
 const [range, setRange] = useState<number>(7);
 const [chapter, setChapter] = useState(0);
 const [direction, setDirection] = useState(1);
 if (!state) return null;

 const index: MenuIndex = indexMenu(state.menu);
 const todayKey = computeOverview(state, now, index).today;
 const allSeries = ledgerSeries(state, todayKey, index, 30);
 const series = allSeries.slice(-range);
 const activeSeries = series.filter(d => d.grand > 0);
 const totals = series.reduce(
  (sum, d) => ({
   count: sum.count + d.count, qty: sum.qty + d.qty, subtotal: sum.subtotal + d.subtotal,
   pb1: sum.pb1 + d.pb1, service: sum.service + d.service, grand: sum.grand + d.grand,
  }),
  { count: 0, qty: 0, subtotal: 0, pb1: 0, service: 0, grand: 0 },
 );
 const orders = ordersForSeries(state, series);
 const avgOrder = totals.count ? Math.round(totals.grand / totals.count) : 0;
 const bestDay = series.reduce<DayStat | null>((best, d) => (!best || d.grand > best.grand ? d : best), null);
 const maxDay = Math.max(1, ...series.map(d => d.grand));
 const weekdays = weekdayBuckets(series);
 const maxWeekday = Math.max(1, ...weekdays.map(w => w.average));
 const top = topDishes(orders, index, 8);
 const maxDishQty = Math.max(1, ...top.map(t => t.qty));
 const bySource = splitBy(orders, index, o => o.source, k => k);
 const byPayment = splitBy(orders, index, o => o.payment, k => k);
 const maxSource = Math.max(1, ...bySource.map(s => s.total));
 const exportableOrders = orders;

 const goChapter = (next: number) => {
  if (next < 0 || next > CHAPTERS.length - 1 || next === chapter) return;
  setDirection(next > chapter ? 1 : -1);
  setChapter(next);
 };
 const doExport = () => {
  const rows: (string | number)[][] = [
   ["Kode", "Tanggal", "Jam", "Tamu", "Sumber", "Meja", "Pembayaran", "Item", "Subtotal", "PB1 10%", "Service 5%", "Grand Total"],
   ...exportableOrders.map(order => {
    const s = orderSummary(order, index);
    return [
     order.id, dateKeyOfIso(order.createdAt), clockOfIso(order.createdAt), order.guest,
     order.source, order.tableId ?? "-", order.payment,
     orderLines(order, index).map(l => `${l.qty}x ${l.name}`).join("; "),
     s.subtotal, s.pb1, s.service, s.grandTotal,
    ];
   }),
  ];
  exportCsv(`royal-oriental-ledger-${range}hari-${todayKey}.csv`, rows);
  push(`CSV ${range} hari diunduh · ${exportableOrders.length} order · UTF-8 BOM`);
 };
 const doPrint = () => {
  printZReport();
  push("Z-Report dikirim ke dialog cetak");
 };

 const activeChapter = CHAPTERS[chapter];

 return (
  <div className="rok-ledger-page">
   <header className="rok-page-head">
    <div>
     <span className="rok-kicker">Laporan · Buku Besar {formatDateLong(todayKey)}</span>
     <h1 className="rok-page-title">Buku <em>Besar</em></h1>
     <p className="rok-page-sub">Tutup buku harian, mingguan, atau bulanan. Angka dihitung ulang dari setiap order SELESAI di buku kasir.</p>
    </div>
    <div className="rok-head-side">
     <div className="rok-seg rok-seg-period" role="group" aria-label="Periode laporan">
      {RANGES.map(item => (
       <button key={item.days} type="button" className={range === item.days ? "is-active" : ""} onClick={() => setRange(item.days)} aria-pressed={range === item.days}>
        {item.label}
       </button>
      ))}
     </div>
     <button type="button" className="rok-btn rok-btn-outline" onClick={doExport} data-testid="ledger-export">
      <Download size={15} aria-hidden="true" /> Export CSV
     </button>
     <button type="button" className="rok-btn rok-btn-gold" onClick={doPrint} data-testid="ledger-print">
      <Printer size={15} aria-hidden="true" /> Print Z-Report
     </button>
    </div>
   </header>

   <div className="rok-ledger-strip" aria-label="Ringkasan periode">
    <div><span>Periode</span><b>{range === 1 ? "Hari ini" : `${range} hari terakhir`}</b><small>{formatDateShort(series[0].date)} – {formatDateShort(series[series.length - 1].date)}</small></div>
    <div><span>Omzet selesai</span><b>{formatRp(totals.grand)}</b><small>termasuk PB1 &amp; service</small></div>
    <div><span>Order selesai</span><b>{totals.count}</b><small>{totals.qty} item terjual</small></div>
    <div><span>Rata-rata / order</span><b>{formatRp(avgOrder)}</b><small>grand total</small></div>
    <div><span>Hari terbaik</span><b>{bestDay && bestDay.grand > 0 ? formatDateShort(bestDay.date) : "—"}</b><small>{bestDay && bestDay.grand > 0 ? formatRp(bestDay.grand) : "belum ada omzet"}</small></div>
   </div>

   <section className="rok-flipbook" aria-label="Buku besar interaktif">
    <div className="rok-flipbook-bar">
     <div className="rok-flipbook-tabs" role="tablist" aria-label="Bab laporan">
      {CHAPTERS.map(({ id, label, kicker, Icon }) => (
       <button
        key={id} type="button" role="tab" aria-selected={chapter === id}
        className={cx("rok-book-tab", chapter === id && "is-active")}
        onClick={() => goChapter(id)}
       >
        <Icon size={15} aria-hidden="true" />
        <span><small>{kicker}</small><b>{label}</b></span>
       </button>
      ))}
     </div>
     <div className="rok-book-nav">
      <span className="rok-book-pos">{chapter + 1} / {CHAPTERS.length}</span>
      <button type="button" className="rok-arrow-btn" onClick={() => goChapter(chapter - 1)} disabled={chapter === 0} aria-label="Bab sebelumnya"><ChevronLeft size={16} aria-hidden="true" /></button>
      <button type="button" className="rok-arrow-btn" onClick={() => goChapter(chapter + 1)} disabled={chapter === CHAPTERS.length - 1} aria-label="Bab berikutnya"><ChevronRight size={16} aria-hidden="true" /></button>
     </div>
    </div>

    <div className="rok-book-scene">
     <motion.div
      key={`${chapter}-${range}`}
      className="rok-book-spread"
      initial={{ opacity: 0, rotateY: direction > 0 ? -14 : 14, x: direction > 0 ? 24 : -24 }}
      animate={{ opacity: 1, rotateY: 0, x: 0 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
     >
      <div className="rok-book-page rok-book-page-left">
       <header className="rok-book-page-head">
        <span className="rok-book-running">Royal Oriental · Buku Besar</span>
        <span className="rok-book-folio">{activeChapter.kicker}</span>
       </header>

       {chapter === 0 && (
        <div className="rok-book-chapter">
         <span className="rok-kicker">Ringkasan Periode</span>
         <h2 className="rok-book-title">Omzet <em>selesai</em></h2>
         <p className="rok-book-lead">Total grand total dari {totals.count} order berstatus SELESAI pada {range === 1 ? "hari ini" : `${range} hari terakhir`}.</p>
         <div className="rok-book-hero">
          <strong data-testid="ledger-grand">{formatRp(totals.grand)}</strong>
          <span>{activeSeries.length} hari aktif · rata-rata {formatRp(activeSeries.length ? Math.round(totals.grand / activeSeries.length) : 0)} / hari</span>
         </div>
         <dl className="rok-book-facts">
          <div><dt>Subtotal</dt><dd>{formatRp(totals.subtotal)}</dd></div>
          <div><dt>PB1 10%</dt><dd>{formatRp(totals.pb1)}</dd></div>
          <div><dt>Service 5%</dt><dd>{formatRp(totals.service)}</dd></div>
          <div className="is-grand"><dt>Grand total</dt><dd>{formatRp(totals.grand)}</dd></div>
         </dl>
        </div>
       )}

       {chapter === 1 && (
        <div className="rok-book-chapter">
         <span className="rok-kicker">Pajak &amp; PB1</span>
         <h2 className="rok-book-title">Rincian <em>pungutan</em></h2>
         <p className="rok-book-lead">PB1 10% dan service 5% dihitung dari subtotal setiap order, lalu dijumlahkan untuk periode ini.</p>
         <div className="rok-tax-stack">
          <div className="rok-tax-row"><span>Subtotal penjualan</span><b>{formatRp(totals.subtotal)}</b></div>
          <div className="rok-tax-row"><span>PB1 10% <small>Pajak Barang dan Jasa</small></span><b>{formatRp(totals.pb1)}</b></div>
          <div className="rok-tax-row"><span>Service 5% <small>Pelayanan dapur &amp; ruang</small></span><b>{formatRp(totals.service)}</b></div>
          <div className="rok-tax-row is-grand"><span>Total disetor &amp; diterima</span><b>{formatRp(totals.grand)}</b></div>
         </div>
         <div className="rok-tax-check">
          <span><i aria-hidden="true">✓</i> {formatRp(totals.subtotal)} + {formatRp(totals.pb1)} + {formatRp(totals.service)} = <b>{formatRp(totals.grand)}</b></span>
         </div>
        </div>
       )}

       {chapter === 2 && (
        <div className="rok-book-chapter">
         <span className="rok-kicker">Top Menu</span>
         <h2 className="rok-book-title">Piring <em>terlaris</em></h2>
         <p className="rok-book-lead">Peringkat hidangan berdasarkan porsi terjual dari order selesai pada periode ini.</p>
         {top.length === 0 ? (
          <p className="rok-empty-line">Belum ada penjualan pada periode ini.</p>
         ) : (
          <ol className="rok-top-list">
           {top.slice(0, 5).map((dish, i) => (
            <li key={dish.id}>
             <span className="rok-top-rank">{i + 1}</span>
             <img src={dish.img} alt={dish.name} />
             <div className="rok-top-main">
              <b>{dish.name}</b>
              <small>{dish.cat} · {formatRp(dish.revenue)}</small>
              <span className="rok-top-bar"><i style={{ width: `${Math.max(8, Math.round((dish.qty / maxDishQty) * 100))}%` }} /></span>
             </div>
             <strong>{dish.qty}<small> porsi</small></strong>
            </li>
           ))}
          </ol>
         )}
        </div>
       )}

       {chapter === 3 && (
        <div className="rok-book-chapter">
         <span className="rok-kicker">Arsip Buku Besar</span>
         <h2 className="rok-book-title">Catatan <em>harian</em></h2>
         <p className="rok-book-lead">Jejak {exportableOrders.length} order selesai pada periode ini, terbaru di atas. Ekspor CSV memuat seluruh baris.</p>
         {exportableOrders.length === 0 ? (
          <p className="rok-empty-line">Belum ada order selesai pada periode ini.</p>
         ) : (
          <div className="rok-archive-wrap">
           <table className="rok-archive">
            <thead>
             <tr><th>Kode</th><th>Tanggal</th><th>Tamu</th><th>Bayar</th><th>Grand</th></tr>
            </thead>
            <tbody>
             {exportableOrders.slice(0, 40).map(order => {
              const s = orderSummary(order, index);
              return (
               <tr key={order.id}>
                <td><b>{order.id}</b><small>{order.source}{order.tableId ? ` · ${order.tableId}` : ""}</small></td>
                <td>{formatDateShort(dateKeyOfIso(order.createdAt))}<small>{clockOfIso(order.createdAt)}</small></td>
                <td>{order.guest}</td>
                <td>{order.payment}</td>
                <td className="is-num">{formatRp(s.grandTotal)}</td>
               </tr>
              );
             })}
            </tbody>
           </table>
           {exportableOrders.length > 40 && <p className="rok-archive-more">Menampilkan 40 order terbaru dari {exportableOrders.length} order — ekspor CSV untuk daftar lengkap.</p>}
          </div>
         )}
        </div>
       )}

       <footer className="rok-book-page-foot">
        <span>Halaman {chapter * 2 + 1}</span>
        <span>Dicetak dari data lokal kasir</span>
       </footer>
      </div>

      <div className="rok-book-page rok-book-page-right">
       <header className="rok-book-page-head">
        <span className="rok-book-running">{activeChapter.kicker} · {activeChapter.label}</span>
        <span className="rok-book-folio">RO · 1968</span>
       </header>

       {chapter === 0 && (
        <div className="rok-book-chapter">
         <span className="rok-kicker">Grafik {range === 1 ? "per jam" : "harian"}</span>
         <h3 className="rok-book-subtitle">Irama omzet</h3>
         {range === 1 ? (
          <HourChart orders={orders} index={index} />
         ) : (
          <>
           <div className="rok-day-bars" role="img" aria-label={`Grafik omzet ${range} hari, puncak ${formatRp(maxDay)}`}>
            {series.map(day => (
             <div key={day.date} className={cx("rok-day-bar", day.grand === maxDay && day.grand > 0 && "is-peak", day.date === todayKey && "is-today")} title={`${formatDateShort(day.date)} · ${formatRp(day.grand)}`}>
              <i style={{ height: `${Math.max(3, Math.round((day.grand / maxDay) * 100))}%` }} />
              {range <= 7 && <small>{day.date.slice(8)}</small>}
             </div>
            ))}
           </div>
           <div className="rok-day-axis"><span>{formatDateShort(series[0].date)}</span><span>{formatDateShort(series[series.length - 1].date)}</span></div>
          </>
         )}
         <div className="rok-weekday">
          <span className="rok-kicker">Rata-rata per hari dalam sepekan</span>
          <div className="rok-weekday-grid">
           {weekdays.map(w => (
            <div key={w.day}>
             <div className="rok-weekday-bar"><i style={{ height: `${Math.max(3, Math.round((w.average / maxWeekday) * 100))}%` }} /></div>
             <b>{w.label}</b>
             <small>{w.days ? `${Math.round(w.average / 1000)}rb` : "—"}</small>
            </div>
           ))}
          </div>
         </div>
        </div>
       )}

       {chapter === 1 && (
        <div className="rok-book-chapter">
         <span className="rok-kicker">Komposisi Pembayaran &amp; Layanan</span>
         <h3 className="rok-book-subtitle">Dari mana omzet datang</h3>
         <div className="rok-split-block">
          <h4><ReceiptText size={14} aria-hidden="true" /> Metode pembayaran</h4>
          {byPayment.length === 0 && <p className="rok-empty-line">Belum ada transaksi.</p>}
          {byPayment.map(item => (
           <div className="rok-split-row" key={item.key}>
            <span><b>{item.label}</b><small>{item.count} order</small></span>
            <div><i style={{ width: `${Math.max(6, Math.round((item.total / Math.max(1, ...byPayment.map(p => p.total))) * 100))}%` }} /></div>
            <strong>{formatRp(item.total)}</strong>
           </div>
          ))}
         </div>
         <div className="rok-split-block">
          <h4><UtensilsCrossed size={14} aria-hidden="true" /> Sumber layanan</h4>
          {bySource.map(item => (
           <div className="rok-split-row" key={item.key}>
            <span><b>{orderSourceLabel(item.key)}</b><small>{item.count} order</small></span>
            <div><i style={{ width: `${Math.max(6, Math.round((item.total / maxSource) * 100))}%` }} /></div>
            <strong>{formatRp(item.total)}</strong>
           </div>
          ))}
         </div>
         <p className="rok-book-note">Semua angka dihitung dari grand total order berstatus SELESAI. Tidak ada angka yang ditulis manual.</p>
        </div>
       )}

       {chapter === 2 && (
        <div className="rok-book-chapter">
         <span className="rok-kicker">Kontribusi Menu</span>
         <h3 className="rok-book-subtitle">Peringkat 6–8 &amp; catatan</h3>
         {top.length > 5 ? (
          <ol className="rok-top-list rok-top-list-rest">
           {top.slice(5).map((dish, i) => (
            <li key={dish.id}>
             <span className="rok-top-rank">{i + 6}</span>
             <img src={dish.img} alt={dish.name} />
             <div className="rok-top-main">
              <b>{dish.name}</b>
              <small>{dish.cat} · {formatRp(dish.revenue)}</small>
             </div>
             <strong>{dish.qty}<small> porsi</small></strong>
            </li>
           ))}
          </ol>
         ) : (
          <p className="rok-empty-line">Peringkat berikutnya akan muncul saat lebih banyak menu terjual.</p>
         )}
         <div className="rok-book-note-card">
          <b>{top[0]?.name ?? "Belum ada menu terlaris"}</b>
          <p>{top[0] ? `Memimpin periode ini dengan ${top[0].qty} porsi dan kontribusi ${formatRp(top[0].revenue)}. Total ${top.reduce((sum, d) => sum + d.qty, 0)} porsi dari ${top.length} menu teratas.` : "Belum ada order selesai untuk dihitung pada periode ini."}</p>
         </div>
        </div>
       )}

       {chapter === 3 && (
        <div className="rok-book-chapter">
         <span className="rok-kicker">Rekap Harian</span>
         <h3 className="rok-book-subtitle">Buku kas per hari</h3>
         <div className="rok-archive-wrap">
          <table className="rok-archive rok-archive-days">
           <thead>
            <tr><th>Tanggal</th><th>Order</th><th>Subtotal</th><th>PB1 + Service</th><th>Grand</th></tr>
           </thead>
           <tbody>
            {[...series].reverse().slice(0, 30).map(day => (
             <tr key={day.date} className={day.date === todayKey ? "is-today" : undefined}>
              <td><b>{formatDateShort(day.date)}</b><small>{day.date === todayKey ? "Hari ini" : ""}</small></td>
              <td>{day.count}</td>
              <td className="is-num">{formatRp(day.subtotal)}</td>
              <td className="is-num">{formatRp(day.pb1 + day.service)}</td>
              <td className="is-num"><b>{formatRp(day.grand)}</b></td>
             </tr>
            ))}
           </tbody>
           <tfoot>
            <tr><td>Total {range} hari</td><td>{totals.count}</td><td className="is-num">{formatRp(totals.subtotal)}</td><td className="is-num">{formatRp(totals.pb1 + totals.service)}</td><td className="is-num">{formatRp(totals.grand)}</td></tr>
           </tfoot>
          </table>
         </div>
         <div className="rok-archive-actions">
          <button type="button" className="rok-btn rok-btn-outline rok-btn-sm" onClick={doExport}><Download size={14} aria-hidden="true" /> Unduh CSV {range === 1 ? "hari ini" : `${range} hari`}</button>
          <button type="button" className="rok-btn rok-btn-outline rok-btn-sm" onClick={doPrint}><Printer size={14} aria-hidden="true" /> Cetak Z-Report</button>
         </div>
        </div>
       )}

       <footer className="rok-book-page-foot">
        <span>Halaman {chapter * 2 + 2}</span>
        <span>Royal Oriental Kopitiam · No Pork · No Lard</span>
       </footer>
      </div>
     </motion.div>
    </div>

    <div className="rok-book-bottom">
     <button type="button" className="rok-btn rok-btn-outline" onClick={() => goChapter(chapter - 1)} disabled={chapter === 0}>
      <ArrowLeft size={15} aria-hidden="true" /> Bab Sebelumnya
     </button>
     <div className="rok-book-dots" aria-hidden="true">
      {CHAPTERS.map(c => <i key={c.id} className={chapter === c.id ? "is-active" : ""} />)}
     </div>
     <button type="button" className="rok-btn rok-btn-gold" onClick={() => goChapter(chapter + 1)} disabled={chapter === CHAPTERS.length - 1}>
      Bab Berikutnya <ArrowRight size={15} aria-hidden="true" />
     </button>
    </div>
   </section>

   <section className="rok-card rok-ledger-footnote">
    <FileText size={18} aria-hidden="true" />
    <div>
     <b>Cara angka dihitung</b>
     <p>Omzet adalah jumlah grand total order berstatus SELESAI di buku kasir — subtotal + PB1 10% + service 5%. Order aktif (Baru, Dimasak, Siap Saji) belum masuk laporan sampai ditutup dari Meja &amp; Struk. Ekspor CSV memakai pemisah koma dengan BOM UTF-8 agar rapi di Excel.</p>
    </div>
   </section>
  </div>
 );
}

function HourChart({ orders, index }: { orders: AdminOrder[]; index: MenuIndex }) {
 const buckets = Array.from({ length: 13 }, (_, i) => ({ hour: 10 + i, revenue: 0, count: 0 }));
 for (const order of orders) {
  const hour = new Date(order.createdAt).getHours();
  const slot = buckets.find(b => b.hour === hour);
  if (!slot) continue;
  slot.revenue += orderSummary(order, index).grandTotal;
  slot.count += 1;
 }
 const max = Math.max(1, ...buckets.map(b => b.revenue));
 const peak = buckets.reduce((best, b) => (b.revenue > best.revenue ? b : best), buckets[0]);
 return (
  <>
   <div className="rok-day-bars rok-hour-bars" role="img" aria-label={`Omzet per jam, puncak ${String(peak.hour).padStart(2, "0")}:00 sebesar ${formatRp(peak.revenue)}`}>
    {buckets.map(b => (
     <div key={b.hour} className={cx("rok-day-bar", b.revenue === max && b.revenue > 0 && "is-peak")} title={`${String(b.hour).padStart(2, "0")}:00 · ${formatRp(b.revenue)}`}>
      <i style={{ height: `${Math.max(3, Math.round((b.revenue / max) * 100))}%` }} />
      <small>{b.hour % 2 === 0 ? String(b.hour).padStart(2, "0") : ""}</small>
     </div>
    ))}
   </div>
   <div className="rok-day-axis"><span>10:00</span><span>Puncak {String(peak.hour).padStart(2, "0")}:00 · {peak.count} order</span><span>22:00</span></div>
  </>
 );
}

/* ------------------------------------------------------------------ */
/* Hidden Z-Report — only visible in @media print while .rok-printing  */
/* ------------------------------------------------------------------ */
export function ZReportPrint({ state, now }: { state: AdminState; now: number }) {
 const index = indexMenu(state.menu);
 const overview = computeOverview(state, now, index);
 const today = overview.today;
 const orders = overview.completed;
 const byPayment = splitBy(orders, index, o => o.payment, k => k);
 const bySource = splitBy(orders, index, o => o.source, k => orderSourceLabel(k));
 const top = topDishes(orders, index, 6);
 const printedAt = new Date(now);
 return (
  <section className="rok-zprint" aria-hidden="true">
   <header className="rok-zprint-head">
    <div className="rok-zprint-seal">RO</div>
    <div>
     <h2>ROYAL ORIENTAL KOPITIAM</h2>
     <p>Laporan Z Harian · Dapur &amp; Kasir · Est. 1968</p>
    </div>
    <div className="rok-zprint-meta">
     <b>Z-REPORT</b>
     <span>{formatDateLong(today)}</span>
     <span>Dicetak {String(printedAt.getHours()).padStart(2, "0")}:{String(printedAt.getMinutes()).padStart(2, "0")} WIB</span>
    </div>
   </header>

   <div className="rok-zprint-grid">
    <section>
     <h3>Ringkasan Penjualan</h3>
     <table>
      <tbody>
       <tr><td>Order selesai</td><td>{overview.completedCount}</td></tr>
       <tr><td>Item terjual</td><td>{overview.itemsSold}</td></tr>
       <tr><td>Subtotal</td><td>{formatRp(overview.subtotal)}</td></tr>
       <tr><td>PB1 10%</td><td>{formatRp(overview.pb1)}</td></tr>
       <tr><td>Service 5%</td><td>{formatRp(overview.service)}</td></tr>
       <tr className="is-grand"><td>Grand Total</td><td>{formatRp(overview.revenue)}</td></tr>
       <tr><td>Target harian</td><td>{formatRp(overview.target)} ({overview.targetPct}%)</td></tr>
      </tbody>
     </table>
    </section>
    <section>
     <h3>Pembayaran</h3>
     <table>
      <tbody>
       {byPayment.map(item => <tr key={item.key}><td>{item.label} · {item.count} order</td><td>{formatRp(item.total)}</td></tr>)}
       {byPayment.length === 0 && <tr><td>Belum ada transaksi</td><td>{formatRp(0)}</td></tr>}
      </tbody>
     </table>
     <h3 className="rok-zprint-gap">Sumber Layanan</h3>
     <table>
      <tbody>
       {bySource.map(item => <tr key={item.key}><td>{item.label} · {item.count} order</td><td>{formatRp(item.total)}</td></tr>)}
       {bySource.length === 0 && <tr><td>Belum ada transaksi</td><td>{formatRp(0)}</td></tr>}
      </tbody>
     </table>
    </section>
   </div>

   <section className="rok-zprint-section">
    <h3>Kondisi Operasional Saat Cetak</h3>
    <div className="rok-zprint-chips">
     <span>Pesanan aktif: <b>{overview.active.length}</b> (Baru {overview.activeByStatus.BARU} · Dimasak {overview.activeByStatus.DIMASAK} · Siap Saji {overview.activeByStatus["SIAP SAJI"]})</span>
     <span>Meja terisi: <b>{overview.tables.occupied}/{overview.tables.total}</b> · Bill {overview.tables.bill}</span>
     <span>Reservasi hari ini: <b>{overview.reservations.total}</b> · {overview.reservations.guests} tamu · {overview.reservations.vip} VIP</span>
    </div>
   </section>

   <section className="rok-zprint-section">
    <h3>Menu Terlaris Hari Ini</h3>
    <table className="rok-zprint-table">
     <thead><tr><th>#</th><th>Menu</th><th>Kategori</th><th>Porsi</th><th>Omzet</th></tr></thead>
     <tbody>
      {top.map((dish, i) => (
       <tr key={dish.id}><td>{i + 1}</td><td>{dish.name}</td><td>{dish.cat}</td><td>{dish.qty}</td><td>{formatRp(dish.revenue)}</td></tr>
      ))}
      {top.length === 0 && <tr><td colSpan={5}>Belum ada penjualan hari ini.</td></tr>}
     </tbody>
    </table>
   </section>

   <footer className="rok-zprint-foot">
    <div><span>Kasir 01</span><b>________________</b></div>
    <div><span>Supervisor</span><b>________________</b></div>
    <p>Dokumen ini dihasilkan otomatis dari data lokal Dapur &amp; Kasir Royal Oriental. Zona {ZONE_SHORT.indoor} · {ZONE_SHORT.outdoor} · {ZONE_SHORT.vip} ikut tercatat di papan meja.</p>
   </footer>
  </section>
 );
}
