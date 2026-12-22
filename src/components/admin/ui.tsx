"use client";
import {
 createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";

export function cx(...parts: Array<string | false | null | undefined>): string {
 return parts.filter(Boolean).join(" ");
}

/** Ticking clock for elapsed labels and the live date boundary. */
export function useNow(interval = 30000): number {
 const [now, setNow] = useState<number>(() => Date.now());
 useEffect(() => {
  const id = window.setInterval(() => setNow(Date.now()), interval);
  return () => window.clearInterval(id);
 }, [interval]);
 return now;
}

/* ------------------------------------------------------------------ */
/* Modal / drawer — portalled into body under a themed .rok-admin scope */
/* ------------------------------------------------------------------ */
interface ModalProps {
 open: boolean;
 onClose: () => void;
 children: ReactNode;
 variant?: "center" | "drawer";
 title?: ReactNode;
 eyebrow?: string;
 labelledBy?: string;
 className?: string;
}
export function Modal({ open, onClose, children, variant = "center", title, eyebrow, labelledBy, className }: ModalProps) {
 const { ui } = useAdmin();
 const [mounted, setMounted] = useState(false);
 useEffect(() => { setMounted(true); }, []);
 useEffect(() => {
  if (!open) return;
  const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
  window.addEventListener("keydown", onKey);
  const previous = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = previous; };
 }, [open, onClose]);
 if (!mounted) return null;
 const isDrawer = variant === "drawer";
 return createPortal(
  <AnimatePresence>
   {open && (
    <div className={cx("rok-admin", "rok-portal")} data-theme={ui.theme}>
     <motion.div
      className="rok-scrim"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
      onClick={onClose}
     />
     <motion.div
      className={cx("rok-modal-panel", isDrawer ? "rok-modal-drawer" : "rok-modal-center", className)}
      role="dialog" aria-modal="true" aria-labelledby={labelledBy}
      initial={isDrawer ? { opacity: 0.6, x: 56 } : { opacity: 0, y: 18, scale: 0.975 }}
      animate={isDrawer ? { opacity: 1, x: 0 } : { opacity: 1, y: 0, scale: 1 }}
      exit={isDrawer ? { opacity: 0, x: 48 } : { opacity: 0, y: 14, scale: 0.98 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
     >
      {title !== undefined && (
       <header className="rok-modal-head">
        <div>
         {eyebrow && <span className="rok-modal-kicker">{eyebrow}</span>}
         <h3 id={labelledBy} className="rok-modal-title">{title}</h3>
        </div>
        <button type="button" className="rok-icon-btn" onClick={onClose} aria-label="Tutup panel">
         <X size={18} />
        </button>
       </header>
      )}
      <div className="rok-modal-body">{children}</div>
     </motion.div>
    </div>
   )}
  </AnimatePresence>,
  document.body,
 );
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */
interface ToastItem { id: number; text: string; tone: "ok" | "warn" }
interface ToastApi { push: (text: string, tone?: "ok" | "warn") => void }
const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
 const [items, setItems] = useState<ToastItem[]>([]);
 const seq = useRef(0);
 const push = useCallback((text: string, tone: "ok" | "warn" = "ok") => {
  seq.current += 1;
  const id = seq.current;
  setItems(prev => [...prev.slice(-2), { id, text, tone }]);
  window.setTimeout(() => setItems(prev => prev.filter(t => t.id !== id)), 3400);
 }, []);
 return (
  <ToastContext.Provider value={{ push }}>
   {children}
   <div className="rok-toasts" role="status" aria-live="polite">
    <AnimatePresence>
     {items.map(t => (
      <motion.div
       key={t.id} className={cx("rok-toast", t.tone === "warn" && "is-warn")}
       initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }}
       transition={{ duration: 0.22 }}
      >
       {t.text}
      </motion.div>
     ))}
    </AnimatePresence>
   </div>
  </ToastContext.Provider>
 );
}
export function useToast(): ToastApi {
 const ctx = useContext(ToastContext);
 if (!ctx) throw new Error("ToastProvider wajib membungkus workspace admin");
 return ctx;
}

/* ------------------------------------------------------------------ */
/* Small controls                                                      */
/* ------------------------------------------------------------------ */
export function Switch({ checked, onChange, label, disabled }: {
 checked: boolean; onChange: () => void; label: string; disabled?: boolean;
}) {
 return (
  <button
   type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
   className={cx("rok-switch", checked && "is-on")} onClick={onChange}
  >
   <span className="rok-switch-knob" aria-hidden="true" />
  </button>
 );
}

export function QtyStepper({ qty, onDec, onInc, label, min = 0, max = 99 }: {
 qty: number; onDec: () => void; onInc: () => void; label: string; min?: number; max?: number;
}) {
 return (
  <span className="rok-stepper">
   <button type="button" onClick={onDec} disabled={qty <= min} aria-label={`Kurangi ${label}`}><span aria-hidden="true">−</span></button>
   <b aria-live="polite">{qty}</b>
   <button type="button" onClick={onInc} disabled={qty >= max} aria-label={`Tambah ${label}`}><span aria-hidden="true">+</span></button>
  </span>
 );
}

export function Pill({ tone = "neutral", children }: { tone?: "neutral" | "gold" | "crimson" | "muted"; children: ReactNode }) {
 return <span className={cx("rok-pill", `rok-pill-${tone}`)}>{children}</span>;
}
