import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Cpu, MemoryStick, HardDrive, Globe, Copy, Check, Power, RotateCw, Square, Play, Terminal as TerminalIcon, KeyRound, ExternalLink, CalendarClock, Share2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import VpsTerminal from "../components/VpsTerminal";
import { cardCls, btnPrimary, btnGhost, btnDanger, errText, Msg } from "../components/PanelBits";

const Spec = ({ icon, label }: any) => <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 border border-border px-2.5 py-1 text-xs text-foreground">{icon}{label}</span>;

function VpsCard({ v, onTerminal, staff }: { v: any; onTerminal: (v: any) => void; staff: boolean }) {
  const [st, setSt] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cred, setCred] = useState<any>(null);
  const [copied, setCopied] = useState("");
  const [sshx, setSshx] = useState<string | null>(null);
  const [sshxBusy, setSshxBusy] = useState(false);

  const poll = useCallback(() => axios.get(`/api/vps/${v.id}/status`).then(r => setSt(r.data)).catch(() => setSt({ reachable: false, power: null })), [v.id]);
  useEffect(() => { poll(); const t = setInterval(poll, 15000); return () => clearInterval(t); }, [poll]);

  const act = async (action: string, label: string) => {
    if ((action === "stop" || action === "shutdown") && !confirm(`${label} this VPS?`)) return;
    setBusy(action); setMsg(null);
    try { await axios.post(`/api/vps/${v.id}/power`, { action }); setMsg({ ok: true, text: `${label} sent.` }); setTimeout(poll, 4000); }
    catch (e: any) { setMsg({ ok: false, text: errText(e) }); }
    setBusy("");
  };
  const copy = (t: string) => { navigator.clipboard?.writeText(t); setCopied(t); setTimeout(() => setCopied(""), 1500); };
  const showCred = async () => { try { setCred((await axios.get(`/api/vps/${v.id}/credentials`)).data); } catch (e: any) { setMsg({ ok: false, text: errText(e) }); } };

  const startSshx = async () => {
    setSshxBusy(true); setMsg(null);
    try { setSshx((await axios.post(`/api/vps/${v.id}/sshx`)).data.url); }
    catch (e: any) { setMsg({ ok: false, text: errText(e) }); }
    setSshxBusy(false);
  };

  const online = st?.power ? st.power === "running" : st?.reachable;
  const ssh = v.ip ? `ssh ${v.sshUser}@${v.ip}${v.sshPort !== 22 ? ` -p ${v.sshPort}` : ""}` : "";
  return (
    <div className={cardCls + " space-y-4"}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-lg font-bold truncate">{v.name}</div>
          <div className="text-xs text-muted-foreground">{v.planName || "VPS"}{v.ownerName ? ` · ${v.ownerName}` : ""}</div>
        </div>
        <span className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${st == null ? "border-border text-muted-foreground" : online ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : "border-red-500/30 bg-red-500/10 text-red-400"}`}>
          <span className={`h-2 w-2 rounded-full ${st == null ? "bg-gray-400" : online ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`} />{st == null ? "checking" : st.power ? st.power : online ? "online" : "offline"}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Spec icon={<Cpu size={13} />} label={`${v.vcpu} vCPU`} /><Spec icon={<MemoryStick size={13} />} label={`${v.ramGB} GB RAM`} />
        <Spec icon={<HardDrive size={13} />} label={`${v.diskGB} GiB`} /><Spec icon={<Globe size={13} />} label={v.os} />
        {v.dueAt && <Spec icon={<CalendarClock size={13} />} label={`Renews ${new Date(v.dueAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}`} />}
      </div>

      {staff && v.ip && (
        <div className="rounded-xl bg-background border border-border p-3 space-y-2">
          <div className="text-[11px] uppercase tracking-wide text-amber-400 font-semibold">Staff only — connection details</div>
          <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">IP address</span><button className="font-mono text-sm inline-flex items-center gap-1.5" onClick={() => copy(v.ip)}>{v.ip}{copied === v.ip ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} className="text-muted-foreground" />}</button></div>
          <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">SSH</span><button className="font-mono text-xs inline-flex items-center gap-1.5 truncate" onClick={() => copy(ssh)}>{ssh}{copied === ssh ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} className="text-muted-foreground" />}</button></div>
          {cred && <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">Password</span><button className="font-mono text-sm inline-flex items-center gap-1.5" onClick={() => copy(cred.password)}>{cred.password}{copied === cred.password ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} className="text-muted-foreground" />}</button></div>}
          {!cred && <button className={btnGhost} onClick={showCred}><KeyRound size={15} /> Show password</button>}
        </div>
      )}
      {!staff && <p className="text-xs text-muted-foreground rounded-xl bg-background border border-border p-3">No SSH needed — press <b className="text-foreground">Terminal</b> to use your VPS right here in the panel, or <b className="text-foreground">sshx</b> for a shareable terminal link.</p>}

      <div className="flex flex-wrap gap-2">
        <button className={btnPrimary} onClick={() => onTerminal(v)}><TerminalIcon size={15} /> Terminal</button>
        <button className={btnGhost} disabled={sshxBusy} onClick={startSshx}><Share2 size={15} /> {sshxBusy ? "Starting sshx…" : "sshx terminal"}</button>
        {v.can.start && <button className={btnGhost} disabled={!!busy} onClick={() => act("start", "Start")}><Play size={15} /> Start</button>}
        <button className={btnGhost} disabled={!!busy} onClick={() => act("reboot", "Reboot")}><RotateCw size={15} /> {busy === "reboot" ? "…" : "Reboot"}</button>
        {v.can.shutdown && <button className={btnGhost} disabled={!!busy} onClick={() => act("shutdown", "Shut down")}><Power size={15} /> Shut down</button>}
        {v.can.stop && <button className={btnDanger} disabled={!!busy} onClick={() => act("stop", "Force stop")}><Square size={15} /> Force stop</button>}
      </div>
      {sshx && (
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 space-y-2">
          <div className="text-xs text-muted-foreground">sshx terminal link — anyone with this link can use your VPS terminal, so keep it private.</div>
          <div className="flex items-center gap-2">
            <a href={sshx} target="_blank" rel="noreferrer" className="font-mono text-xs text-violet-300 underline truncate flex-1">{sshx}</a>
            <button className={btnGhost} onClick={() => copy(sshx)}>{copied === sshx ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}</button>
            <a className={btnPrimary} href={sshx} target="_blank" rel="noreferrer">Open <ExternalLink size={13} /></a>
          </div>
        </div>
      )}
      {v.provider === "manual" && <p className="text-xs text-muted-foreground">Start / stop / reinstall for this VPS are done by our team — open a ticket on Discord.</p>}
      <Msg m={msg} />
    </div>
  );
}

export default function VpsPage() {
  const { user } = useAuth() as any;
  const [list, setList] = useState<any[] | null>(null);
  const [term, setTerm] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => { axios.get("/api/vps").then(r => setList(r.data)).catch(e => setErr(errText(e))); }, []);
  const staff = user?.role === "admin" || user?.role === "owner";

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-8 text-foreground">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold">{staff ? "All VPS" : "My VPS"}</h1>
        <p className="text-sm text-muted-foreground mb-6">The VPS you bought — use it in the terminal and control its power from here.</p>
        {err && <div className="text-sm text-red-400 mb-4">{err}</div>}
        <div className="grid gap-4 lg:grid-cols-2">{(list || []).map(v => <VpsCard key={v.id} v={v} onTerminal={setTerm} staff={staff} />)}</div>
        {list && !list.length && (
          <div className={cardCls + " text-center py-12"}>
            <Globe className="mx-auto mb-3 text-muted-foreground" />
            <div className="font-semibold">No VPS yet</div>
            <p className="text-sm text-muted-foreground mt-1">After you buy a VPS plan and we set it up, it appears here.</p>
            <a className={btnPrimary + " mt-4 inline-flex"} href="https://discord.gg/xFvSnYKrDh" target="_blank" rel="noreferrer">Open a ticket <ExternalLink size={14} /></a>
          </div>
        )}
      </div>
      {term && <VpsTerminal vps={term} onClose={() => setTerm(null)} />}
    </div>
  );
}
