"use client";

import React, { useState, useSyncExternalStore } from "react";
import { ArrowRightLeft, Check, Download, Plus, Printer, Users, Wallet, X } from "lucide-react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { useDineos } from "@/lib/store";
import { formatINR } from "@/lib/utils";
import { findActiveBillForTable, findActiveSessionForTable, toPaise } from "@/lib/billingEngine";
import { downloadConsolidatedBill } from "@/lib/invoice";
import type { DiningTable, PaymentMethod, TableBill, TableSession, TableStatus } from "@/types/dineos";

const emptySubscribe = () => () => {};

export default function TablesPage() {
  const {
    org,
    activeOutlet,
    branchTables: tables,
    branchOrders: orders,
    branchTableSessions: tableSessions,
    branchTableBills: tableBills,
    addTable,
    updateTableStatus,
    recordBillPayment,
    closeTableSession,
    transferTableSession,
  } = useDineos();
  const [tableNum, setTableNum] = useState("");
  const [floorName, setFloorName] = useState("Main Floor");
  const [capacity, setCapacity] = useState("4");
  const [downloadedId, setDownloadedId] = useState<string | null>(null);
  const [settleModal, setSettleModal] = useState<{
    table: DiningTable;
    session: TableSession;
    bill: TableBill;
  } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("upi");
  const [transferTarget, setTransferTarget] = useState<{
    table: DiningTable;
    session: TableSession;
  } | null>(null);
  const [transferToId, setTransferToId] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "https://findine-two.vercel.app"
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNum.trim()) return;
    addTable(tableNum.trim(), floorName.trim() || "Main Floor", Number(capacity) || 4);
    setTableNum("");
  };

  const handleDownloadQr = (table: DiningTable) => {
    const sourceCanvas = document.getElementById(
      `table-qr-canvas-${table.id}`
    ) as HTMLCanvasElement | null;
    if (!sourceCanvas) return;

    const slugPart = (org?.name || "findine")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const tablePart = table.table_number
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const filename = `${slugPart || "findine"}-table-${tablePart || table.id}-qr.png`;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = 760;
    exportCanvas.height = 940;
    const ctx = exportCanvas.getContext("2d");

    let dataUrl = "";
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

      ctx.strokeStyle = "#e3e7df";
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, exportCanvas.width - 48, exportCanvas.height - 48);

      ctx.textAlign = "center";
      ctx.fillStyle = "#24342a";
      ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
      ctx.fillText((org?.name || "Findine").slice(0, 28), exportCanvas.width / 2, 98);

      ctx.fillStyle = "#176B50";
      ctx.font = "bold 46px system-ui, -apple-system, sans-serif";
      ctx.fillText(`Table ${table.table_number}`, exportCanvas.width / 2, 162);

      ctx.fillStyle = "#6f7b72";
      ctx.font = "500 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${table.floor_name} • ${table.capacity} seats`,
        exportCanvas.width / 2,
        202
      );

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sourceCanvas, 120, 240, 520, 520);

      ctx.fillStyle = "#24342a";
      ctx.font = "600 26px system-ui, -apple-system, sans-serif";
      ctx.fillText("Scan to View Menu & Order", exportCanvas.width / 2, 816);

      ctx.fillStyle = "#6f7b72";
      ctx.font = "500 18px system-ui, -apple-system, sans-serif";
      ctx.fillText("Powered by Findine", exportCanvas.width / 2, 862);

      dataUrl = exportCanvas.toDataURL("image/png");
    } else {
      dataUrl = sourceCanvas.toDataURL("image/png");
    }

    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadedId(table.id);
    setTimeout(() => {
      setDownloadedId((prev) => (prev === table.id ? null : prev));
    }, 2000);
  };

  return (
    <div className="space-y-5">
      {/* Header & Add Table */}
      <div className="dineos-panel flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-[#24342a]">Visual Floor Planner & Table QR</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#eaf3ec] border border-[#dce9df] text-[#1f694c] text-[11px] font-bold">
              {tables.length} TABLES
            </span>
          </div>
        </div>

        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
          <input
            value={tableNum}
            onChange={(e) => setTableNum(e.target.value)}
            placeholder="Table Number"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] w-32"
          />
          <input
            value={floorName}
            onChange={(e) => setFloorName(e.target.value)}
            placeholder="Floor"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] w-28"
          />
          <input
            type="number"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="Seats"
            className="rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs text-[#202a24] w-20"
          />
          <button
            type="submit"
            className="dineos-btn dineos-btn-primary"
          >
            <Plus className="w-3.5 h-3.5" /> Add Table
          </button>
        </form>
      </div>

      {/* Table Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tables.map((t) => {
          const qrUrl = `${origin}/qr/${t.qr_token}`;
          const isSaved = downloadedId === t.id;
          const activeSes = findActiveSessionForTable(tableSessions, t.id);
          const activeBill = findActiveBillForTable(tableBills, tableSessions, t.id);
          return (
            <div
              key={t.id}
              className="dineos-panel flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-base font-bold text-[#24342a]">Table {t.table_number}</div>
                  <div className="text-xs text-[#6f7b72] flex items-center gap-2 mt-0.5">
                    <span>{t.floor_name}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" /> {t.capacity} seats
                    </span>
                  </div>
                </div>
                <select
                  value={t.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value as TableStatus;
                    if (
                      nextStatus === "available" &&
                      activeSes &&
                      activeBill &&
                      toPaise(activeBill.remaining_balance) > 0
                    ) {
                      setSettleModal({ table: t, session: activeSes, bill: activeBill });
                      setPayAmount(String(activeBill.remaining_balance));
                      setActionMsg("Settle or explicitly close active bill before freeing this table.");
                      return;
                    }
                    updateTableStatus(t.id, nextStatus);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase border ${
                    t.status === "available"
                      ? "bg-[#edf6ef] border-[#dce9df] text-[#2c7957]"
                      : t.status === "occupied"
                      ? "bg-[#fff4e9] border-[#f3dfc9] text-[#b77a42]"
                      : t.status === "reserved"
                      ? "bg-[#edf3fb] border-[#d6e4f4] text-[#436892]"
                      : "bg-[#f5f6f2] border-[#e9ede7] text-[#6f7b72]"
                  }`}
                >
                  <option value="available">Available</option>
                  <option value="occupied">Occupied</option>
                  <option value="reserved">Reserved</option>
                  <option value="cleaning">Cleaning</option>
                </select>
              </div>

              {activeSes && activeBill && (
                <div className="p-2.5 rounded-xl bg-[#eaf3ec] border border-[#dce9df] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-[#1f694c] truncate">
                      {activeBill.bill_number} • {activeBill.submission_count} round(s)
                    </div>
                    <div className="text-[11px] text-[#59665c]">
                      Total {formatINR(activeBill.total_amount)} • Due{" "}
                      <strong>{formatINR(activeBill.remaining_balance)}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSettleModal({ table: t, session: activeSes, bill: activeBill });
                        setPayAmount(String(activeBill.remaining_balance));
                        setActionMsg("");
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#246c4f] text-white text-[10px] font-bold"
                    >
                      <Wallet className="w-3 h-3" /> Settle
                    </button>
                    {tables.some((cand) => cand.id !== t.id && cand.status === "available") && (
                      <button
                        type="button"
                        onClick={() => {
                          const firstAvail = tables.find(
                            (cand) => cand.id !== t.id && cand.status === "available"
                          );
                          setTransferTarget({ table: t, session: activeSes });
                          setTransferToId(firstAvail?.id || "");
                          setActionMsg("");
                        }}
                        title="Transfer Table"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#dce9df] text-[#24342a] text-[10px] font-bold"
                      >
                        <ArrowRightLeft className="w-3 h-3" /> Move
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-4 p-3 rounded-xl bg-[#f8f9f5] border border-[#e9ede7]">
                <div className="bg-white p-2 rounded-lg border border-[#e9ede7] shrink-0">
                  <QRCodeSVG value={qrUrl} size={72} />
                  <div className="hidden" aria-hidden="true">
                    <QRCodeCanvas
                      id={`table-qr-canvas-${t.id}`}
                      value={qrUrl}
                      size={520}
                      level="H"
                      includeMargin
                    />
                  </div>
                </div>
                <div className="min-w-0 space-y-2">
                  <div className="text-[11px] text-[#6f7b72] truncate">/qr/{t.qr_token}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadQr(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#002D23] text-white text-[11px] font-semibold hover:bg-[#001F19] transition cursor-pointer"
                    >
                      {isSaved ? (
                        <>
                          <Check className="w-3 h-3" /> Saved PNG
                        </>
                      ) : (
                        <>
                          <Download className="w-3 h-3" /> Download QR
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#e5eae3] text-[#59665c] text-[11px] font-semibold hover:bg-[#f8f9f5] transition cursor-pointer"
                    >
                      <Printer className="w-3 h-3" /> Print
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Table Settle & Turnover Modal */}
      {settleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          onClick={() => setSettleModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#e9ede7] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e9ede7] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#24342a]">
                  Table {settleModal.table.table_number} • {settleModal.bill.bill_number}
                </h3>
                <p className="text-[11px] text-[#6f7b72]">
                  {settleModal.session.session_number} • Total {formatINR(settleModal.bill.total_amount)} • Due{" "}
                  {formatINR(settleModal.bill.remaining_balance)}
                </p>
              </div>
              <button onClick={() => setSettleModal(null)} className="text-[#8a948c]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {actionMsg && (
              <div className="p-2.5 rounded-xl bg-[#fff4e9] text-[#b77a42] text-xs font-semibold">
                {actionMsg}
              </div>
            )}
            {settleModal.bill.remaining_balance > 0 && (
              <div className="space-y-2.5">
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  max={settleModal.bill.remaining_balance}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs font-bold"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {(["upi", "cash", "card", "other"] as PaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold uppercase border ${
                        payMethod === m
                          ? "bg-[#eaf3ec] border-[#246c4f] text-[#1f694c]"
                          : "bg-[#f8f9f5] border-[#e9ede7] text-[#6f7b72]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await recordBillPayment(settleModal.bill.id, {
                      amount: Number(payAmount || 0),
                      method: payMethod,
                    });
                    if (!res.ok) {
                      setActionMsg(res.error || "Payment failed");
                    } else if (res.bill) {
                      setSettleModal({ ...settleModal, bill: res.bill });
                      setPayAmount(String(res.bill.remaining_balance));
                      setActionMsg("Payment recorded.");
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold"
                >
                  Record Payment ({formatINR(Number(payAmount || 0))})
                </button>
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#e9ede7]">
              <button
                type="button"
                onClick={() =>
                  downloadConsolidatedBill(
                    settleModal.bill,
                    orders.filter((o) => o.bill_id === settleModal.bill.id),
                    org,
                    activeOutlet
                  )
                }
                className="flex-1 py-2.5 rounded-xl bg-[#f8f9f5] border border-[#e9ede7] text-xs font-bold text-[#24342a]"
              >
                Download Bill
              </button>
              <button
                type="button"
                onClick={async () => {
                  const force = settleModal.bill.remaining_balance > 0
                    ? window.confirm("Remaining balance is unpaid. Force close & reset table?")
                    : false;
                  if (settleModal.bill.remaining_balance > 0 && !force) return;
                  const res = await closeTableSession({
                    sessionId: settleModal.session.id,
                    billId: settleModal.bill.id,
                    tableId: settleModal.table.id,
                    forceClose: force,
                    nextTableStatus: "available",
                  });
                  if (!res.ok) setActionMsg(res.error || "Could not close session");
                  else setSettleModal(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#24342a] text-white text-xs font-bold"
              >
                Close Session &amp; Free Table
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table Transfer Modal */}
      {transferTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          onClick={() => setTransferTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#e9ede7] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6f7b72]">
                Transfer Table {transferTarget.table.table_number}
              </span>
              <button onClick={() => setTransferTarget(null)} className="text-[#6f7b72]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              value={transferToId}
              onChange={(e) => setTransferToId(e.target.value)}
              className="w-full rounded-lg bg-[#f8f9f5] border border-[#e9ede7] px-3 py-2 text-xs"
            >
              {tables
                .filter((cand) => cand.id !== transferTarget.table.id && cand.status === "available")
                .map((cand) => (
                  <option key={cand.id} value={cand.id}>
                    Table {cand.table_number} ({cand.floor_name} • {cand.capacity} seats)
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={!transferToId}
              onClick={async () => {
                const res = await transferTableSession(transferTarget.session.id, transferToId);
                if (!res.ok) alert(res.error || "Transfer failed");
                else setTransferTarget(null);
              }}
              className="w-full py-2.5 rounded-xl bg-[#246c4f] text-white text-xs font-bold disabled:opacity-40"
            >
              Move Active Bill &amp; Orders
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
