"use client";
import { useId, useState } from "react";
import { Flame, MoveHorizontal } from "lucide-react";

interface Props {
 wok: number;
 steamer: number;
 kopi: number;
}

export default function StationSplit({ wok, steamer, kopi }: Props) {
 const [split, setSplit] = useState(56);
 const id = useId();

 return (
  <section className="rok-card rok-station" aria-labelledby={`${id}-title`}>
   <div className="rok-card-head">
    <div>
     <span className="rok-kicker">Stasiun Dapur · Live</span>
     <h3 className="rok-card-title" id={`${id}-title`}>Fire &amp; Steam</h3>
    </div>
    <span className="rok-chip"><Flame size={12} aria-hidden="true" /> Dua tungku, satu dapur</span>
   </div>

   <div className="rok-split" style={{ ["--split" as string]: `${split}%` }}>
    <img className="rok-split-img rok-split-wok" src="/images/station-wok-400.jpg" alt="Tungku wok membara 400 derajat dengan wajan besi" draggable={false} />
    <img className="rok-split-img rok-split-steam" src="/images/station-steamer-98.jpg" alt="Tumpukan kukusan bambu mengepul di stasiun steamer 98 derajat" draggable={false} />
    <span className="rok-split-tint" aria-hidden="true" />
    <div className="rok-split-label rok-split-label-left">
     <span className="rok-split-temp">400°C</span>
     <span className="rok-split-name">Wok Hei</span>
     <b>{wok} order</b>
    </div>
    <div className="rok-split-label rok-split-label-right">
     <span className="rok-split-temp">98°C</span>
     <span className="rok-split-name">Steamer</span>
     <b>{steamer} order</b>
    </div>
    <div className="rok-split-divider" aria-hidden="true">
     <span className="rok-split-handle"><MoveHorizontal size={15} /></span>
    </div>
    <input
     className="rok-split-range"
     type="range"
     min={8}
     max={92}
     value={split}
     onChange={event => setSplit(Number(event.target.value))}
     aria-label="Geser pembanding foto stasiun wok dan steamer"
    />
   </div>

   <div className="rok-station-foot">
    <div><i className="rok-dot rok-dot-crimson" aria-hidden="true" /><span>Wok</span><b>{wok} aktif</b></div>
    <div><i className="rok-dot rok-dot-gold" aria-hidden="true" /><span>Steamer</span><b>{steamer} aktif</b></div>
    <div><i className="rok-dot rok-dot-cream" aria-hidden="true" /><span>Bar Kopi</span><b>{kopi} aktif</b></div>
   </div>
  </section>
 );
}
