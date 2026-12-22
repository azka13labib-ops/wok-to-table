import { formatRp } from "@/lib/format";
import { formatDateLong, localDateKey, orderStation, orderSummary, type MenuIndex } from "@/lib/adminMetrics";
import type { AdminOrder } from "@/types/admin";

function esc(value: string): string {
 return value.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] ?? ch));
}

/** Builds the 80mm thermal receipt markup printed through a hidden iframe. */
export function buildThermalReceiptHtml(order: AdminOrder, index: MenuIndex, now: Date): string {
 const summary = orderSummary(order, index);
 const station = orderStation(order, index);
 const date = new Date(order.createdAt);
 const rows = summary.lines.map(l => (
  `<tr><td colspan="2" class="item">${esc(l.name)}</td></tr>` +
  `<tr><td class="qty">${l.qty} x ${formatRp(l.price)}</td><td class="amt">${formatRp(l.line)}</td></tr>`
 )).join("");
 const meta = [
  `No. ${esc(order.id)}`,
  `${formatDateLong(localDateKey(date), false)} · ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")} WIB`,
  `${esc(order.source)}${order.tableId ? ` · Meja ${esc(order.tableId)}` : ""} · ${esc(order.guest)}`,
 ].map(line => `<div class="meta">${line}</div>`).join("");
 return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Struk ${esc(order.id)}</title>
<style>
@page{size:80mm auto;margin:3mm}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff;color:#1E100B}
body{width:74mm;font-family:'JetBrains Mono','Courier New',monospace;font-size:10.5px;line-height:1.5}
.brand{text-align:center;font-weight:700;letter-spacing:.14em;font-size:12px;margin-top:2mm}
.sub{text-align:center;font-size:9px;letter-spacing:.08em;margin-bottom:2.5mm}
.rule{border-top:1px dashed #1E100B;margin:2mm 0}
.meta{font-size:9.5px}
table{width:100%;border-collapse:collapse}
td{padding:0;vertical-align:top}
.item{font-weight:600;padding-top:1.4mm}
.qty{font-size:9.5px}
.amt{text-align:right;white-space:nowrap}
.tot td{padding-top:.8mm;font-size:10px}
.grand td{padding-top:1.6mm;font-weight:700;font-size:12px;border-top:1px solid #1E100B}
.foot{text-align:center;font-size:9px;margin-top:2.5mm;line-height:1.6}
.thanks{text-align:center;font-weight:700;letter-spacing:.08em;margin-top:2mm;font-size:10px}
</style></head><body>
<div class="brand">ROYAL ORIENTAL KOPITIAM</div>
<div class="sub">DAPUR &amp; KASIR · EST. 1968 · NO PORK · NO LARD</div>
<div class="rule"></div>
${meta}
<div class="meta">Stasiun: ${esc(station)} · Bayar: ${esc(order.payment)}</div>
<div class="rule"></div>
<table>${rows}</table>
<div class="rule"></div>
<table>
<tr class="tot"><td>SUBTOTAL</td><td class="amt">${formatRp(summary.subtotal)}</td></tr>
<tr class="tot"><td>PB1 (10%)</td><td class="amt">${formatRp(summary.pb1)}</td></tr>
<tr class="tot"><td>SERVICE (5%)</td><td class="amt">${formatRp(summary.service)}</td></tr>
<tr class="grand"><td>TOTAL</td><td class="amt">${formatRp(summary.grandTotal)}</td></tr>
</table>
<div class="rule"></div>
<div class="foot">Dicetak ${esc(localDateKey(now))} · ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} · Kasir 01</div>
<div class="thanks">TERIMA KASIH · SELAMAT MENIKMATI</div>
</body></html>`;
}

/** Prints the receipt through an isolated hidden iframe so admin layout and print styles stay untouched. */
export function printThermalReceipt(order: AdminOrder, index: MenuIndex): void {
 if (typeof document === "undefined") return;
 const html = buildThermalReceiptHtml(order, index, new Date());
 const frame = document.createElement("iframe");
 frame.setAttribute("aria-hidden", "true");
 frame.setAttribute("tabindex", "-1");
 frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
 document.body.appendChild(frame);
 const doc = frame.contentWindow?.document;
 if (!doc) { frame.remove(); return; }
 doc.open();
 doc.write(html);
 doc.close();
 const win = frame.contentWindow;
 const cleanup = () => window.setTimeout(() => frame.remove(), 400);
 window.setTimeout(() => {
  try {
   win?.focus();
   win?.print();
  } catch {
   /* iframe printing can be blocked by embedded browsers — the caller already surfaced a toast */
  }
  cleanup();
 }, 80);
}

/** Z-Report lives in the admin DOM (see .rok-zprint) and is revealed by @media print while .rok-printing is set. */
export function printZReport(): void {
 if (typeof document === "undefined") return;
 const root = document.querySelector<HTMLElement>(".rok-admin");
 if (!root) return;
 const cleanup = () => {
  root.classList.remove("rok-printing");
  window.removeEventListener("afterprint", cleanup);
 };
 root.classList.add("rok-printing");
 window.addEventListener("afterprint", cleanup);
 window.setTimeout(() => {
  try {
   window.print();
  } finally {
   window.setTimeout(cleanup, 1200);
  }
 }, 60);
}
