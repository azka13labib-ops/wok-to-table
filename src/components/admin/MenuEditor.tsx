"use client";
import { useEffect, useState } from "react";
import {
 BookOpen, Check, ExternalLink, Pencil, Search, Star, X,
} from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { formatRp } from "@/lib/format";
import {
 HERO_LIMIT, applySaveMenuItem, applySetMenuPrice, applyToggleHero, applyToggleSoldOut, heroCount,
 isValidMenuPrice, PRICE_STEP,
} from "@/lib/adminOps";
import type { AdminMenuItem, StationType } from "@/types/admin";
import type { Taste } from "@/types/kopitiam";
import MiniLazySusan from "./MiniLazySusan";
import { Modal, Switch, cx, useToast } from "./ui";

const CATS = ["ALL", "DIMSUM", "RICE BOWLS", "ROASTED", "NOODLES", "BEVERAGES"] as const;
const CATEGORY_LABEL: Record<string, string> = {
 ALL: "Semua", DIMSUM: "Dimsum", "RICE BOWLS": "Nasi", ROASTED: "Panggang", NOODLES: "Mie", BEVERAGES: "Minuman",
};
const STATIONS: StationType[] = ["Wok", "Steamer", "Bar Kopi"];
const THEME_SWATCHES = ["#560D11", "#780F14", "#5A3921", "#623015", "#5C1D0E", "#4A1418"];
const TASTE_KEYS: Array<{ key: keyof Taste; label: string; hint: string }> = [
 { key: "savory", label: "Gurih", hint: "Kaldu, garam, umami" },
 { key: "sweet", label: "Manis", hint: "Gula, karamel, madu" },
 { key: "spicy", label: "Pedas", hint: "Cabai & rempah" },
];

function stationForCat(cat: string): StationType {
 if (cat === "BEVERAGES") return "Bar Kopi";
 if (cat === "DIMSUM") return "Steamer";
 return "Wok";
}

function PriceCell({ item, onCommit, onInvalid }: {
 item: AdminMenuItem; onCommit: (price: number) => void; onInvalid: () => void;
}) {
 const [text, setText] = useState(String(item.price));
 useEffect(() => { setText(String(item.price)); }, [item.price]);
 const commit = () => {
  const digits = text.replace(/[^\d]/g, "");
  const price = digits ? Number(digits) : NaN;
  if (price === item.price) { setText(String(item.price)); return; }
  if (!isValidMenuPrice(price)) {
   onInvalid();
   setText(String(item.price));
   return;
  }
  onCommit(price);
 };
 return (
  <label className="rok-price-cell">
   <span>Rp</span>
   <input
    value={text} inputMode="numeric" aria-label={`Harga ${item.name}`}
    data-testid={`menu-price-${item.id}`}
    onFocus={event => { setText(String(item.price)); event.currentTarget.select(); }}
    onChange={event => setText(event.target.value.replace(/[^\d]/g, "").slice(0, 7))}
    onBlur={commit}
    onKeyDown={event => {
     if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
     if (event.key === "Escape") { setText(String(item.price)); event.currentTarget.blur(); }
    }}
   />
  </label>
 );
}

export default function MenuEditor() {
 const { state, update } = useAdmin();
 const { push } = useToast();
 const [query, setQuery] = useState("");
 const [cat, setCat] = useState<string>("ALL");
 const [onlySoldOut, setOnlySoldOut] = useState(false);
 const [draft, setDraft] = useState<AdminMenuItem | null>(null);

 if (!state) return null;

 const activeHeroes = heroCount(state.menu);
 const soldOutCount = state.menu.filter(m => m.soldOut).length;
 const heroFlagged = state.menu.filter(m => m.hero).length;
 const catCounts: Record<string, number> = { ALL: state.menu.length };
 for (const item of state.menu) catCounts[item.cat] = (catCounts[item.cat] ?? 0) + 1;
 const images = Array.from(new Set(state.menu.map(item => item.img)));
 const q = query.trim().toLowerCase();
 const rows = state.menu.filter(item => {
  if (cat !== "ALL" && item.cat !== cat) return false;
  if (onlySoldOut && !item.soldOut) return false;
  if (!q) return true;
  return `${item.name} ${item.tag} ${item.cat} ${item.desc}`.toLowerCase().includes(q);
 });

 const commitPrice = (item: AdminMenuItem, price: number) => {
  void update(s => applySetMenuPrice(s, item.id, price, new Date()));
  push(`Harga ${item.name} → ${formatRp(price)} · tampil di Web Tamu`);
 };
 const toggleHero = (item: AdminMenuItem) => {
  if (!item.hero) {
   if (item.soldOut) { push("Menu habis tidak bisa dipasang sebagai hero. Tandai tersedia dulu.", "warn"); return; }
   if (activeHeroes >= HERO_LIMIT) { push(`Hero Lazy Susan penuh (${HERO_LIMIT}/${HERO_LIMIT}). Lepas satu bintang dulu.`, "warn"); return; }
  }
  void update(s => applyToggleHero(s, item.id, new Date()));
  push(item.hero ? `${item.name} dilepas dari Lazy Susan hero` : `${item.name} dipasang di Lazy Susan hero`);
 };
 const toggleSoldOut = (item: AdminMenuItem) => {
  void update(s => applyToggleSoldOut(s, item.id, new Date()));
  push(`${item.name} ${item.soldOut ? "tersedia kembali" : "ditandai habis"} · stok Web Tamu ikut berubah`);
 };

 const openDraft = (item: AdminMenuItem) => setDraft({ ...item, taste: { ...item.taste } });
 const draftPriceValid = draft ? isValidMenuPrice(draft.price) : false;
 const draftNameValid = !!draft && draft.name.trim().length > 0;
 const draftCanHero = !!draft && (draft.hero || (!draft.soldOut && activeHeroes < HERO_LIMIT));
 const draftValid = draftNameValid && draftPriceValid;
 const saveDraft = () => {
  if (!draft || !draftValid) return;
  const next: AdminMenuItem = {
   ...draft,
   name: draft.name.trim(),
   tag: draft.tag.trim(),
   desc: draft.desc.trim(),
   hero: draft.hero && !draft.soldOut,
  };
  void update(s => applySaveMenuItem(s, next, new Date()));
  push(`${next.name} disimpan · Web Tamu tersinkron`);
  setDraft(null);
 };

 return (
  <div className="rok-menu-page">
   <header className="rok-page-head">
    <div>
     <span className="rok-kicker">Buku Menu · {state.menu.length} hidangan &amp; minuman</span>
     <h1 className="rok-page-title">Buku <em>Menu</em></h1>
     <p className="rok-page-sub">Ubah harga, stok habis, dan pilihan hero di sini — semuanya langsung tampil di Web Tamu.</p>
    </div>
    <div className="rok-head-side">
     <div className="rok-menu-stats">
      <div><span>Hero aktif</span><b>{activeHeroes}<small>/{HERO_LIMIT}</small></b></div>
      <div><span>Habis</span><b>{soldOutCount}</b></div>
      <div><span>Ditandai hero</span><b>{heroFlagged}</b></div>
     </div>
     <a className="rok-btn rok-btn-outline" href="/" target="_blank" rel="noreferrer">
      <ExternalLink size={15} aria-hidden="true" /> Cek di Web Tamu
     </a>
    </div>
   </header>

   <section className="rok-card rok-menu-toolbar" aria-label="Pencarian dan filter menu">
    <div className="rok-menu-toolbar-top">
     <label className="rok-search">
      <Search size={15} aria-hidden="true" />
      <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari nama, tagline, atau deskripsi menu…" aria-label="Cari menu" />
      {query && (
       <button type="button" className="rok-search-clear" onClick={() => setQuery("")} aria-label="Bersihkan pencarian"><X size={14} /></button>
      )}
     </label>
     <button
      type="button" className={cx("rok-soldout-filter", onlySoldOut && "is-active")}
      onClick={() => setOnlySoldOut(v => !v)} aria-pressed={onlySoldOut}
     >
      Hanya yang habis <b>{soldOutCount}</b>
     </button>
    </div>
    <div className="rok-chip-row" role="group" aria-label="Filter kategori menu">
     {CATS.map(id => (
      <button key={id} type="button" className={cx("rok-chip-btn", cat === id && "is-active")} onClick={() => setCat(id)} aria-pressed={cat === id}>
       {CATEGORY_LABEL[id] ?? id} <b>{catCounts[id] ?? 0}</b>
      </button>
     ))}
    </div>
    <p className="rok-menu-sync-note">
     <i className="rok-sync-dot" aria-hidden="true" /> Sinkron langsung ke Web Tamu lewat penyimpanan lokal &amp; BroadcastChannel. Menampilkan {rows.length} dari {state.menu.length} menu.
    </p>
   </section>

   <section className="rok-card rok-menu-card" aria-label="Daftar menu">
    <div className="rok-menu-row rok-menu-row-head" aria-hidden="true">
     <span>Menu</span>
     <span>Stasiun</span>
     <span>Harga (Rp)</span>
     <span>Hero</span>
     <span>Stok</span>
     <span />
    </div>
    {rows.length === 0 ? (
     <div className="rok-empty">
      <BookOpen size={22} aria-hidden="true" />
      <b>Tidak ada menu yang cocok</b>
      <span>Coba kata kunci lain atau pilih kategori Semua.</span>
      <button type="button" className="rok-btn rok-btn-outline" onClick={() => { setQuery(""); setCat("ALL"); setOnlySoldOut(false); }}>Reset filter</button>
     </div>
    ) : (
     <ul className="rok-menu-rows">
      {rows.map(item => {
       const heroDisabled = !item.hero && (item.soldOut || activeHeroes >= HERO_LIMIT);
       return (
        <li key={item.id} className={cx("rok-menu-row", item.soldOut && "is-soldout")} data-testid={`menu-row-${item.id}`}>
         <div className="rok-menu-item">
          <span className="rok-menu-thumb">
           <img src={item.img} alt={item.name} />
           {item.soldOut && <em>Habis</em>}
          </span>
          <div className="rok-menu-copy">
           <b>{item.name}</b>
           <small>{item.tag || item.cat}</small>
           <span>{item.cat} · {item.crave.join(" · ")}</span>
          </div>
         </div>
         <div className="rok-menu-station">
          <span className={`rok-station-tag rok-station-${item.station.toLowerCase().replace(" ", "-")}`}>{item.station}</span>
         </div>
         <div className="rok-menu-price">
          <PriceCell
           item={item}
           onCommit={price => commitPrice(item, price)}
           onInvalid={() => push(`Harga harus kelipatan Rp ${PRICE_STEP.toLocaleString("id-ID")}, min. Rp 1.000.`, "warn")}
          />
         </div>
         <div className="rok-menu-hero">
          <button
           type="button" className={cx("rok-star-btn", item.hero && "is-hero")}
           onClick={() => toggleHero(item)} disabled={heroDisabled}
           aria-pressed={item.hero} aria-label={`${item.hero ? "Lepas" : "Pasang"} ${item.name} sebagai hero Lazy Susan`}
           title={heroDisabled ? (item.soldOut ? "Tandai tersedia dulu" : `Hero penuh (${HERO_LIMIT}/${HERO_LIMIT})`) : item.hero ? "Lepas dari hero" : "Jadikan hero"}
           data-testid={`menu-hero-${item.id}`}
          >
           <Star size={16} fill={item.hero ? "currentColor" : "none"} aria-hidden="true" />
           <span>{item.hero ? "Hero" : "—"}</span>
          </button>
         </div>
         <div className="rok-menu-stock">
          <Switch checked={item.soldOut} onChange={() => toggleSoldOut(item)} label={`Tandai ${item.name} habis`} />
          <span>{item.soldOut ? "Habis" : "Tersedia"}</span>
         </div>
         <div className="rok-menu-edit">
          <button type="button" className="rok-btn rok-btn-outline rok-btn-sm" onClick={() => openDraft(item)} data-testid={`menu-edit-${item.id}`}>
           <Pencil size={13} aria-hidden="true" /> Edit
          </button>
         </div>
        </li>
       );
      })}
     </ul>
    )}
   </section>

   <Modal
    open={!!draft} onClose={() => setDraft(null)} variant="drawer" className="rok-modal-menu"
    eyebrow={draft ? `Buku Menu · ${draft.cat}` : "Buku Menu"} title={draft ? `Edit ${draft.name || "menu"}` : "Edit Menu"}
    labelledBy="rok-menu-modal-title"
   >
    {draft && (
     <div className="rok-menu-drawer">
      <div className="rok-menu-form">
       <section className="rok-form-card">
        <h4>Identitas hidangan</h4>
        <label className="rok-field">
         <span>Nama menu</span>
         <input value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} placeholder="Nama hidangan" data-testid="menu-draft-name" />
        </label>
        <div className="rok-field-row">
         <label className="rok-field">
          <span>Kategori</span>
          <select
           value={draft.cat}
           onChange={event => { const nextCat = event.target.value; setDraft({ ...draft, cat: nextCat, station: stationForCat(nextCat) }); }}
          >
           {CATS.filter(c => c !== "ALL").map(c => <option key={c} value={c}>{CATEGORY_LABEL[c] ?? c}</option>)}
          </select>
         </label>
         <label className="rok-field">
          <span>Stasiun dapur</span>
          <select value={draft.station} onChange={event => setDraft({ ...draft, station: event.target.value as StationType })}>
           {STATIONS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
         </label>
        </div>
        <label className="rok-field">
         <span>Tagline singkat</span>
         <input value={draft.tag} onChange={event => setDraft({ ...draft, tag: event.target.value })} placeholder="Contoh: 4 pcs · Bamboo steamed" />
        </label>
        <label className="rok-field">
         <span>Deskripsi</span>
         <textarea rows={3} value={draft.desc} onChange={event => setDraft({ ...draft, desc: event.target.value })} />
        </label>
       </section>

       <section className="rok-form-card">
        <h4>Harga, foto &amp; tampilan</h4>
        <div className="rok-field-row">
         <label className="rok-field">
          <span>Harga <em>kelipatan Rp {PRICE_STEP.toLocaleString("id-ID")}</em></span>
          <input
           type="number" min={1000} max={999500} step={PRICE_STEP}
           value={Number.isFinite(draft.price) ? draft.price : ""}
           onChange={event => setDraft({ ...draft, price: event.target.value === "" ? NaN : Number(event.target.value) })}
           aria-invalid={!draftPriceValid} data-testid="menu-draft-price"
          />
         </label>
         <label className="rok-field">
          <span>Foto piring</span>
          <select value={draft.img} onChange={event => setDraft({ ...draft, img: event.target.value })}>
           {images.map(img => <option key={img} value={img}>{img.replace("/images/", "")}</option>)}
          </select>
         </label>
        </div>
        {!draftPriceValid && <p className="rok-form-error">Harga harus bilangan bulat kelipatan Rp {PRICE_STEP.toLocaleString("id-ID")} antara Rp 1.000 dan Rp 999.500.</p>}
        <div className="rok-field">
         <span>Warna tema hero</span>
         <div className="rok-swatch-row" role="group" aria-label="Pilih warna tema hero">
          {THEME_SWATCHES.map(color => (
           <button
            key={color} type="button" className={cx("rok-swatch", draft.heroThemeColor === color && "is-active")}
            style={{ background: color }} onClick={() => setDraft({ ...draft, heroThemeColor: color })}
            aria-label={`Warna ${color}`} aria-pressed={draft.heroThemeColor === color}
           >{draft.heroThemeColor === color && <Check size={13} aria-hidden="true" />}</button>
          ))}
         </div>
        </div>
        <div className="rok-toggle-row">
         <div><b>Hero Lazy Susan</b><small>{draft.soldOut ? "Menu habis disembunyikan dari hero" : draft.hero ? "Tampil di Lazy Susan beranda" : "Tidak tampil di hero"}</small></div>
         <Switch
          checked={draft.hero} label="Tandai sebagai hero Lazy Susan"
          disabled={!draftCanHero}
          onChange={() => setDraft({ ...draft, hero: !draft.hero })}
         />
        </div>
        <div className="rok-toggle-row">
         <div><b>Tandai habis</b><small>{draft.soldOut ? "Tidak bisa dipesan di Web Tamu" : "Bisa dipesan di Web Tamu"}</small></div>
         <Switch
          checked={draft.soldOut} label="Tandai menu habis"
          onChange={() => setDraft({ ...draft, soldOut: !draft.soldOut, hero: draft.soldOut ? draft.hero : false })}
         />
        </div>
       </section>

       <section className="rok-form-card">
        <h4>Profil rasa</h4>
        <div className="rok-taste-sliders">
         {TASTE_KEYS.map(({ key, label, hint }) => (
          <label key={key} className="rok-taste-slider">
           <span className="rok-taste-label"><b>{label}</b><small>{hint}</small><output>{draft.taste[key]}</output></span>
           <input
            type="range" min={0} max={100} value={draft.taste[key]}
            style={{ ["--val" as string]: `${draft.taste[key]}%` }}
            onChange={event => setDraft({ ...draft, taste: { ...draft.taste, [key]: Number(event.target.value) } })}
            aria-label={`Level ${label}`}
           />
          </label>
         ))}
        </div>
       </section>

       <div className="rok-menu-drawer-actions">
        <button type="button" className="rok-btn rok-btn-outline" onClick={() => setDraft(null)}>Batal</button>
        <button type="button" className="rok-btn rok-btn-gold rok-btn-grow" disabled={!draftValid} onClick={saveDraft} data-testid="menu-draft-save">
         <Check size={15} aria-hidden="true" /> Simpan Perubahan
        </button>
       </div>
      </div>

      <aside className="rok-menu-preview" aria-label="Pratinjau hero Lazy Susan">
       <MiniLazySusan
        preview={{
         img: draft.img, name: draft.name.trim() || "Nama hidangan", tag: draft.tag.trim() || draft.desc.trim().slice(0, 70) || "Tampil di Lazy Susan beranda",
         price: Number.isFinite(draft.price) ? draft.price : 0, station: draft.station, theme: draft.heroThemeColor,
        }}
       />
       <div className="rok-preview-taste">
        <span className="rok-kicker">Profil rasa tersimpan</span>
        {TASTE_KEYS.map(({ key, label }) => (
         <div key={key} className="rok-preview-taste-row">
          <span>{label}</span>
          <div><i style={{ width: `${draft.taste[key]}%` }} /></div>
          <b>{draft.taste[key]}</b>
         </div>
        ))}
       </div>
       <div className="rok-preview-note">
        <b>{draft.soldOut ? "Stok habis" : draft.hero ? "Hero aktif" : "Bukan hero"}</b>
        <p>{draft.soldOut ? "Menu tetap ada di buku, tetapi tombol pesan di Web Tamu dinonaktifkan dan hero disembunyikan." : draft.hero ? "Piring ini muncul di Lazy Susan hero beranda selama stok tersedia." : "Centang Hero Lazy Susan agar piring ini tampil di beranda."}</p>
       </div>
      </aside>
     </div>
    )}
   </Modal>
  </div>
 );
}
