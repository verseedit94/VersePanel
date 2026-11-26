import React, { useState } from "react";
import { Check, ExternalLink, Cpu, MemoryStick, HardDrive, Crown } from "lucide-react";
import { CATS, Cat, PublicData, cpuText, diskText, money } from "./portalApi";

const GROUPS: { id: "mc" | "vps"; label: string; cats: Cat[] }[] = [
  { id: "mc", label: "Minecraft Hosting", cats: ["budget", "premium", "performance"] },
  { id: "vps", label: "VPS Hosting", cats: ["vps"] }
];
const TAB_LABEL: Record<Cat, string> = { budget: "Budget", premium: "Premium", performance: "Performance", vps: "AMD EPYC VPS" };
const ACCENT: Record<Cat, string> = { budget: "from-emerald-500/25", premium: "from-violet-500/30", performance: "from-orange-500/25", vps: "from-sky-500/25" };

/** Plan list: product group (Minecraft / VPS) → family → cards. "Buy now" opens the Discord ticket flow. */
export default function PlanCards({ data, initial = "budget" }: { data: PublicData; initial?: Cat }) {
  const [cat, setCat] = useState<Cat>(initial);
  const group = GROUPS.find(g => g.cats.includes(cat))!;
  const info = data.categories[cat];
  const plans = data.plans.filter(p => p.category === cat);
  return (
    <div>
      <div className="flex justify-center mb-5">
        <div className="inline-flex rounded-2xl border border-white/10 bg-white/5 p-1">
          {GROUPS.map(g => (
            <button key={g.id} onClick={() => setCat(g.cats[0])}
              className={`px-5 py-2 rounded-xl text-sm font-bold transition ${group.id === g.id ? "aura-btn text-white" : "text-white/60 hover:text-white"}`}>{g.label}</button>
          ))}
        </div>
      </div>
      {group.cats.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          {group.cats.map(c => (
            <button key={c} onClick={() => setCat(c)}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition ${cat === c ? "border-violet-400 bg-violet-500/20 text-white" : "border-white/10 text-white/60 hover:bg-white/5"}`}>{TAB_LABEL[c]}</button>
          ))}
        </div>
      )}
      <div className="text-center mb-8">
        <h3 className="text-2xl font-black text-white">{info.title}</h3>
        <p className="text-white/60 mt-1">{info.subtitle}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {plans.map(p => (
          <div key={p.id} className={`aura-card overflow-hidden flex flex-col ${p.tag ? "ring-1 ring-fuchsia-400/60" : ""}`}>
            <div className={`bg-gradient-to-b ${ACCENT[cat]} to-transparent px-5 pt-5 pb-3`}>
              <div className="flex items-center justify-between gap-2">
                <div className="font-extrabold text-white text-lg">{p.emoji} {p.name}</div>
                {p.tag && <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500 text-white font-bold"><Crown size={10} /> {p.tag}</span>}
              </div>
              <div className="mt-3 flex items-end gap-1"><span className="text-4xl font-black text-white">{money(p.priceINR)}</span><span className="text-sm text-white/50 pb-1">/ month</span></div>
            </div>
            <div className="px-5 py-4 space-y-2.5 text-sm flex-1">
              <div className="flex items-center gap-2.5 text-white/80"><MemoryStick size={16} className="text-violet-300" /><b className="text-white">{p.ramGB} GB</b> RAM</div>
              <div className="flex items-center gap-2.5 text-white/80"><Cpu size={16} className="text-violet-300" /><b className="text-white">{cpuText(p)}</b></div>
              <div className="flex items-center gap-2.5 text-white/80"><HardDrive size={16} className="text-violet-300" /><b className="text-white">{diskText(p)}</b></div>
              {info.features.slice(0, 3).map(f => <div key={f} className="flex items-center gap-2.5 text-white/55"><Check size={15} className="text-emerald-400" />{f}</div>)}
            </div>
            <div className="px-5 pb-5">
              <a href={data.discord} target="_blank" rel="noreferrer" className="aura-btn flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white">Buy now <ExternalLink size={14} /></a>
            </div>
          </div>
        ))}
      </div>
      {!plans.length && <div className="text-center text-white/50">No plans in this category yet.</div>}
      {info.software.length > 0 && <div className="mt-8 text-center text-sm text-white/50">Supported software: {info.software.join(" • ")}</div>}
    </div>
  );
}
