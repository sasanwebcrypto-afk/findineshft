import type { Order, Organization, Outlet } from "@/types/dineos";

export function generateInvoiceNumber(orderNumber: string, isoDate?: string): string {
  const dt = isoDate ? new Date(isoDate) : new Date();
  const y = Number.isNaN(dt.getTime()) ? new Date().getFullYear() : dt.getFullYear();
  const m = String((Number.isNaN(dt.getTime()) ? new Date().getMonth() : dt.getMonth()) + 1).padStart(2, "0");
  const d = String(Number.isNaN(dt.getTime()) ? new Date().getDate() : dt.getDate()).padStart(2, "0");
  const suffix = (orderNumber || "100").replace(/[^A-Za-z0-9]/g, "").slice(-6) || "100";
  return `INV-${y}${m}${d}-${suffix}`;
}

export function getInvoiceNumber(order: Order): string {
  return order.invoice_number || generateInvoiceNumber(order.order_number, order.created_at);
}

function esc(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtMoney(n: number): string {
  return `₹${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildInvoiceHtml(order: Order, org: Organization, outlet: Outlet): string {
  const invNo = getInvoiceNumber(order);
  const dt = new Date(order.created_at);
  const dateStr = Number.isNaN(dt.getTime())
    ? new Date().toLocaleString("en-IN")
    : dt.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

  const gstTotal = Number(order.cgst_amount || 0) + Number(order.sgst_amount || 0) + Number(order.igst_amount || 0);
  const gstin = outlet.gstin || org.gstin || "";
  const isPaid = order.payment_status === "paid";
  const channelLabel =
    order.source === "qr"
      ? `QR Self-Order · ${order.table_number ? `Table ${order.table_number}` : "Takeaway"}`
      : order.table_number
      ? `Dine-In · Table ${order.table_number}`
      : order.order_type.replace("_", " ").toUpperCase();

  const itemRows = order.items
    .map((it, idx) => {
      const unitRate = it.unit_price || (it.quantity > 0 ? it.total_price / it.quantity : 0);
      const mods = [
        it.variant_name ? `Variant: ${it.variant_name}` : "",
        it.addons?.length ? `Add-ons: ${it.addons.map((a) => a.name).join(", ")}` : "",
        it.special_instructions ? `Note: ${it.special_instructions}` : "",
      ]
        .filter(Boolean)
        .join(" · ");

      return `
        <tr>
          <td class="c-num">${idx + 1}</td>
          <td class="c-item">
            <div class="i-name">${esc(it.name)}</div>
            ${mods ? `<div class="i-sub">${esc(mods)}</div>` : ""}
          </td>
          <td class="c-qty">${it.quantity}</td>
          <td class="c-amt">${fmtMoney(unitRate)}</td>
          <td class="c-amt bold">${fmtMoney(it.total_price)}</td>
        </tr>
      `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(invNo)} — ${esc(org.name)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: #f8f9f5;
      color: #24342a;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 720px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #e9ede7;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 12px 32px rgba(30, 41, 59, 0.08);
    }
    .top-bar {
      height: 6px;
      background: linear-gradient(90deg, #246c4f, #2c7957);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      padding: 28px 32px 22px;
      border-bottom: 1px solid #e9ede7;
    }
    .brand h1 {
      margin: 0 0 4px;
      font-size: 22px;
      font-weight: 800;
      color: #24342a;
    }
    .brand p {
      margin: 2px 0;
      font-size: 12px;
      color: #6f7b72;
      line-height: 1.5;
    }
    .inv-meta {
      text-align: right;
    }
    .inv-tag {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 6px;
      background: #eaf3ec;
      color: #246c4f;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.8px;
    }
    .inv-no {
      margin-top: 8px;
      font-size: 16px;
      font-weight: 800;
      color: #24342a;
    }
    .inv-date {
      margin-top: 2px;
      font-size: 12px;
      color: #6f7b72;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
      padding: 18px 32px;
      background: #f8f9f5;
      border-bottom: 1px solid #e9ede7;
      font-size: 12px;
    }
    .info-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.7px;
      text-transform: uppercase;
      color: #6f7b72;
      margin-bottom: 4px;
    }
    .info-val {
      font-weight: 700;
      color: #24342a;
    }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .badge-paid { background: #edf6ef; color: #2c7957; }
    .badge-pending { background: #fff4e9; color: #b77a42; }
    table {
      width: 100%;
      border-collapse: collapse;
      padding: 0 32px;
    }
    .table-wrap {
      padding: 16px 32px 8px;
    }
    thead th {
      text-align: left;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.7px;
      text-transform: uppercase;
      color: #6f7b72;
      padding: 10px 8px;
      border-bottom: 1.5px solid #e9ede7;
    }
    tbody td {
      padding: 12px 8px;
      border-bottom: 1px solid #f0f2ee;
      font-size: 13px;
      vertical-align: top;
    }
    .c-num { width: 34px; color: #6f7b72; }
    .c-qty { width: 64px; text-align: center; font-weight: 700; }
    .c-amt { width: 110px; text-align: right; font-variant-numeric: tabular-nums; }
    th.c-qty { text-align: center; }
    th.c-amt { text-align: right; }
    .i-name { font-weight: 700; color: #24342a; }
    .i-sub { font-size: 11px; color: #6f7b72; margin-top: 2px; }
    .bold { font-weight: 700; }
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      padding: 14px 32px 26px;
    }
    .totals {
      width: 280px;
      font-size: 13px;
    }
    .t-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      color: #59665c;
    }
    .t-row strong { color: #24342a; }
    .t-grand {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 8px;
      padding-top: 10px;
      border-top: 2px solid #e9ede7;
      font-size: 16px;
      font-weight: 800;
      color: #246c4f;
    }
    .foot {
      padding: 16px 32px;
      background: #f8f9f5;
      border-top: 1px solid #e9ede7;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: #6f7b72;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: 0; box-shadow: none; border-radius: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top-bar"></div>
    <div class="header">
      <div class="brand">
        <h1>${esc(org.name)}</h1>
        <p>${esc(outlet.name)} · ${esc(outlet.address || outlet.city)}</p>
        ${outlet.phone ? `<p>Phone: ${esc(outlet.phone)}</p>` : ""}
        ${gstin ? `<p>GSTIN: <strong>${esc(gstin)}</strong></p>` : ""}
        ${org.fssai_license ? `<p>FSSAI: ${esc(org.fssai_license)}</p>` : ""}
      </div>
      <div class="inv-meta">
        <span class="inv-tag">TAX INVOICE</span>
        <div class="inv-no">${esc(invNo)}</div>
        <div class="inv-date">Order #${esc(order.order_number)}</div>
        <div class="inv-date">${esc(dateStr)}</div>
      </div>
    </div>

    <div class="info-grid">
      <div>
        <div class="info-label">Billed To</div>
        <div class="info-val">${esc(order.customer_name || "Walk-in Guest")}</div>
      </div>
      <div>
        <div class="info-label">Order Channel</div>
        <div class="info-val">${esc(channelLabel)}</div>
      </div>
      <div>
        <div class="info-label">Payment</div>
        <div>
          <span class="badge ${isPaid ? "badge-paid" : "badge-pending"}">
            ${isPaid ? `PAID · ${esc((order.payment_method || "cash").toUpperCase())}` : "PAYMENT PENDING"}
          </span>
        </div>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th class="c-num">#</th>
            <th>Item Description</th>
            <th class="c-qty">Qty</th>
            <th class="c-amt">Rate</th>
            <th class="c-amt">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>
    </div>

    <div class="totals-wrap">
      <div class="totals">
        <div class="t-row"><span>Subtotal</span><strong>${fmtMoney(order.subtotal)}</strong></div>
        ${
          Number(order.discount_amount || 0) > 0
            ? `<div class="t-row"><span>Discount${order.coupon_code ? ` (${esc(order.coupon_code)})` : ""}</span><strong>-${fmtMoney(order.discount_amount)}</strong></div>`
            : ""
        }
        ${Number(order.cgst_amount || 0) > 0 ? `<div class="t-row"><span>CGST (${outlet.cgst_rate || 2.5}%)</span><strong>${fmtMoney(order.cgst_amount)}</strong></div>` : ""}
        ${Number(order.sgst_amount || 0) > 0 ? `<div class="t-row"><span>SGST (${outlet.sgst_rate || 2.5}%)</span><strong>${fmtMoney(order.sgst_amount)}</strong></div>` : ""}
        ${Number(order.igst_amount || 0) > 0 ? `<div class="t-row"><span>IGST</span><strong>${fmtMoney(order.igst_amount)}</strong></div>` : ""}
        ${gstTotal === 0 ? `<div class="t-row"><span>Taxes (GST)</span><strong>${fmtMoney(0)}</strong></div>` : ""}
        <div class="t-grand">
          <span>Grand Total</span>
          <span>${fmtMoney(order.total_amount)}</span>
        </div>
      </div>
    </div>

    <div class="foot">
      <span>Thank you for dining with ${esc(org.name)}!</span>
      <span>Powered by Findine POS · ${esc(org.tenant_code)}</span>
    </div>
  </div>
</body>
</html>`;
}

export function printOrderInvoice(order: Order, org: Organization, outlet: Outlet): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const html = buildInvoiceHtml(order, org, outlet);

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 500);
  };

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.addEventListener("afterprint", cleanup, { once: true });
      iframe.contentWindow?.print();
    } catch {
      cleanup();
    }
    setTimeout(cleanup, 15000);
  }, 120);
}

function encodeJpegAsPdf(jpegBytes: Uint8Array, widthPx: number, heightPx: number): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    parts.push(b);
    cursor += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    cursor += b.length;
  };

  const pageW = 595.28;
  const pageH = 841.89;
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  offsets.push(cursor);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  offsets.push(cursor);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 ${pageW} ${pageH}] /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  offsets.push(cursor);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefPos = cursor;
  pushStr(`xref\n0 ${offsets.length + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`
  );

  const out = new Uint8Array(cursor);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

export function downloadOrderInvoice(order: Order, org: Organization, outlet: Outlet): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const invNo = getInvoiceNumber(order);
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Canvas & outer sheet
  ctx.fillStyle = "#f8f9f5";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(56, 56, W - 112, H - 112);
  ctx.strokeStyle = "#e9ede7";
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  // Top accent strip
  ctx.fillStyle = "#246c4f";
  ctx.fillRect(56, 56, W - 112, 14);

  // Header left (restaurant)
  ctx.fillStyle = "#24342a";
  ctx.font = "bold 40px sans-serif";
  ctx.fillText(org.name || "Findine Restaurant", 104, 148);

  ctx.fillStyle = "#6f7b72";
  ctx.font = "22px sans-serif";
  ctx.fillText(`${outlet.name} · ${outlet.address || outlet.city}`, 104, 188);
  let metaY = 220;
  if (outlet.phone) {
    ctx.fillText(`Phone: ${outlet.phone}`, 104, metaY);
    metaY += 30;
  }
  const gstin = outlet.gstin || org.gstin || "";
  if (gstin) {
    ctx.fillText(`GSTIN: ${gstin}`, 104, metaY);
  }

  // Header right (Invoice meta)
  ctx.textAlign = "right";
  ctx.fillStyle = "#eaf3ec";
  ctx.fillRect(W - 310, 108, 206, 40);
  ctx.fillStyle = "#246c4f";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("TAX INVOICE", W - 124, 135);

  ctx.fillStyle = "#24342a";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(invNo, W - 104, 190);

  ctx.fillStyle = "#6f7b72";
  ctx.font = "21px sans-serif";
  ctx.fillText(`Order #${order.order_number}`, W - 104, 224);
  const dt = new Date(order.created_at);
  const dateStr = Number.isNaN(dt.getTime()) ? "" : dt.toLocaleString("en-IN");
  ctx.fillText(dateStr, W - 104, 254);
  ctx.textAlign = "left";

  // Info strip
  ctx.fillStyle = "#f8f9f5";
  ctx.fillRect(58, 290, W - 116, 104);
  ctx.strokeStyle = "#e9ede7";
  ctx.beginPath();
  ctx.moveTo(58, 290);
  ctx.lineTo(W - 58, 290);
  ctx.moveTo(58, 394);
  ctx.lineTo(W - 58, 394);
  ctx.stroke();

  ctx.fillStyle = "#6f7b72";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText("BILLED TO", 104, 326);
  ctx.fillText("ORDER CHANNEL", 480, 326);
  ctx.fillText("PAYMENT STATUS", 880, 326);

  ctx.fillStyle = "#24342a";
  ctx.font = "bold 23px sans-serif";
  ctx.fillText((order.customer_name || "Walk-in Guest").slice(0, 26), 104, 362);
  const channelLabel =
    order.source === "qr"
      ? `QR · ${order.table_number ? `Table ${order.table_number}` : "Takeaway"}`
      : order.table_number
      ? `Dine-In · Table ${order.table_number}`
      : order.order_type.replace("_", " ").toUpperCase();
  ctx.fillText(channelLabel, 480, 362);

  const isPaid = order.payment_status === "paid";
  ctx.fillStyle = isPaid ? "#2c7957" : "#b77a42";
  ctx.fillText(
    isPaid ? `PAID (${(order.payment_method || "cash").toUpperCase()})` : "PAYMENT PENDING",
    880,
    362
  );

  // Table Header
  let y = 456;
  ctx.fillStyle = "#6f7b72";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("#", 104, y);
  ctx.fillText("ITEM DESCRIPTION", 164, y);
  ctx.textAlign = "center";
  ctx.fillText("QTY", 760, y);
  ctx.textAlign = "right";
  ctx.fillText("RATE", 940, y);
  ctx.fillText("AMOUNT", W - 104, y);
  ctx.textAlign = "left";

  y += 18;
  ctx.strokeStyle = "#d8dfd6";
  ctx.beginPath();
  ctx.moveTo(104, y);
  ctx.lineTo(W - 104, y);
  ctx.stroke();

  y += 42;
  const maxItems = Math.min(order.items.length, 16);
  const rowStep = order.items.length > 10 ? 52 : 64;
  for (let i = 0; i < maxItems; i++) {
    const it = order.items[i];
    const unitRate = it.unit_price || (it.quantity > 0 ? it.total_price / it.quantity : 0);

    ctx.fillStyle = "#6f7b72";
    ctx.font = "21px sans-serif";
    ctx.fillText(String(i + 1), 104, y);

    ctx.fillStyle = "#24342a";
    ctx.font = "bold 23px sans-serif";
    ctx.fillText(it.name.slice(0, 38), 164, y);

    ctx.textAlign = "center";
    ctx.fillText(String(it.quantity), 760, y);

    ctx.textAlign = "right";
    ctx.font = "22px sans-serif";
    ctx.fillText(fmtMoney(unitRate), 940, y);
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(fmtMoney(it.total_price), W - 104, y);
    ctx.textAlign = "left";

    ctx.strokeStyle = "#f0f2ee";
    ctx.beginPath();
    ctx.moveTo(104, y + 20);
    ctx.lineTo(W - 104, y + 20);
    ctx.stroke();

    y += rowStep;
  }

  if (order.items.length > maxItems) {
    ctx.fillStyle = "#6f7b72";
    ctx.font = "italic 20px sans-serif";
    ctx.fillText(`+ ${order.items.length - maxItems} more item(s)`, 164, y);
    y += 40;
  }

  // Totals block
  const totY = Math.max(y + 24, 1340);
  const xLabel = 740;
  ctx.font = "23px sans-serif";
  let curY = totY;

  const drawTotalRow = (label: string, val: string) => {
    ctx.fillStyle = "#59665c";
    ctx.textAlign = "left";
    ctx.fillText(label, xLabel, curY);
    ctx.fillStyle = "#24342a";
    ctx.textAlign = "right";
    ctx.fillText(val, W - 104, curY);
    curY += 38;
  };

  drawTotalRow("Subtotal", fmtMoney(order.subtotal));
  if (Number(order.discount_amount || 0) > 0) {
    drawTotalRow("Discount", `-${fmtMoney(order.discount_amount)}`);
  }
  const gstSum =
    Number(order.cgst_amount || 0) +
    Number(order.sgst_amount || 0) +
    Number(order.igst_amount || 0);
  drawTotalRow("Taxes (GST)", fmtMoney(gstSum));

  ctx.strokeStyle = "#d8dfd6";
  ctx.beginPath();
  ctx.moveTo(xLabel, curY - 12);
  ctx.lineTo(W - 104, curY - 12);
  ctx.stroke();
  curY += 26;

  ctx.fillStyle = "#246c4f";
  ctx.font = "bold 32px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Grand Total", xLabel, curY);
  ctx.textAlign = "right";
  ctx.fillText(fmtMoney(order.total_amount), W - 104, curY);
  ctx.textAlign = "left";

  // Footer
  ctx.fillStyle = "#f8f9f5";
  ctx.fillRect(58, H - 140, W - 116, 82);
  ctx.fillStyle = "#6f7b72";
  ctx.font = "21px sans-serif";
  ctx.fillText(`Thank you for dining with ${org.name}!`, 104, H - 90);
  ctx.textAlign = "right";
  ctx.fillText(`Powered by Findine POS · ${org.tenant_code}`, W - 104, H - 90);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
  const b64 = dataUrl.split(",")[1] || "";
  const binStr = atob(b64);
  const jpegBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    jpegBytes[i] = binStr.charCodeAt(i);
  }

  const pdfBytes = encodeJpegAsPdf(jpegBytes, W, H);
  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Findine-Invoice-${invNo}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
