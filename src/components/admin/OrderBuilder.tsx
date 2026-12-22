"use client";
import { useMemo, useState } from "react";
import { Minus, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { calculateTotals, formatRp } from "@/lib/format";
import { ZONE_SHORT, nextOrderId, type MenuIndex } from "@/lib/adminMetrics";
import { applyCreateOrder } from "@/lib/adminOps";
import type { AdminOrder, AdminState } from "@/types/admin";
import type { CartEntry } from "@/types/kopitiam";
import { QtyStepper, cx, useToast } from "./ui";

const CATS: Array<{ id: string; label: string }> = [
 { id: "ALL", label: "Semua" },
 { id: "DIMSUM", label: "Dimsum" },
 { id: "RICE BOWLS", label: "Nasi" },
 { id: "ROASTED", label: "Panggang" },
 { id: "NOODLES", label: "Mie" },
 { id: "BEVERAGES", label: "Minuman" },
];
const SOURCES: AdminOrder["source"][] = ["Dine-In", "Takeaway", "Pre-Order WA"];
const PAYMENTS: AdminOrder["payment"][] = ["Tunai", "QRIS", "Transfer"];

export default function OrderBuilder({ state, index, initialTable, onCancel, onCreated }: {
 state: AdminState;
 index: MenuIndex;
 initialTable: string;
 onCancel: () => void;
 onCreated: (orderId: string) => void;
}) {
 const { update } = useAdmin();
 const { push } = useToast();
 const [guest, setGuest] = useState("");
 const [source, setSource] = useState<AdminOrder["source"]>("Dine-In");
 const [tableId, setTableId] = useState(initialTable);
 const [payment, setPayment] = useState<AdminOrder["payment"]>("Tunai");
 const [note, setNote] = useState("");
 const [basket, setBasket] = useState<CartEntry[]>([]);
 const [query, setQuery] = useState("");
 const [cat, setCat] = useState("ALL");
 const [saving, setSaving] = useState(false);

 const freeTables = useMemo(
  () => state.tables.filter(t => t.status === "KOSONG" || t.status === "RESERVED"),
  [state.tables],
 );
 const menu = useMemo(() => {
  const q = query.trim().toLowerCase();
  return state.menu.filter(item => !item.soldOut && (cat === "ALL" || item.cat === cat) && (!q || `${item.name} ${item.tag} ${item.cat}`.toLowerCase().includes(q)));
 }, [state.menu, cat, query]);

 const subtotal = basket.reduce((sum, entry) => sum + (index.get(entry.id)?.price ?? 0) * entry.qty, 0);
 const totals = calculateTotals(subtotal);
 const totalQty = basket.reduce((sum, entry) => sum + entry.qty, 0);
 const selectedTable = tableId ? state.tables.find(t => t.id === tableId) : undefined;
 const needTable = source === "Dine-In" && !tableId;
 const canSubmit = basket.length > 0 && !needTable && !saving;

 const qtyOf = (id: string) => basket.find(entry => entry.id === id)?.qty ?? 0;
 const setQty = (id: string, qty: number) => {
  setBasket(prev => {
   const next = Math.max(0, Math.min(99, qty));
   if (next <= 0) return prev.filter(entry => entry.id !== id);
   if (prev.some(entry => entry.id === id)) return prev.map(entry => (entry.id === id ? { ...entry, qty: next } : entry));
   return [...prev, { id, qty: next }];
  });
 };

 const submit = async () => {
  if (!canSubmit) return;
  setSaving(true);
  const newId = nextOrderId(state);
  try {
   await update(s => applyCreateOrder(s, {
    guest, source, tableId: source === "Dine-In" ? tableId || undefined : undefined,
    note, payment, items: basket,
   }, new Date()));
   push(`${newId} masuk dapur${source === "Dine-In" && tableId ? ` · meja ${tableId}` : ` · ${source}`}`);
   onCreated(newId);
  } finally {
   setSaving(false);
  }
 };

 return (
  <form className="rok-builder" onSubmit={event => { event.preventDefault(); void submit(); }}>
   <div className="rok-builder-picker">
    <div className="rok-picker-top">
     <label className="rok-search">
      <Search size={15} aria-hidden="true" />
      <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari hidangan atau minuman…" aria-label="Cari menu untuk order baru" />
     </label>
     <div className="rok-chip-row" role="group" aria-label="Kategori menu">
      {CATS.map(c => (
       <button key={c.id} type="button" className={cx("rok-chip-btn", cat === c.id && "is-active")} onClick={() => setCat(c.id)} aria-pressed={cat === c.id}>
        {c.label}
       </button>
      ))}
     </div>
    </div>
    <div className="rok-picker-list">
     {menu.length === 0 && <p className="rok-empty-line">Tidak ada menu tersedia yang cocok dengan pencarian.</p>}
     {menu.map(item => {
      const qty = qtyOf(item.id);
      return (
       <div key={item.id} className={cx("rok-pick-row", qty > 0 && "is-picked")}>
        <img src={item.img} alt={item.name} />
        <div className="rok-pick-main">
         <b>{item.name}</b>
         <small>{item.tag} · {item.station}</small>
         <span>{formatRp(item.price)}</span>
        </div>
        {qty > 0 ? (
         <QtyStepper qty={qty} label={item.name} onDec={() => setQty(item.id, qty - 1)} onInc={() => setQty(item.id, qty + 1)} />
        ) : (
         <button type="button" className="rok-pick-add" onClick={() => setQty(item.id, 1)} aria-label={`Tambah ${item.name}`}>
          <Plus size={15} aria-hidden="true" />
         </button>
        )}
       </div>
      );
     })}
    </div>
   </div>

   <div className="rok-builder-side">
    <section className="rok-form-card">
     <h4>Data tamu</h4>
     <div className="rok-field-row">
      <label className="rok-field">
       <span>Nama tamu</span>
       <input value={guest} onChange={event => setGuest(event.target.value)} placeholder="Tamu Walk-In" autoComplete="off" />
      </label>
      <label className="rok-field">
       <span>Pembayaran</span>
       <select value={payment} onChange={event => setPayment(event.target.value as AdminOrder["payment"])}>
        {PAYMENTS.map(value => <option key={value} value={value}>{value}</option>)}
       </select>
      </label>
     </div>
     <div className="rok-field">
      <span>Sumber layanan</span>
      <div className="rok-seg" role="group" aria-label="Sumber layanan">
       {SOURCES.map(value => (
        <button key={value} type="button" className={source === value ? "is-active" : ""} onClick={() => setSource(value)} aria-pressed={source === value}>{value}</button>
       ))}
      </div>
     </div>
     {source === "Dine-In" && (
      <label className="rok-field">
       <span>Meja <em>{needTable ? "wajib dipilih" : selectedTable ? `${ZONE_SHORT[selectedTable.zone]} · ${selectedTable.status === "RESERVED" ? "reservasi" : "kosong"}` : ""}</em></span>
       <select value={tableId} onChange={event => setTableId(event.target.value)} aria-invalid={needTable}>
        <option value="">Pilih meja tersedia…</option>
        {freeTables.map(t => (
         <option key={t.id} value={t.id}>{t.id} · {ZONE_SHORT[t.zone]} · {t.status === "RESERVED" ? "Reserved" : "Kosong"}</option>
        ))}
       </select>
      </label>
     )}
    </section>

    <section className="rok-form-card rok-basket">
     <div className="rok-basket-head">
      <h4><ShoppingBag size={15} aria-hidden="true" /> Keranjang <span>{totalQty} item</span></h4>
      {basket.length > 0 && (
       <button type="button" className="rok-text-btn" onClick={() => setBasket([])}><Trash2 size={13} aria-hidden="true" /> Kosongkan</button>
      )}
     </div>
     {basket.length === 0 ? (
      <p className="rok-empty-line">Keranjang masih kosong. Pilih hidangan dari daftar menu.</p>
     ) : (
      <ul className="rok-basket-list">
       {basket.map(entry => {
        const item = index.get(entry.id);
        if (!item) return null;
        return (
         <li key={entry.id}>
          <img src={item.img} alt="" aria-hidden="true" />
          <div><b>{item.name}</b><small>{formatRp(item.price)} · {item.station}</small></div>
          <QtyStepper qty={entry.qty} label={item.name} onDec={() => setQty(entry.id, entry.qty - 1)} onInc={() => setQty(entry.id, entry.qty + 1)} />
          <span className="rok-basket-line">{formatRp(item.price * entry.qty)}</span>
         </li>
        );
       })}
      </ul>
     )}
     <label className="rok-field">
      <span>Catatan untuk dapur</span>
      <textarea rows={2} value={note} onChange={event => setNote(event.target.value)} placeholder="Contoh: sambal terpisah, tanpa kerang…" />
     </label>
     <dl className="rok-basket-totals">
      <div><dt>Subtotal</dt><dd>{formatRp(totals.subtotal)}</dd></div>
      <div><dt>PB1 10%</dt><dd>{formatRp(totals.pb1)}</dd></div>
      <div><dt>Service 5%</dt><dd>{formatRp(totals.service)}</dd></div>
      <div className="is-grand"><dt>Total tagihan</dt><dd>{formatRp(totals.grandTotal)}</dd></div>
     </dl>
     <div className="rok-builder-actions">
      <button type="button" className="rok-btn rok-btn-outline" onClick={onCancel}>Batal</button>
      <button type="submit" className="rok-btn rok-btn-gold rok-btn-grow" disabled={!canSubmit}>
       <Plus size={15} aria-hidden="true" /> {saving ? "Menyimpan…" : "Simpan & Kirim ke Dapur"}
      </button>
     </div>
     {needTable && <p className="rok-form-hint">Pilih meja kosong atau reserved untuk order Dine-In.</p>}
    </section>
   </div>
  </form>
 );
}
