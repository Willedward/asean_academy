"use client";

/* The browser's own recorder (MediaRecorder). The sound stays in this page as a Blob. If the microphone can't be used,
 * `problem` says why and the practice screen carries on with the timer alone. */
import { useCallback, useEffect, useRef, useState } from "react";

import { ANSWER_SECS, micProblem, type MicProblem } from "./interview-rules";

export type RecState = "idle" | "asking" | "on";
const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"];

export function useRecorder(onDone: (secs: number, url?: string) => void) {
  const [state, setState] = useState<RecState>("idle"), [secs, setSecs] = useState(0), [problem, setProblem] = useState<MicProblem | null>(null);
  const rec = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), began = useRef(0), run = useRef(0);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  const letGo = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; rec.current = null; }, []);

  const stop = useCallback(() => {
    const took = Math.max(1, Math.min(ANSWER_SECS, Math.round((Date.now() - began.current) / 1000)));
    setState("idle");
    const r = rec.current;
    if (r && r.state !== "inactive") { r.addEventListener("stop", () => letGo(), { once: true }); r.stop(); }
    else { letGo(); done.current(took); }
  }, [letGo]);

  const start = useCallback(async (withMic: boolean) => {
    const me = ++run.current;
    setSecs(0); setProblem(null);
    if (withMic) {
      setState("asking");
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("unsupported");
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        /* the child left the question while the browser was asking */
        if (me !== run.current) { s.getTracks().forEach((t) => t.stop()); return; }
        const type = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
        const r = new MediaRecorder(s, type ? { mimeType: type } : undefined), parts: Blob[] = [];
        r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
        r.onstop = () => {
          if (me !== run.current) return;
          const took = Math.max(1, Math.min(ANSWER_SECS, Math.round((Date.now() - began.current) / 1000)));
          done.current(took, parts.length ? URL.createObjectURL(new Blob(parts, { type: r.mimeType || type })) : undefined);
        };
        stream.current = s; rec.current = r;
        r.start();
      } catch (e) {
        if (me !== run.current) return;
        letGo(); setState("idle"); setProblem(micProblem(e));
        return;
      }
    }
    began.current = Date.now();
    setState("on");
  }, [letGo]);

  /** Leave without keeping anything. */
  const cancel = useCallback(() => {
    run.current++;
    const r = rec.current;
    if (r && r.state !== "inactive") r.stop();
    letGo(); setState("idle"); setSecs(0); setProblem(null);
  }, [letGo]);

  useEffect(() => {
    if (state !== "on") return;
    const t = setInterval(() => {
      const s = (Date.now() - began.current) / 1000;
      setSecs(Math.min(ANSWER_SECS, s));
      if (s >= ANSWER_SECS) stop();
    }, 200);
    return () => clearInterval(t);
  }, [state, stop]);
  useEffect(() => cancel, [cancel]);
  return { state, secs, problem, start, stop, cancel };
}
