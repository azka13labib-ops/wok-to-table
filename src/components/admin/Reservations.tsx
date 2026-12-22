"use client";
import { useMemo, useState } from "react";
import {
 CalendarDays, Check, Clock3, Copy, MapPin, MessageCircle, Send, Users,
} from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { formatRp } from "@/lib/format";
import {
 ADMIN_TIME_SLOTS, ZONE_LABEL, addDaysKey, adminReservationMessage, formatDateLong,
 localDateKey, reservationEstimate, reservationItemsCount, slotHasOverride, slotIsFull, slotReservations, waHref,
 zoneMeta, type AdminTimeSlot,
} from "@/lib/adminMetrics";
import {
 applyCancelReservation, applyCheckInReservation, applyCompleteReservation, applyConfirmReservation, applyToggleSlot,
} from "@/lib/adminOps";
import { Modal, Pill, cx, useToast } from "./ui";
import type { ReservationRecord, ReservationStatus } from "@/types/admin";

const STATUSES: ReservationStatus[] = ["Menunggu", "Dikonfirmasi", "Check-In", "Selesai", "Batal"];
const STATUS_TONE: Record<ReservationStatus, "neutral" | "gold" | "crimson" | "muted"> = {
 Menunggu: "neutral", Dikonfirmasi: "gold", "Check-In": "crimson", Selesai: "muted", Batal: "muted",
};
const slotLabel = (time: AdminTimeSlot) => time;

export default function Reservations({ now }: { now: number }) {
 const { state, update } = useAdmin();
 const { push } = useToast();
 const today = localDateKey(new Date(now));
 const [date, setDate] = useState(today);
 const [statusFilter, setStatusFilter] = useState<"all" | ReservationStatus>("all");
 const [waCode, setWaCode] = useState("");
 const [waMessage, setWaMessage] = useState("");
 const [checkInCode, setCheckInCode] = useState("");
 const [checkInTable, setCheckInTable] = useState("");
 const [cancelCode, setCancelCode] = useState("");
 if (!state) return null;

 const dayReservations = state.reservations
  .filter(r => r.date === date)
  .sort((a, b) => a.time.localeCompare(b.time) || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
 const activeDay = dayReservations.filter(r => r.status !== "Batal");
 const counts: Record<ReservationStatus, number> = { Menunggu: 0, Dikonfirmasi: 0, "Check-In": 0, Selesai: 0, Batal: 0 };
 for (const r of dayReservations) counts[r.status] += 1;
 const guests = activeDay.reduce((sum, r) => sum + r.guests, 0);
 const vip = activeDay.filter(r => r.zone === "vip").length;
 const shown = dayReservations.filter(r => statusFilter === "all" || r.status === statusFilter);

 const waRes = waCode ? state.reservations.find(r => r.code === waCode) : undefined;
 const checkInRes = checkInCode ? state.reservations.find(r => r.code === checkInCode) : undefined;
 const cancelRes = cancelCode ? state.reservations.find(r => r.code === cancelCode) : undefined;

 const freeTablesFor = (res: ReservationRecord) => {
  const free = state.tables.filter(t => t.status === "KOSONG" || (t.status === "RESERVED" && t.reservationCode === res.code));
  return [...free].sort((a, b) => Number(b.zone === res.zone) - Number(a.zone === res.zone) || a.id.localeCompare(b.id));
 };

 const toggleSlot = (time: AdminTimeSlot) => {
  const wasFull = slotIsFull(state, date, time);
  void update(s => applyToggleSlot(s, date, time, new Date()));
  push(`Slot ${time} ${wasFull ? "dibuka untuk tamu" : "ditutup untuk tamu"} · tersinkron ke /#booking`);
 };
 const confirmRes = (res: ReservationRecord) => {
  void update(s => applyConfirmReservation(s, res.code, new Date()));
  push(`${res.code} dikonfirmasi · ${res.name}`);
 };
 const completeRes = (res: ReservationRecord) => {
  void update(s => applyCompleteReservation(s, res.code, new Date()));
  push(`${res.code} ditandai selesai`);
 };
 const openCheckIn = (res: ReservationRecord) => {
  const candidates = freeTablesFor(res);
  const preferred = candidates.find(t => t.zone === res.zone) ?? candidates[0];
  setCheckInTable(preferred?.id ?? "");
  setCheckInCode(res.code);
 };
 const submitCheckIn = () => {
  if (!checkInRes) return;
  const table = checkInTable ? state.tables.find(t => t.id === checkInTable) : undefined;
  void update(s => applyCheckInReservation(s, checkInRes.code, table?.id ?? null, new Date()));
  push(`${checkInRes.code} check-in${table ? ` di meja ${table.id}` : " tanpa meja"}`);
  setCheckInCode("");
 };
 const openWa = (res: ReservationRecord) => {
  setWaCode(res.code);
  setWaMessage(adminReservationMessage(res, state.menu));
 };
 const copyWa = async () => {
  try {
   await navigator.clipboard.writeText(waMessage);
   push("Pesan WhatsApp disalin");
  } catch {
   push("Browser menolak akses clipboard — salin manual dari kotak pesan.", "warn");
  }
 };
 const submitCancel = () => {
  if (!cancelRes) return;
  void update(s => applyCancelReservation(s, cancelRes.code, new Date()));
  push(`${cancelRes.code} dibatalkan`);
  setCancelCode("");
 };

 const checkInCandidates = checkInRes ? freeTablesFor(checkInRes) : [];
 const sameZone = checkInCandidates.filter(t => t.zone === checkInRes?.zone);
 const otherZone = checkInCandidates.filter(t => t.zone !== checkInRes?.zone);

 return (
  <div className="rok-reservations">
   <header className="rok-page-head">
    <div>
     <span className="rok-kicker">Reservasi · {formatDateLong(date)}</span>
     <h1 className="rok-page-title">Meja <em>&amp;</em> Tamu</h1>
     <p className="rok-page-sub">Kontrol slot yang dilihat tamu di halaman booking, lalu kelola reservasi dari konfirmasi sampai check-in.</p>
    </div>
    <div className="rok-head-side">
     <label className="rok-date-field">
      <span><CalendarDays size={14} aria-hidden="true" /> Tanggal reservasi</span>
      <input type="date" value={date} onChange={event => { if (event.target.value) setDate(event.target.value); }} aria-label="Pilih tanggal reservasi" />
     </label>
     <div className="rok-date-quick">
      <button type="button" className={cx("rok-btn rok-btn-outline rok-btn-sm", date === today && "is-active")} onClick={() => setDate(today)}>Hari ini</button>
      <button type="button" className={cx("rok-btn rok-btn-outline rok-btn-sm", date === addDaysKey(today, 1) && "is-active")} onClick={() => setDate(addDaysKey(today, 1))}>Besok</button>
     </div>
    </div>
   </header>

   <div className="rok-res-summary">
    <div><span>Total reservasi</span><b>{dayReservations.length}</b></div>
    <div><span>Tamu aktif</span><b>{guests}</b></div>
    <div><span>VIP booth</span><b>{vip}</b></div>
    <div><span>Check-in</span><b>{counts["Check-In"]}</b></div>
    <div><span>Menunggu konfirmasi</span><b>{counts.Menunggu}</b></div>
   </div>

   <section className="rok-card rok-slot-card" aria-label="Matriks slot reservasi">
    <div className="rok-card-head">
     <div>
      <span className="rok-kicker">Matriks Slot · {formatDateLong(date, false)}</span>
      <h3 className="rok-card-title">Ketersediaan jam kedatangan</h3>
     </div>
     <span className="rok-chip"><Check size={12} aria-hidden="true" /> Tersinkron ke /#booking</span>
    </div>
    <div className="rok-slots">
     {ADMIN_TIME_SLOTS.map((time, index) => {
      const full = slotIsFull(state, date, time);
      const overridden = slotHasOverride(state, date, time);
      const slotRes = slotReservations(state.reservations, date, time);
      const slotGuests = slotRes.reduce((sum, r) => sum + r.guests, 0);
      return (
       <article key={slotLabel(time)} className={cx("rok-slot", full ? "is-full" : "is-open", overridden && "is-overridden")}>
        <header className="rok-slot-top">
         <span className="rok-slot-num">{String(index + 1).padStart(2, "0")}</span>
         <span className={cx("rok-slot-state", full ? "is-full" : "is-open")}>{full ? "Full" : "Buka"}</span>
        </header>
        <b className="rok-slot-time">{slotLabel(time)}</b>
        <p className="rok-slot-desc">{full ? "Tamu tidak bisa memilih jam ini." : "Tamu bisa memilih jam ini di web."}</p>
        <div className="rok-slot-meta">
         <span>{slotRes.length} reservasi · {slotGuests} tamu</span>
         <em>{overridden ? "Diubah manual" : time === "19:30" ? "Default penuh" : "Default buka"}</em>
        </div>
        <button
         type="button" className={cx("rok-slot-btn", full ? "is-open-action" : "is-close-action")}
         onClick={() => toggleSlot(time)}
         data-testid={`slot-toggle-${date}-${time}`}
        >
         {full ? "Buka Slot untuk Tamu" : "Tutup Slot"}
        </button>
       </article>
      );
     })}
    </div>
    <p className="rok-slot-note">
     Slot 19:30 penuh secara default. Perubahan di sini langsung mengubah pilihan jam di bagian booking Web Tamu — muat ulang /#booking untuk melihat hasilnya.
    </p>
   </section>

   <section className="rok-res-list-section" aria-label="Daftar reservasi">
    <div className="rok-res-list-head">
     <div>
      <span className="rok-kicker">Daftar Reservasi · {shown.length} dari {dayReservations.length}</span>
      <h2 className="rok-section-title">Buku tamu {formatDateLong(date, false)}</h2>
     </div>
     <div className="rok-chip-row" role="group" aria-label="Filter status reservasi">
      <button type="button" className={cx("rok-chip-btn", statusFilter === "all" && "is-active")} onClick={() => setStatusFilter("all")} aria-pressed={statusFilter === "all"}>Semua <b>{dayReservations.length}</b></button>
      {STATUSES.map(status => (
       <button key={status} type="button" className={cx("rok-chip-btn", statusFilter === status && "is-active")} onClick={() => setStatusFilter(status)} aria-pressed={statusFilter === status}>
        {status} <b>{counts[status]}</b>
       </button>
      ))}
     </div>
    </div>

    {shown.length === 0 ? (
     <div className="rok-empty rok-empty-card">
      <CalendarDays size={22} aria-hidden="true" />
      <b>{dayReservations.length === 0 ? "Belum ada reservasi pada tanggal ini" : "Tidak ada reservasi dengan status itu"}</b>
      <span>{dayReservations.length === 0 ? "Pilih tanggal lain atau lihat arsip 2 hari sebelumnya." : "Ganti filter status untuk melihat tamu lainnya."}</span>
     </div>
    ) : (
     <div className="rok-res-grid">
      {shown.map(res => {
       const zone = zoneMeta(res.zone);
       const itemCount = reservationItemsCount(res);
       const estimate = reservationEstimate(res, state.menu);
       const lines = res.items.flatMap(entry => {
        const item = state.menu.find(m => m.id === entry.id);
        return item ? [{ name: item.name, qty: entry.qty, line: item.price * entry.qty }] : [];
       });
       const linkedTable = res.tableId ? state.tables.find(t => t.id === res.tableId) : undefined;
       const closed = res.status === "Selesai" || res.status === "Batal";
       return (
        <article key={res.code} className={cx("rok-card rok-res-card", closed && "is-closed", `is-${res.status.toLowerCase().replace("-", "")}`)}>
         <header className="rok-res-card-top">
          <div>
           <span className="rok-res-code">{res.code}</span>
           <h3>{res.name}</h3>
          </div>
          <Pill tone={STATUS_TONE[res.status]}>{res.status}</Pill>
         </header>

         <div className="rok-res-facts">
          <span><Clock3 size={13} aria-hidden="true" /> <b>{res.time}</b> WIB</span>
          <span><Users size={13} aria-hidden="true" /> <b>{res.guests >= 6 ? "6+" : res.guests}</b> tamu</span>
          <span><MapPin size={13} aria-hidden="true" /> {ZONE_LABEL[zone.id]}</span>
          <a className="rok-res-phone" href={`tel:${res.phone.replace(/[^\d+]/g, "")}`}>{res.phone}</a>
         </div>

         <div className="rok-res-zone">
          <img src={zone.img} alt={zone.alt} />
          <div>
           <b>{zone.name}</b>
           <small>{zone.sub}</small>
           {linkedTable && <span>Meja {linkedTable.id} · {linkedTable.status === "BILL" ? "Bill" : linkedTable.status === "TERISI" ? "Terisi" : linkedTable.status === "RESERVED" ? "Ditahan" : "Kosong"}</span>}
          </div>
         </div>

         {res.note?.trim() && (
          <p className="rok-res-note"><span>Catatan tamu</span>{res.note}</p>
         )}

         {itemCount > 0 ? (
          <div className="rok-res-preorder">
           <div className="rok-res-preorder-head"><span>Pre-order meja</span><b>{itemCount} item · est. {formatRp(estimate)}</b></div>
           <ul>
            {lines.map((line, i) => (
             <li key={i}><span>{line.qty}× {line.name}</span><b>{formatRp(line.line)}</b></li>
            ))}
           </ul>
          </div>
         ) : (
          <p className="rok-res-noorder">Belum ada pre-order — tamu memesan di tempat.</p>
         )}

         <footer className="rok-res-actions">
          {res.status === "Menunggu" && (
           <>
            <button type="button" className="rok-btn rok-btn-gold rok-btn-sm" onClick={() => confirmRes(res)}><Check size={14} aria-hidden="true" /> Konfirmasi</button>
            <button type="button" className="rok-btn rok-btn-outline rok-btn-sm" onClick={() => openCheckIn(res)}>Check-In</button>
            <button type="button" className="rok-btn rok-btn-danger rok-btn-sm" onClick={() => setCancelCode(res.code)}>Batal</button>
           </>
          )}
          {res.status === "Dikonfirmasi" && (
           <>
            <button type="button" className="rok-btn rok-btn-gold rok-btn-sm" onClick={() => openCheckIn(res)}>Check-In</button>
            <button type="button" className="rok-btn rok-btn-outline rok-btn-sm" onClick={() => completeRes(res)}>Selesai</button>
            <button type="button" className="rok-btn rok-btn-danger rok-btn-sm" onClick={() => setCancelCode(res.code)}>Batal</button>
           </>
          )}
          {res.status === "Check-In" && (
           <>
            <button type="button" className="rok-btn rok-btn-gold rok-btn-sm" onClick={() => completeRes(res)}><Check size={14} aria-hidden="true" /> Selesai</button>
            <button type="button" className="rok-btn rok-btn-danger rok-btn-sm" onClick={() => setCancelCode(res.code)}>Batal</button>
           </>
          )}
          <button type="button" className="rok-btn rok-btn-wa rok-btn-sm" onClick={() => openWa(res)}>
           <MessageCircle size={14} aria-hidden="true" /> WA
          </button>
         </footer>
        </article>
       );
      })}
     </div>
    )}
   </section>

   {/* ---------------- WA modal ---------------- */}
   <Modal
    open={!!waCode} onClose={() => setWaCode("")} variant="center" className="rok-modal-wa"
    eyebrow="Pesan WhatsApp · Balasan Resmi" title={waRes ? `WA untuk ${waRes.name}` : "Pesan WhatsApp"} labelledBy="rok-wa-title"
   >
    {waRes ? (
     <div className="rok-wa">
      <div className="rok-wa-meta">
       <span><b>{waRes.code}</b> · {waRes.status}</span>
       <span>{waRes.phone} · {waRes.guests} tamu · {formatDateLong(waRes.date, false)} {waRes.time}</span>
      </div>
      <label className="rok-field">
       <span>Isi pesan (bisa diedit sebelum dikirim)</span>
       <textarea value={waMessage} onChange={event => setWaMessage(event.target.value)} rows={13} data-testid="wa-message" />
      </label>
      <div className="rok-wa-actions">
       <a className="rok-btn rok-btn-gold rok-btn-grow" href={waHref(waRes.phone, waMessage)} target="_blank" rel="noreferrer" onClick={() => push(`Membuka WhatsApp untuk ${waRes.name}`)}>
        <Send size={15} aria-hidden="true" /> Buka WhatsApp
       </a>
       <button type="button" className="rok-btn rok-btn-outline" onClick={() => void copyWa()}><Copy size={15} aria-hidden="true" /> Salin</button>
       {waRes.status === "Menunggu" && (
        <button type="button" className="rok-btn rok-btn-outline" onClick={() => { confirmRes(waRes); setWaMessage(adminReservationMessage({ ...waRes, status: "Dikonfirmasi" }, state.menu)); }}>
         <Check size={15} aria-hidden="true" /> Tandai Dikonfirmasi
        </button>
       )}
      </div>
      <p className="rok-form-hint">Tautan membuka wa.me di tab baru dengan pesan yang sudah terisi. Nomor tujuan dinormalisasi ke format 62…</p>
     </div>
    ) : <p className="rok-empty-line">Reservasi tidak ditemukan.</p>}
   </Modal>

   {/* ---------------- Check-in modal ---------------- */}
   <Modal
    open={!!checkInCode} onClose={() => setCheckInCode("")} variant="center" className="rok-modal-checkin"
    eyebrow="Check-In Tamu" title={checkInRes ? `${checkInRes.code} · ${checkInRes.name}` : "Check-In"} labelledBy="rok-checkin-title"
   >
    {checkInRes ? (
     <div className="rok-checkin">
      <div className="rok-checkin-summary">
       <span><b>{checkInRes.time}</b> WIB</span>
       <span><b>{checkInRes.guests} tamu</b></span>
       <span>Zona <b>{ZONE_LABEL[checkInRes.zone as keyof typeof ZONE_LABEL] ?? checkInRes.zone}</b></span>
      </div>
      <div className="rok-checkin-tables">
       <h4>Pilih meja untuk ditahan</h4>
       {sameZone.length > 0 && (
        <div className="rok-table-pick-group">
         <span className="rok-pick-group-label">Sesuai zona {zoneMeta(checkInRes.zone).name}</span>
         <div className="rok-table-pick-grid">
          {sameZone.map(table => (
           <button
            key={table.id} type="button" className={cx("rok-table-pick", checkInTable === table.id && "is-active")}
            onClick={() => setCheckInTable(table.id)} aria-pressed={checkInTable === table.id}
           >
            <b>{table.id}</b><small>Kosong · {zoneMeta(table.zone).name}</small>
           </button>
          ))}
         </div>
        </div>
       )}
       {otherZone.length > 0 && (
        <div className="rok-table-pick-group">
         <span className="rok-pick-group-label">Zona lain yang tersedia</span>
         <div className="rok-table-pick-grid">
          {otherZone.map(table => (
           <button
            key={table.id} type="button" className={cx("rok-table-pick", checkInTable === table.id && "is-active")}
            onClick={() => setCheckInTable(table.id)} aria-pressed={checkInTable === table.id}
           >
            <b>{table.id}</b><small>{zoneMeta(table.zone).name}</small>
           </button>
          ))}
         </div>
        </div>
       )}
       {checkInCandidates.length === 0 && <p className="rok-empty-line">Semua meja sedang terisi. Check-in bisa dilakukan tanpa menahan meja.</p>}
      </div>
      <div className="rok-action-row">
       <button type="button" className="rok-btn rok-btn-outline" onClick={() => setCheckInCode("")}>Batal</button>
       <button type="button" className="rok-btn rok-btn-gold rok-btn-grow" onClick={submitCheckIn}>
        <Check size={15} aria-hidden="true" /> Check-In {checkInTable ? `di ${checkInTable}` : "tanpa meja"}
       </button>
      </div>
      <p className="rok-form-hint">Meja yang dipilih ditahan sebagai RESERVED dengan kode {checkInRes.code}. Saat kasir membuat order untuk meja ini, status berubah menjadi TERISI.</p>
     </div>
    ) : <p className="rok-empty-line">Reservasi tidak ditemukan.</p>}
   </Modal>

   {/* ---------------- Cancel confirm modal ---------------- */}
   <Modal
    open={!!cancelCode} onClose={() => setCancelCode("")} variant="center" className="rok-modal-confirm"
    eyebrow="Batalkan Reservasi" title={cancelRes ? `Batalkan ${cancelRes.code}?` : "Batalkan reservasi?"} labelledBy="rok-cancel-title"
   >
    {cancelRes ? (
     <div className="rok-confirm">
      <p>Reservasi atas nama <b>{cancelRes.name}</b> ({cancelRes.guests} tamu, {cancelRes.time} WIB) akan ditandai <b>Batal</b>. Meja yang ditahan untuk reservasi ini akan dilepas kembali.</p>
      <div className="rok-action-row">
       <button type="button" className="rok-btn rok-btn-outline rok-btn-grow" onClick={() => setCancelCode("")}>Kembali</button>
       <button type="button" className="rok-btn rok-btn-danger-solid rok-btn-grow" onClick={submitCancel}>Ya, Batalkan Reservasi</button>
      </div>
     </div>
    ) : <p className="rok-empty-line">Reservasi tidak ditemukan.</p>}
   </Modal>
  </div>
 );
}
