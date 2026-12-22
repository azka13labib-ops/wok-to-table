"use client";
import { useState } from "react";
import { Crown } from "lucide-react";
import { formatRp } from "@/lib/format";
import { cx } from "./ui";

export interface LazyPlate {
 id: string;
 img: string;
 name: string;
 qty: number;
 revenue: number;
}

export interface LazyPreview {
 img: string;
 name: string;
 tag: string;
 price: number;
 station: string;
 theme: string;
}

interface Props {
 plates?: LazyPlate[];
 preview?: LazyPreview;
 className?: string;
}

export default function MiniLazySusan({ plates = [], preview, className }: Props) {
 const [picked, setPicked] = useState(0);

 if (preview) {
  return (
   <div className={cx("rok-ls", "rok-ls-preview", className)} style={{ ["--ls-theme" as string]: preview.theme }}>
    <div className="rok-ls-head">
     <span className="rok-kicker"><Crown size={12} aria-hidden="true" /> Hero Lazy Susan</span>
     <span className="rok-ls-station">{preview.station}</span>
    </div>
    <div className="rok-ls-preview-stage">
     <div className="rok-ls-preview-wheel" aria-hidden="true">
      <span className="rok-ls-preview-arc" />
      <span className="rok-ls-preview-dots" />
      <img src={preview.img} alt={preview.name} className="rok-ls-preview-plate" />
     </div>
    </div>
    <div className="rok-ls-preview-copy">
     <strong>{preview.name || "Nama hidangan"}</strong>
     <span>{preview.tag || "Tampil di Lazy Susan beranda"}</span>
     <b>{formatRp(preview.price)}</b>
    </div>
    <p className="rok-ls-preview-note">Pratinjau piring hero — tampil di Lazy Susan Web Tamu bila bintang hero aktif dan stok tersedia.</p>
   </div>
  );
 }

 const total = plates.length;
 if (!total) {
  return (
   <section className={cx("rok-card", "rok-ls-card", className)}>
    <div className="rok-card-head">
     <div><span className="rok-kicker">Lazy Susan · Piring Terlaris</span><h3 className="rok-card-title">Piring paling dicari</h3></div>
    </div>
    <p className="rok-empty-line">Belum ada piring terjual hari ini.</p>
   </section>
  );
 }

 const safe = Math.min(picked, total - 1);
 const active = plates[safe];
 const max = Math.max(1, ...plates.map(p => p.qty));
 const topRevenue = Math.max(1, ...plates.map(p => p.revenue));
 const radius = total <= 1 ? 0 : total === 2 ? 104 : 104;

 return (
  <section className={cx("rok-card", "rok-ls-card", className)} aria-label="Piring terlaris hari ini">
   <div className="rok-card-head">
    <div>
     <span className="rok-kicker">Lazy Susan · Piring Terlaris</span>
     <h3 className="rok-card-title">Piring paling dicari</h3>
    </div>
    <span className="rok-chip">{total} piring</span>
   </div>

   <div className="rok-ls-stage">
    <div className="rok-ls-wheel" style={{ ["--ls-r" as string]: `${radius}px` }}>
     <svg className="rok-ls-rings" viewBox="0 0 280 280" aria-hidden="true">
      <circle cx="140" cy="140" r="132" className="rok-ls-ring-outer" />
      <circle cx="140" cy="140" r="120" className="rok-ls-ring-dash" />
      <circle cx="140" cy="140" r="54" className="rok-ls-ring-hub" />
      <circle cx="140" cy="140" r="129" className="rok-ls-ring-lime" pathLength="100" strokeDasharray="22 78" />
     </svg>
     {plates.map((plate, index) => {
      const angle = -90 + (360 / total) * index;
      return (
       <button
        key={plate.id}
        type="button"
        className={cx("rok-ls-plate", index === safe && "is-active")}
        style={{ ["--a" as string]: `${angle}deg` }}
        onClick={() => setPicked(index)}
        aria-label={`Peringkat ${index + 1}: ${plate.name}, ${plate.qty} porsi`}
        aria-pressed={index === safe}
       >
        <img src={plate.img} alt={plate.name} draggable={false} />
        <span className="rok-ls-plate-rank">{index + 1}</span>
       </button>
      );
     })}
     <div className="rok-ls-hub">
      <span className="rok-ls-hub-kicker">No. {safe + 1}</span>
      <strong>{active.name}</strong>
      <b>{active.qty} porsi</b>
     </div>
    </div>

    <ol className="rok-ls-list">
     {plates.map((plate, index) => (
      <li key={plate.id}>
       <button
        type="button"
        className={cx("rok-ls-row", index === safe && "is-active")}
        onClick={() => setPicked(index)}
       >
        <span className="rok-ls-row-rank">{index + 1}</span>
        <img src={plate.img} alt="" aria-hidden="true" />
        <span className="rok-ls-row-main">
         <span className="rok-ls-row-name">{plate.name}</span>
         <span className="rok-ls-row-bar"><i style={{ width: `${Math.max(8, Math.round((plate.qty / max) * 100))}%` }} /></span>
        </span>
        <span className="rok-ls-row-num">
         <b>{plate.qty}</b>
         <small>{formatRp(plate.revenue)}</small>
        </span>
       </button>
      </li>
     ))}
    </ol>
   </div>
   <p className="rok-ls-foot">Total {plates.reduce((sum, p) => sum + p.qty, 0)} porsi dari {plates.length} piring · omzet piring teratas {formatRp(plates.reduce((sum, p) => sum + p.revenue, 0))} <span className="rok-sr">· skala {topRevenue}</span></p>
  </section>
 );
}
