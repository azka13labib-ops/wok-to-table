"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
 ChartNoAxesCombined, ChevronDown, ExternalLink, LockKeyhole, Moon, Plus, RotateCcw, Sun,
} from "lucide-react";
import { LayoutDashboard, ReceiptText, BookOpen, CalendarDays } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import type { AdminTab, AdminUIState } from "@/types/admin";
import { activeOrders, clockOfIso, computeOverview, indexMenu } from "@/lib/adminMetrics";
import LedgerArt from "./LedgerArt";
import LedgerPasscodeGate from "./LedgerPasscodeGate";
import GlassOverview from "./GlassOverview";
import Operations from "./Operations";
import MenuEditor from "./MenuEditor";
import Reservations from "./Reservations";
import SalesLedger, { ZReportPrint } from "./SalesLedger";
import { ToastProvider, useNow, useToast } from "./ui";

type Tab = AdminUIState["tab"];
const TABS: Array<{ id: Tab; label: string; Icon: typeof LayoutDashboard }> = [
 { id: "overview", label: "Ringkasan", Icon: LayoutDashboard },
 { id: "floor", label: "Meja & Struk", Icon: ReceiptText },
 { id: "menu", label: "Buku Menu", Icon: BookOpen },
 { id: "reservations", label: "Reservasi", Icon: CalendarDays },
 { id: "ledger", label: "Laporan", Icon: ChartNoAxesCombined },
];

function Workspace({ lock }: { lock: () => void }) {
 const { state, ui, setUi, reset } = useAdmin();
 const { push } = useToast();
 const now = useNow(30000);
 const [settingsOpen, setSettingsOpen] = useState(false);
 const [confirmReset, setConfirmReset] = useState(false);
 const [resetting, setResetting] = useState(false);
 const [openNew, setOpenNew] = useState(0);
 const [focusOrder, setFocusOrder] = useState("");
 const syncRef = useRef<HTMLDivElement>(null);

 useEffect(() => {
  if (!settingsOpen) return;
  const onPointer = (event: MouseEvent) => {
   if (syncRef.current && !syncRef.current.contains(event.target as Node)) {
    setSettingsOpen(false);
    setConfirmReset(false);
   }
  };
  const onKey = (event: KeyboardEvent) => {
   if (event.key === "Escape") { setSettingsOpen(false); setConfirmReset(false); }
  };
  window.addEventListener("mousedown", onPointer);
  window.addEventListener("keydown", onKey);
  return () => { window.removeEventListener("mousedown", onPointer); window.removeEventListener("keydown", onKey); };
 }, [settingsOpen]);

 if (!state) {
  return (
   <div className="rok-boot" role="status" aria-live="polite">
    <div className="rok-boot-card">
     <LedgerArt className="rok-boot-crest" />
     <span>Royal Oriental · Dapur &amp; Kasir</span>
     <strong>Menyiapkan buku kasir…</strong>
     <i aria-hidden="true" />
    </div>
   </div>
  );
 }

 const index = indexMenu(state.menu);
 const overview = computeOverview(state, now, index);
 const activeCount = activeOrders(state).length;
 const clock = clockOfIso(new Date(now).toISOString());

 const go = (tab: Tab) => {
  setUi({ ...ui, tab });
  setSettingsOpen(false);
  setConfirmReset(false);
  if (tab !== "floor") setFocusOrder("");
  if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
 };
 const createOrder = () => {
  setUi({ ...ui, tab: "floor" });
  setOpenNew(value => value + 1);
  setSettingsOpen(false);
  if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
 };
 const openOrderInFloor = (orderId: string) => {
  setFocusOrder(orderId);
  setUi({ ...ui, tab: "floor" });
  if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
 };
 const handleReset = async () => {
  if (resetting) return;
  setResetting(true);
  try {
   await reset();
   push("Data demo dikembalikan ke kondisi awal");
   setConfirmReset(false);
   setSettingsOpen(false);
  } finally {
   setResetting(false);
  }
 };
 const handleLock = () => {
  setSettingsOpen(false);
  setConfirmReset(false);
  lock();
 };

 const ribbon = [
  "Royal Oriental Kopitiam", "No Pork · No Lard", `Wok 400°C · ${overview.station.Wok} aktif`,
  `Steam 98°C · ${overview.station.Steamer} aktif`, "65 menu tersinkron", `Meja terisi ${overview.tables.occupied}/16`,
  `Reservasi hari ini ${overview.reservations.total}`, "Jam buka 10:00–22:00",
 ];

 return (
  <>
   <div className="rok-workspace" data-theme={ui.theme} data-tab={ui.tab}>
    <header className="rok-topbar">
     <div className="rok-topbar-inner">
      <a className="rok-brand" href="/" target="_blank" rel="noreferrer" aria-label="Royal Oriental Kopitiam — buka web tamu di tab baru">
       <span className="rok-brand-mark" aria-hidden="true">RO</span>
       <span className="rok-brand-text"><strong>Royal Oriental</strong><em>Dapur &amp; Kasir</em></span>
      </a>

      <nav className="rok-tabs" aria-label="Navigasi Dapur & Kasir">
       {TABS.map(({ id, label, Icon }) => {
        const active = ui.tab === id;
        return (
         <button
          key={id} type="button" className={`rok-tab${active ? " is-active" : ""}`}
          onClick={() => go(id)} aria-current={active ? "page" : undefined}
         >
          {active && (
           <motion.span
            className="rok-tab-pill" layoutId="rok-tab-pill"
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
           />
          )}
          <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
          <span className="rok-tab-label">{label}</span>
          {id === "floor" && activeCount > 0 && <span className="rok-tab-badge">{activeCount}</span>}
         </button>
        );
       })}
      </nav>

      <div className="rok-tools">
       <div className="rok-sync-wrap" ref={syncRef}>
        <button
         type="button" className={`rok-sync-btn${settingsOpen ? " is-open" : ""}`}
         onClick={() => { setSettingsOpen(open => !open); setConfirmReset(false); }}
         aria-expanded={settingsOpen} aria-haspopup="menu"
        >
         <i className="rok-sync-dot" aria-hidden="true" />
         <span className="rok-sync-label">Sync Kasir</span>
         <ChevronDown size={13} aria-hidden="true" className="rok-sync-chev" />
        </button>
        <AnimatePresence>
         {settingsOpen && (
          <motion.div
           className="rok-pop" role="menu" aria-label="Pengaturan Sync Kasir"
           initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
           exit={{ opacity: 0, y: -4, scale: 0.985 }} transition={{ duration: 0.16 }}
          >
           <div className="rok-pop-head">
            <span>Status sinkron</span>
            <b><i aria-hidden="true" /> Lokal · {clock} WIB</b>
           </div>
           <div className="rok-pop-block">
            <span className="rok-pop-label">Tema ruang</span>
            <div className="rok-theme-toggle" role="group" aria-label="Pilih tema admin">
             <button
              type="button" className={ui.theme === "night" ? "is-on" : ""}
              onClick={() => setUi({ ...ui, theme: "night" })} aria-pressed={ui.theme === "night"}
             ><Moon size={13} aria-hidden="true" /> Crimson Malam</button>
             <button
              type="button" className={ui.theme === "light" ? "is-on" : ""}
              onClick={() => setUi({ ...ui, theme: "light" })} aria-pressed={ui.theme === "light"}
             ><Sun size={13} aria-hidden="true" /> Krem Pagi</button>
            </div>
           </div>
           <div className="rok-pop-rule" aria-hidden="true" />
           {confirmReset ? (
            <div className="rok-pop-confirm" role="group" aria-label="Konfirmasi reset data demo">
             <p>Kembalikan menu, meja, reservasi, dan laporan ke data demo awal?</p>
             <div>
              <button type="button" className="rok-btn rok-btn-gold rok-btn-sm" onClick={() => void handleReset()} disabled={resetting}>
               {resetting ? "Mereset…" : "Ya, reset"}
              </button>
              <button type="button" className="rok-btn rok-btn-ghost-dark rok-btn-sm" onClick={() => setConfirmReset(false)}>Batal</button>
             </div>
            </div>
           ) : (
            <button type="button" className="rok-pop-item" role="menuitem" onClick={() => setConfirmReset(true)}>
             <RotateCcw size={15} aria-hidden="true" />
             <span><b>Reset Data Demo</b><small>65 menu · 16 meja · 30 hari</small></span>
            </button>
           )}
           <button type="button" className="rok-pop-item" role="menuitem" onClick={handleLock}>
            <LockKeyhole size={15} aria-hidden="true" />
            <span><b>Kunci Layar</b><small>Kembali ke sampul The Ledger</small></span>
           </button>
          </motion.div>
         )}
        </AnimatePresence>
       </div>

       <a className="rok-guest-link" href="/" target="_blank" rel="noreferrer">
        <span>Web Tamu</span><ExternalLink size={14} aria-hidden="true" />
       </a>
       <button type="button" className="rok-new-order" onClick={createOrder}>
        <Plus size={15} strokeWidth={2.8} aria-hidden="true" /><span>Order Baru</span>
       </button>
      </div>
     </div>
    </header>

    <div className="rok-ribbon" aria-label="Informasi dapur dan kasir">
     <div className="rok-ribbon-track">
      {[0, 1].map(copy => (
       <div className="rok-ribbon-group" key={copy} aria-hidden={copy === 1}>
        {ribbon.map((text, i) => (
         <span key={i}><i aria-hidden="true">✦</i>{text}</span>
        ))}
       </div>
      ))}
     </div>
    </div>

    <main className="rok-main">
     <AnimatePresence mode="wait" initial={false}>
      <motion.div
       key={ui.tab} className="rok-page"
       initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
       transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
       {ui.tab === "overview" && (
        <GlassOverview goOrders={openOrderInFloor} goFloor={() => go("floor")} goBooking={() => go("reservations")} now={now} />
       )}
       {ui.tab === "floor" && (
        <Operations openNew={openNew} focusOrder={focusOrder} onFocusConsumed={() => setFocusOrder("")} now={now} />
       )}
       {ui.tab === "menu" && <MenuEditor />}
       {ui.tab === "reservations" && <Reservations now={now} />}
       {ui.tab === "ledger" && <SalesLedger now={now} />}
      </motion.div>
     </AnimatePresence>
    </main>
   </div>
   <ZReportPrint state={state} now={now} />
  </>
 );
}

export default function AdminShell() {
 return (
  <MotionConfig reducedMotion="user">
   <LedgerPasscodeGate>
    {({ lock }) => (
     <ToastProvider>
      <Workspace lock={lock} />
     </ToastProvider>
    )}
   </LedgerPasscodeGate>
  </MotionConfig>
 );
}
