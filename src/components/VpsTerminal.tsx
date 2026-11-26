import React, { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { X, Plug } from "lucide-react";

/** Browser terminal (SSH) for one VPS. The SSH password stays on the server. */
export default function VpsTerminal({ vps, onClose }: { vps: any; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"connecting" | "ready" | "closed">("connecting");
  const [err, setErr] = useState("");

  useEffect(() => {
    const term = new Terminal({ cursorBlink: true, fontSize: 14, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", theme: { background: "#0b0614", foreground: "#e9e5f5", cursor: "#c084fc" }, scrollback: 5000 });
    const fit = new FitAddon();
    term.loadAddon(fit);
    if (box.current) { term.open(box.current); try { fit.fit(); } catch {} }
    const socket: Socket = io({ auth: { token: localStorage.getItem("jtg_token") } });
    socket.on("connect", () => socket.emit("vps:open", { id: vps.id, cols: term.cols, rows: term.rows }));
    socket.on("vps:ready", () => { setState("ready"); term.focus(); });
    socket.on("vps:data", (d: ArrayBuffer | string) => term.write(typeof d === "string" ? d : new Uint8Array(d)));
    socket.on("vps:error", (m: string) => { setErr(m); setState("closed"); });
    socket.on("vps:closed", () => setState("closed"));
    socket.on("connect_error", () => { setErr("Could not connect to the panel."); setState("closed"); });
    term.onData(d => socket.emit("vps:input", d));
    const onResize = () => { try { fit.fit(); socket.emit("vps:resize", { cols: term.cols, rows: term.rows }); } catch {} };
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("resize", onResize); socket.emit("vps:close"); socket.disconnect(); term.dispose(); };
  }, [vps.id]);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3" onClick={onClose}>
      <div className="w-full max-w-4xl rounded-2xl border border-white/10 bg-[#0b0614] shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 text-white">
          <div className="flex items-center gap-2 text-sm"><Plug size={15} className={state === "ready" ? "text-emerald-400" : "text-amber-400"} /><b>{vps.name}</b><span className="text-white/50">{vps.os}</span></div>
          <div className="flex items-center gap-3 text-xs text-white/50">{state === "connecting" && "connecting…"}{state === "ready" && "connected"}{state === "closed" && "disconnected"}<button onClick={onClose} className="p-1 rounded hover:bg-white/10"><X size={16} /></button></div>
        </div>
        {err && <div className="px-4 py-2 text-sm text-red-400 border-b border-white/10">{err}</div>}
        <div ref={box} className="h-[60vh] p-2" />
      </div>
    </div>
  );
}
