"use client";
import { Clock3, Printer, RotateCw, UtensilsCrossed } from "lucide-react";
import { formatRp } from "@/lib/format";
import {
 clockOfIso, elapsedLabel, orderStation, orderSummary, type MenuIndex,
} from "@/lib/adminMetrics";
import type { AdminOrder } from "@/types/admin";
import { cx } from "./ui";

const TEETH = 30;
const TOOTH = 5;
let cachedClip = "";
function zigzagClip(): string {
 if (cachedClip) return cachedClip;
 const pts: string[] = [];
 for (let i = 0; i <= TEETH; i++) pts.push(`${((i / TEETH) * 100).toFixed(2)}% ${i % 2 === 0 ? TOOTH : 0}px`);
 for (let i = TEETH; i >= 0; i--) pts.push(`${((i / TEETH) * 100).toFixed(2)}% calc(100% - ${i % 2 === 0 ? TOOTH : 0}px)`);
 cachedClip = `polygon(${pts.join(", ")})`;
 return cachedClip;
}

interface Props {
 order: AdminOrder;
 index: MenuIndex;
 flipped: boolean;
 onFlip?: () => void;
 now?: number;
 className?: string;
 tableLabel?: string;
}

export default function ThermalTicket({ order, index, flipped, onFlip, now, className, tableLabel }: Props) {
 const summary = orderSummary(order, index);
 const station = orderStation(order, index);
 const clock = clockOfIso(order.createdAt);
 const stamp = now ?? Date.now();
 const where = tableLabel || (order.tableId ? `MEJA ${order.tableId}` : order.source === "Takeaway" ? "TAKEAWAY" : order.source.toUpperCase());

 return (
  <div className={cx("rok-thermal-wrap", className)}>
   <div className="rok-flip-scene">
    <div className={cx("rok-flip-card", flipped && "is-flipped")}>
     <div className="rok-flip-face rok-flip-front">
      <div className="rok-thermal-paper" style={{ clipPath: zigzagClip() }}>
       <div className="rok-thermal-roll">
        <span aria-hidden="true">✦</span><span aria-hidden="true">✦</span><span aria-hidden="true">✦</span>
       </div>
       <header className="rok-thermal-brand">
        <span className="rok-thermal-seal">RO</span>
        <strong>ROYAL ORIENTAL</strong>
        <small>KOPITIAM · EST. 1968</small>
       </header>
       <div className="rok-thermal-rule" aria-hidden="true" />
       <div className="rok-thermal-table">
        <span>{where}</span>
        <b>{order.guest}</b>
       </div>
       <dl className="rok-thermal-meta">
        <div><dt>No.</dt><dd>{order.id}</dd></div>
        <div><dt>Waktu</dt><dd>{clock} WIB</dd></div>
        <div><dt>Layanan</dt><dd>{order.source}</dd></div>
        <div><dt>Stasiun</dt><dd>{station}</dd></div>
       </dl>
       <div className="rok-thermal-rule" aria-hidden="true" />
       <ul className="rok-thermal-items">
        {summary.lines.map(line => (
         <li key={line.id}>
          <span className="rok-thermal-qty">{line.qty}×</span>
          <span className="rok-thermal-name">{line.name}</span>
          <span className="rok-thermal-amt">{formatRp(line.line)}</span>
         </li>
        ))}
       </ul>
       <div className="rok-thermal-rule" aria-hidden="true" />
       <dl className="rok-thermal-totals">
        <div><dt>Subtotal</dt><dd>{formatRp(summary.subtotal)}</dd></div>
        <div><dt>PB1 10%</dt><dd>{formatRp(summary.pb1)}</dd></div>
        <div><dt>Service 5%</dt><dd>{formatRp(summary.service)}</dd></div>
        <div className="is-grand"><dt>Total</dt><dd>{formatRp(summary.grandTotal)}</dd></div>
       </dl>
       <div className="rok-thermal-rule" aria-hidden="true" />
       <div className="rok-thermal-pay">
        <span>Bayar · {order.payment}</span>
        <b>{summary.qty} item</b>
       </div>
       <footer className="rok-thermal-foot">
        <strong>TERIMA KASIH · SELAMAT MENIKMATI</strong>
        <span>No Pork · No Lard · Kasir 01</span>
       </footer>
      </div>
     </div>

     <div className="rok-flip-face rok-flip-back">
      <div className="rok-thermal-paper rok-kitchen-paper" style={{ clipPath: zigzagClip() }}>
       <div className="rok-thermal-roll" aria-hidden="true"><span>✦</span><span>✦</span><span>✦</span></div>
       <header className="rok-kitchen-head">
        <div>
         <span>Tiket Dapur</span>
         <strong>{where}</strong>
        </div>
        <span className="rok-kitchen-station">{station}</span>
       </header>
       <div className="rok-kitchen-meta">
        <b>{order.id}</b>
        <span><Clock3 size={12} aria-hidden="true" /> {clock} · {elapsedLabel(order.createdAt, stamp)}</span>
       </div>
       <div className="rok-thermal-rule" aria-hidden="true" />
       <p className="rok-kitchen-guest">{order.guest} <span>· {order.source}</span></p>
       <ul className="rok-kitchen-items">
        {summary.lines.map(line => (
         <li key={line.id}>
          <i aria-hidden="true" />
          <b>{line.qty}×</b>
          <span>{line.name}<small>{line.station} · {formatRp(line.line)}</small></span>
         </li>
        ))}
       </ul>
       <div className="rok-kitchen-note">
        <span>Catatan tamu</span>
        <p>{order.note?.trim() ? order.note : "Tanpa catatan khusus — masak standar resep rumah."}</p>
       </div>
       <div className="rok-kitchen-check">
        <span><i aria-hidden="true" /> Wok 400°C</span>
        <span><i aria-hidden="true" /> Steam 98°C</span>
        <span><i aria-hidden="true" /> plating</span>
       </div>
       <footer className="rok-kitchen-foot">
        <UtensilsCrossed size={13} aria-hidden="true" /> Cetak dapur · {clock} WIB · No Pork · No Lard
       </footer>
      </div>
     </div>
    </div>
   </div>

   {onFlip && (
    <div className="rok-thermal-controls">
     <button type="button" className="rok-btn rok-btn-outline" onClick={onFlip} aria-pressed={flipped}>
      <RotateCw size={14} aria-hidden="true" /> {flipped ? "Lihat Struk" : "Balik ke Dapur"}
     </button>
     <span className="rok-thermal-hint"><Printer size={13} aria-hidden="true" /> {flipped ? "Sisi dapur" : "Sisi tamu"}</span>
    </div>
   )}
  </div>
 );
}
