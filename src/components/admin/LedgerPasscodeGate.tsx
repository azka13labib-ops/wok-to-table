"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, LockKeyhole, RotateCcw } from "lucide-react";
import LedgerArt from "./LedgerArt";
import { cx } from "./ui";

const UNLOCK_KEY = "rok_admin_unlocked";
const DEMO_PIN = "8888";
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"] as const;

type Phase = "loading" | "locked" | "unlocked";
type CheckState = "idle" | "checking" | "success";

export default function LedgerPasscodeGate({ children }: { children: (api: { lock: () => void }) => ReactNode }) {
 const [phase, setPhase] = useState<Phase>("loading");
 const [coverOpen, setCoverOpen] = useState(false);
 const [pin, setPin] = useState("");
 const [error, setError] = useState("");
 const [shake, setShake] = useState(0);
 const [check, setCheck] = useState<CheckState>("idle");
 const inputRef = useRef<HTMLInputElement>(null);
 const timers = useRef<number[]>([]);

 const schedule = useCallback((fn: () => void, ms: number) => {
  const id = window.setTimeout(fn, ms);
  timers.current.push(id);
  return id;
 }, []);

 useEffect(() => {
  let unlocked = false;
  try { unlocked = window.sessionStorage.getItem(UNLOCK_KEY) === "1"; } catch { unlocked = false; }
  setPhase(unlocked ? "unlocked" : "locked");
  return () => { timers.current.forEach(id => window.clearTimeout(id)); timers.current = []; };
 }, []);

 useEffect(() => {
  if (phase === "locked" && coverOpen) {
   const id = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 480);
   timers.current.push(id);
  }
 }, [phase, coverOpen]);

 const lock = useCallback(() => {
  try { window.sessionStorage.removeItem(UNLOCK_KEY); } catch { /* private mode */ }
  setCoverOpen(false);
  setPin("");
  setError("");
  setCheck("idle");
  setShake(0);
  setPhase("locked");
 }, []);

 const openCover = useCallback(() => {
  if (check !== "idle") return;
  setCoverOpen(true);
  setError("");
 }, [check]);

 const pressKey = useCallback((key: string) => {
  if (check !== "idle") return;
  setError("");
  if (key === "C") { setPin(""); return; }
  if (key === "⌫") { setPin(prev => prev.slice(0, -1)); return; }
  setPin(prev => (prev.length >= 4 ? prev : prev + key));
 }, [check]);

 const submit = useCallback(() => {
  if (check !== "idle") return;
  if (pin.length !== 4) {
   setError("PIN kasir terdiri dari 4 angka.");
   setShake(s => s + 1);
   return;
  }
  if (pin !== DEMO_PIN) {
   setError("PIN tidak cocok. Gunakan PIN demo 8888 untuk membuka buku.");
   setPin("");
   setShake(s => s + 1);
   schedule(() => inputRef.current?.focus({ preventScroll: true }), 40);
   return;
  }
  setError("");
  setCheck("checking");
  schedule(() => {
   setCheck("success");
   try { window.sessionStorage.setItem(UNLOCK_KEY, "1"); } catch { /* private mode */ }
   schedule(() => setPhase("unlocked"), 760);
  }, 380);
 }, [check, pin, schedule]);

 if (phase === "loading") {
  return (
   <div className="rok-gate rok-gate-loading" data-testid="gate-loading">
    <div className="rok-gate-loading-card">
     <LedgerArt className="rok-gate-loading-crest" />
     <p>Menyiapkan buku kasir…</p>
    </div>
   </div>
  );
 }

 if (phase === "unlocked") {
  return <>{children({ lock })}</>;
 }

 return (
  <div className="rok-gate" data-testid="gate-root">
   <div className="rok-gate-inner">
    <section className="rok-gate-intro">
     <span className="rok-gate-kicker">Royal Oriental Kopitiam · Est. 1968</span>
     <h1 className="rok-gate-headline">
      Catatan dapur,<br /><em>tersimpan rapi.</em>
     </h1>
     <p className="rok-gate-lead">
      Buku besar Royal Oriental Kopitiam. Buka sampulnya, masukkan PIN kasir, lalu lanjutkan shift hari ini —
      pesanan, meja, reservasi, dan laporan tersinkron ke web tamu.
     </p>
     <ul className="rok-gate-facts">
      <li><b>65</b><span>menu di buku</span></li>
      <li><b>16</b><span>meja live</span></li>
      <li><b>30</b><span>hari pembukuan</span></li>
     </ul>
     <p className="rok-gate-hint">
      <LockKeyhole size={14} aria-hidden="true" />
      PIN demo <b>8888</b> · kunci layar tersedia di menu Sync Kasir
     </p>
    </section>

    <section className="rok-gate-stage" aria-label="Buku besar The Ledger">
     <div className="rok-gate-stage-inner">
      <div className={cx("rok-gate-book", coverOpen && "is-open", check === "success" && "is-success")}>
       <div className="rok-gate-page" data-testid="gate-page">
        <div className="rok-gate-page-inner">
         <div className="rok-gate-page-top">
          <span className="rok-gate-page-label">Halaman 01 · Buka Kunci</span>
          {coverOpen && (
           <button
            type="button" className="rok-gate-close-cover"
            onClick={() => { if (check === "idle") setCoverOpen(false); }}
           >
            <ArrowLeft size={13} aria-hidden="true" /> Tutup sampul
           </button>
          )}
         </div>

         {check === "success" ? (
          <div className="rok-gate-success" data-testid="gate-success" role="status">
           <span className="rok-gate-success-mark"><Check size={26} aria-hidden="true" /></span>
           <h2>Buku terbuka.</h2>
           <p>Selamat bertugas. Menyiapkan Ringkasan Dapur…</p>
          </div>
         ) : (
          <>
           <h2 className="rok-gate-page-title">Masukkan PIN kasir</h2>
           <p className="rok-gate-page-sub">Empat angka untuk membuka kunci The Ledger. Sesi tetap terbuka selama tab ini hidup.</p>

           <form
            className="rok-gate-form" onSubmit={event => { event.preventDefault(); submit(); }}
            key={shake}
           >
            <div className={cx("rok-pin-cells", shake > 0 && error && "is-shake")} data-filled={pin.length}>
             {[0, 1, 2, 3].map(i => (
              <span key={i} className={cx("rok-pin-cell", i < pin.length && "is-filled", pin.length === i && "is-active")}>
               {pin[i] ?? ""}
              </span>
             ))}
             <input
              ref={inputRef} className="rok-pin-input" data-testid="gate-pin-input"
              type="password" inputMode="numeric" pattern="[0-9]*" maxLength={4} autoComplete="off"
              aria-label="PIN kasir" value={pin} disabled={check !== "idle"}
              onChange={event => {
               if (check !== "idle") return;
               setError("");
               setPin(event.target.value.replace(/\D/g, "").slice(0, 4));
              }}
             />
            </div>
            <div className="rok-gate-error-slot" aria-live="assertive">
             {error && <p className="rok-gate-error" data-testid="gate-error">{error}</p>}
            </div>

            <div className="rok-keypad" role="group" aria-label="Keypad PIN">
             {KEYS.map(key => (
              <button
               key={key} type="button"
               className={cx("rok-key", (key === "C" || key === "⌫") && "is-meta")}
               data-testid={`gate-key-${key}`}
               onClick={() => { pressKey(key); inputRef.current?.focus({ preventScroll: true }); }}
               aria-label={key === "C" ? "Hapus semua angka" : key === "⌫" ? "Hapus satu angka" : `Angka ${key}`}
              >
               {key}
              </button>
             ))}
            </div>

            <div className="rok-gate-actions">
             <button type="submit" className="rok-btn rok-btn-gold rok-gate-submit" data-testid="gate-submit" disabled={check !== "idle"}>
              {check === "checking" ? "Memeriksa PIN…" : "Buka Kunci"}
             </button>
             <button type="button" className="rok-btn rok-btn-ghost" onClick={() => { setPin(""); setError(""); }}>
              <RotateCcw size={14} aria-hidden="true" /> Kosongkan
             </button>
            </div>
           </form>

           <p className="rok-gate-page-foot">PIN demo: <b>8888</b></p>
          </>
         )}
        </div>
       </div>

       <div
        className="rok-gate-cover" data-testid="gate-cover" aria-hidden={coverOpen}
        onClick={() => { if (!coverOpen) openCover(); }}
       >
        <div className="rok-gate-cover-face rok-gate-cover-front">
         <div className="rok-gate-cover-frame">
          <span className="rok-gate-cover-est">Royal Oriental Kopitiam · Est. 1968</span>
          <LedgerArt className="rok-gate-crest" />
          <h2 className="rok-gate-cover-title">The Ledger</h2>
          <p className="rok-gate-cover-sub">Dapur &amp; Kasir</p>
          <span className="rok-gate-cover-rule" aria-hidden="true" />
          <span className="rok-gate-cover-meta">Catatan pesanan · meja · reservasi · laporan</span>
          <button
           type="button" className="rok-gate-open" data-testid="gate-open-btn"
           onClick={event => { event.stopPropagation(); openCover(); }}
          >
           Buka Buku <span aria-hidden="true">→</span>
          </button>
          <span className="rok-gate-cover-foot">No Pork · No Lard · 65 Menu · 16 Meja</span>
         </div>
        </div>
        <div className="rok-gate-cover-face rok-gate-cover-back">
         <div className="rok-gate-cover-back-inner">
          <span className="rok-gate-plate-kicker">Buku Besar</span>
          <p className="rok-gate-plate">Milik kasir Royal Oriental Kopitiam. Dipakai bergiliran antar-shift, dikunci setiap kali meja kasir ditinggal.</p>
          <span className="rok-gate-plate-sign">RO · 1968</span>
         </div>
        </div>
       </div>
      </div>
      <p className="rok-gate-stage-note">
       <LockKeyhole size={13} aria-hidden="true" /> Sampul terbuka dengan rotasi 3D · mode demo tanpa server
      </p>
     </div>
    </section>
   </div>
  </div>
 );
}
