"use client";

import { useMemo } from "react";
import { encode } from "uqr";

import { amountInCodeSource, withAmount } from "@/lib/qris-amount";

export type QrisDrawing = { payload: string; path: string; size: number };

/**
 * The QRIS code with the amount inside, ready to draw. Null when the switch is off or any step fails;
 * the page then shows the normal static QR image, exactly as before.
 */
export function qrisDrawing(qrisVersion: string | null | undefined, amount: number): QrisDrawing | null {
  try {
    const source = amountInCodeSource(qrisVersion);
    const payload = source ? withAmount(source, amount) : null;
    if (!payload) return null;
    const qr = encode(payload, { ecc: "M", border: 4 });
    const cells: string[] = [];
    qr.data.forEach((row, y) => row.forEach((dark, x) => { if (dark) cells.push(`M${x} ${y}h1v1h-1z`); }));
    return { payload, path: cells.join(""), size: qr.size };
  } catch {
    return null;
  }
}

export function useQrisDrawing(qrisVersion: string | null | undefined, amount: number): QrisDrawing | null {
  return useMemo(() => qrisDrawing(qrisVersion, amount), [qrisVersion, amount]);
}

export function QrisSvg({ drawing, label }: { drawing: QrisDrawing; label: string }) {
  return (
    <svg
      aria-label={label}
      className="mx-auto block w-full max-w-[320px] rounded-[12px] border border-[#e4e1d8] bg-white"
      data-testid="qris-with-amount"
      role="img"
      shapeRendering="crispEdges"
      viewBox={`0 0 ${drawing.size} ${drawing.size}`}
    >
      <rect fill="#fff" height={drawing.size} width={drawing.size} />
      <path d={drawing.path} fill="#000" />
    </svg>
  );
}
