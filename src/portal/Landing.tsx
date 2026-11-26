import React from "react";
import { Zap, Shield, Gamepad2, HardDrive, Rocket, Cpu, ExternalLink, Sparkles, MessageCircle, Check, X, Terminal, FolderOpen, Archive, Clock, Globe, KeyRound, Layers, ServerCog } from "lucide-react";
import PlanCards from "./PlanCards";
import { PublicData, Plan, money } from "./portalApi";

const PERKS = [
  { icon: <Cpu size={22} />, t: "Ryzen 9 & EPYC power", d: "Fast modern CPUs so your server never lags." },
  { icon: <HardDrive size={22} />, t: "NVMe storage", d: "Quick world loading and fast backups." },
  { icon: <Shield size={22} />, t: "DDoS protection", d: "Your server stays online when it matters." },
  { icon: <Gamepad2 size={22} />, t: "Java & Bedrock", d: "Paper, Purpur, Fabric, Forge, Velocity and more." },
  { icon: <Rocket size={22} />, t: "Instant reinstall", d: "Switch software or start fresh in a few clicks." },
  { icon: <Zap size={22} />, t: "Premium game panel", d: "Everything in one clean dashboard." }
];
const PANEL = [
  [<Terminal size={16} />, "Live console"], [<FolderOpen size={16} />, "File manager & SFTP"], [<Archive size={16} />, "One-click backups"], [<Clock size={16} />, "Scheduled tasks"],
  [<Layers size={16} />, "Plugin & mod installer"], [<Globe size={16} />, "Custom subdomains"], [<ServerCog size={16} />, "Software & version changer"], [<KeyRound size={16} />, "Sub-users & API keys"]
];
const STEPS = [
  { n: "01", t: "Pick a plan", d: "Choose Budget, Premium, Performance or a VPS." },
  { n: "02", t: "Open a ticket", d: "Press Buy — it takes you straight to our Discord." },
  { n: "03", t: "Get online", d: "We set up your server and your account. Done." }
];
const FAQ = [
  ["How do I buy?", "Press “Buy now” on any plan. It opens our Discord server — create a ticket there and our team will help you order."],
  ["Which software can I run?", "Paper, Purpur, Spigot, Fabric, Forge, Velocity and Vanilla, for Java and Bedrock players."],
  ["Is there one login for everything?", "Yes. The same account works on the website, the billing portal and the game panel."],
  ["Can I manage my VPS myself?", "Yes. Your VPS appears in the panel with its IP and login, a web terminal and power controls."],
  ["Can I change my plan later?", "Open a ticket on Discord and we will upgrade or change your plan."]
];

const cheapest = (plans: Plan[], c: string) => plans.filter(p => p.category === c).sort((a, b) => a.priceINR - b.priceINR)[0];

export default function Landing({ data }: { data: PublicData }) {
  const mc = data.plans.filter(p => p.category !== "vps");
  const from = mc.length ? Math.min(...mc.map(p => p.priceINR)) : 0;
  const software = Array.from(new Set(Object.values(data.categories).flatMap(c => c.software)));
  const marquee = [...software, ...software, ...software, ...software];
  const fam = (["budget", "premium", "performance"] as const).map(c => ({ c, plan: cheapest(data.plans, c), info: data.categories[c] }));
  const allFeatures = Array.from(new Set(fam.flatMap(f => f.info.features)));
  const vps = data.plans.filter(p => p.category === "vps").sort((a, b) => a.priceINR - b.priceINR);

  return (
    <div>
      <div className="bg-gradient-to-r from-violet-700 via-fuchsia-600 to-violet-700 text-center text-xs sm:text-sm font-semibold py-2 px-3">
        🔥 Minecraft plans from {money(from)}/month · Ryzen 9 performance plans · AMD EPYC VPS — <a href={data.discord} target="_blank" rel="noreferrer" className="underline">join our Discord</a>
      </div>

      <section className="relative overflow-hidden">
        <div className="aura-grid" /><div className="aura-orb o1" /><div className="aura-orb o2" /><div className="aura-orb o3" />
        <div className="relative max-w-6xl mx-auto px-4 pt-16 pb-20 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="aura-in inline-flex items-center gap-2 rounded-full border border-violet-400/40 bg-violet-500/10 px-4 py-1.5 text-xs font-bold tracking-wider text-violet-200 aura-pulse"><Sparkles size={13} /> POWERED BY PERFORMANCE</div>
            <h1 className="aura-in mt-6 text-5xl sm:text-6xl font-black leading-[1.05] text-white" style={{ animationDelay: ".08s" }}>Game & VPS hosting <span className="aura-shimmer">built to fly.</span></h1>
            <p className="aura-in mt-5 text-lg text-white/65 max-w-xl" style={{ animationDelay: ".16s" }}>{data.tagline}. Fast NVMe servers, a clean control panel, and a team that answers on Discord.</p>
            <div className="aura-in mt-8 flex flex-wrap gap-3" style={{ animationDelay: ".24s" }}>
              <a href="#plans" className="aura-btn rounded-2xl px-8 py-3.5 font-bold text-white">View plans — from {money(from)}</a>
              <a href={data.discord} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-8 py-3.5 font-bold text-white hover:bg-white/10"><MessageCircle size={17} /> Join Discord</a>
            </div>
            <div className="aura-in mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/60" style={{ animationDelay: ".32s" }}>
              {["NVMe storage", "DDoS protection", "Java & Bedrock", "Instant reinstall"].map(t => <span key={t} className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-400" />{t}</span>)}
            </div>
          </div>

          <div className="aura-in relative" style={{ animationDelay: ".2s" }}>
            <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-violet-600/30 to-fuchsia-600/20 blur-2xl" />
            <div className="relative rounded-3xl border border-white/10 bg-[#0d0817]/90 backdrop-blur p-5 shadow-2xl">
              <div className="flex items-center justify-between"><div className="flex gap-1.5"><i className="h-3 w-3 rounded-full bg-red-400/80" /><i className="h-3 w-3 rounded-full bg-amber-400/80" /><i className="h-3 w-3 rounded-full bg-emerald-400/80" /></div><span className="text-xs text-white/40">game panel</span></div>
              <div className="mt-4 flex items-center justify-between"><div><div className="font-bold text-white">survival-smp</div><div className="text-xs text-white/40">Paper 1.21 · NVMe</div></div><span className="rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-3 py-1 text-xs font-bold">● Online</span></div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[["CPU", "38%"], ["RAM", "5.1 / 8 GB"], ["Players", "24"]].map(([a, b]) => <div key={a} className="rounded-xl bg-white/5 border border-white/10 py-3"><div className="text-[11px] text-white/40">{a}</div><div className="font-bold text-white text-sm mt-0.5">{b}</div></div>)}
              </div>
              <div className="mt-4 rounded-xl bg-black/50 border border-white/10 p-3 font-mono text-[11px] leading-5 text-emerald-300/90">
                <div>[12:01:07 INFO]: Done (3.412s)! For help, type "help"</div><div className="text-white/60">[12:01:31 INFO]: Steve joined the game</div><div className="text-white/60">[12:02:10 INFO]: Backup created ✓</div>
              </div>
              <div className="mt-3 flex gap-2"><span className="rounded-lg aura-btn px-3 py-1.5 text-xs font-bold">Restart</span><span className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/70">Backups</span><span className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/70">Files</span></div>
            </div>
          </div>
        </div>
      </section>

      <div className="border-y border-white/10 bg-white/[0.02] py-4 overflow-hidden">
        <div className="aura-marquee">{marquee.map((s, i) => <span key={i} className="text-sm font-semibold uppercase tracking-widest text-white/35 whitespace-nowrap">{s}</span>)}</div>
      </div>

      <section id="features" className="max-w-6xl mx-auto px-4 py-20 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto"><div className="text-xs font-bold tracking-widest text-violet-300">WHY {data.brand}</div><h2 className="mt-2 text-3xl sm:text-4xl font-black text-white">Everything your server needs</h2><p className="text-white/55 mt-3">Fast hardware, simple tools and support that is one message away.</p></div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PERKS.map(p => (
            <div key={p.t} className="aura-card p-6">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-violet-600/50 to-fuchsia-600/30 flex items-center justify-center text-violet-100">{p.icon}</div>
              <div className="mt-4 font-bold text-white text-lg">{p.t}</div><div className="text-sm text-white/60 mt-1.5">{p.d}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="plans" className="relative max-w-6xl mx-auto px-4 py-16 scroll-mt-20">
        <div className="text-center mb-10"><div className="text-xs font-bold tracking-widest text-violet-300">PRICING</div><h2 className="mt-2 text-3xl sm:text-4xl font-black text-white">Choose your <span className="aura-shimmer">plan</span></h2><p className="text-white/50 mt-3">Simple monthly prices. Press Buy now to open a ticket on Discord.</p></div>
        <PlanCards data={data} />
      </section>

      {fam.every(f => f.plan) && (
        <section id="compare" className="max-w-5xl mx-auto px-4 py-16 scroll-mt-20">
          <div className="text-center mb-8"><div className="text-xs font-bold tracking-widest text-violet-300">COMPARE</div><h2 className="mt-2 text-3xl font-black text-white">Which family fits you?</h2></div>
          <div className="aura-card overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead><tr className="text-left text-white/50"><th className="p-4 font-semibold">Starting plan</th>{fam.map(f => <th key={f.c} className="p-4 font-bold text-white capitalize">{f.c}</th>)}</tr></thead>
              <tbody className="divide-y divide-white/5">
                <tr><td className="p-4 text-white/60">Price / month</td>{fam.map(f => <td key={f.c} className="p-4 font-extrabold text-white text-lg">{money(f.plan!.priceINR)}</td>)}</tr>
                <tr><td className="p-4 text-white/60">RAM</td>{fam.map(f => <td key={f.c} className="p-4 text-white">{f.plan!.ramGB} GB</td>)}</tr>
                <tr><td className="p-4 text-white/60">CPU</td>{fam.map(f => <td key={f.c} className="p-4 text-white">{f.plan!.cpu}%</td>)}</tr>
                <tr><td className="p-4 text-white/60">Storage</td>{fam.map(f => <td key={f.c} className="p-4 text-white">{f.plan!.diskGB} GB {f.plan!.storage}</td>)}</tr>
                {allFeatures.map(ft => <tr key={ft}><td className="p-4 text-white/60">{ft}</td>{fam.map(f => <td key={f.c} className="p-4">{f.info.features.includes(ft) ? <Check size={18} className="text-emerald-400" /> : <X size={18} className="text-white/20" />}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {vps.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 py-16">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-sky-600/20 via-violet-600/15 to-transparent p-8 sm:p-12">
            <div className="grid lg:grid-cols-2 gap-10 items-center">
              <div>
                <div className="text-xs font-bold tracking-widest text-sky-300">VPS HOSTING</div>
                <h2 className="mt-2 text-3xl sm:text-4xl font-black text-white">AMD EPYC VPS with full root access</h2>
                <p className="text-white/60 mt-3">From {vps[0].cpu} vCPU / {vps[0].ramGB} GB RAM at {money(vps[0].priceINR)}/month up to {vps[vps.length - 1].cpu} vCPU / {vps[vps.length - 1].ramGB} GB. Your VPS shows up in the panel with its IP, a web terminal and power controls.</p>
                <div className="mt-5 grid grid-cols-2 gap-2 text-sm text-white/75">{data.categories.vps.features.map(f => <div key={f} className="flex items-center gap-2"><Check size={15} className="text-emerald-400 shrink-0" />{f}</div>)}</div>
                <a href="#plans" onClick={() => setTimeout(() => (document.querySelector("#plans button:nth-child(2)") as HTMLElement | null)?.click(), 50)} className="aura-btn mt-7 inline-flex rounded-xl px-6 py-3 font-bold text-white">See VPS plans</a>
              </div>
              <div className="space-y-2">
                {vps.slice(0, 5).map(p => <div key={p.id} className="flex items-center justify-between rounded-2xl bg-black/30 border border-white/10 px-4 py-3"><div className="font-bold text-white">{p.name}</div><div className="text-xs text-white/55">{p.cpu} vCPU · {p.ramGB} GB · {p.diskGB} GiB</div><div className="font-extrabold text-white">{money(p.priceINR)}</div></div>)}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="max-w-6xl mx-auto px-4 py-16">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <div><div className="text-xs font-bold tracking-widest text-violet-300">GAME PANEL</div><h2 className="mt-2 text-3xl sm:text-4xl font-black text-white">A control panel you will actually enjoy</h2><p className="text-white/60 mt-3">Run your server from your phone or desktop. No SSH knowledge needed.</p></div>
          <div className="grid grid-cols-2 gap-3">{PANEL.map(([i, t]: any) => <div key={t} className="aura-card px-4 py-3.5 flex items-center gap-2.5 text-sm text-white/85"><span className="text-violet-300">{i}</span>{t}</div>)}</div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 py-14">
        <div className="grid gap-5 md:grid-cols-3">
          {STEPS.map(s => <div key={s.n} className="aura-card p-6"><div className="text-5xl font-black text-white/10">{s.n}</div><div className="mt-2 font-bold text-white text-lg">{s.t}</div><div className="text-sm text-white/60 mt-1">{s.d}</div></div>)}
        </div>
      </section>

      <section id="faq" className="max-w-3xl mx-auto px-4 py-14 scroll-mt-20">
        <h2 className="text-3xl font-black text-white text-center mb-8">Questions</h2>
        <div className="space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="aura-card p-4 group">
              <summary className="cursor-pointer font-semibold text-white list-none flex justify-between items-center">{q}<span className="text-violet-300 group-open:rotate-45 transition text-xl leading-none">+</span></summary>
              <p className="text-sm text-white/65 mt-3">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 pb-24 pt-10">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-600/40 via-fuchsia-600/25 to-blue-600/20 p-10 sm:p-14 text-center">
          <div className="aura-orb o2" style={{ top: -160, right: -100, opacity: 0.35 }} />
          <h2 className="relative text-3xl sm:text-4xl font-black text-white">Ready to level up?</h2>
          <p className="relative text-white/75 mt-3">Open a ticket in our Discord server and we will get your server running.</p>
          <a href={data.discord} target="_blank" rel="noreferrer" className="relative mt-8 inline-flex items-center gap-2 rounded-2xl bg-white px-8 py-3.5 font-bold text-violet-700 hover:scale-[1.03] transition">Open a ticket <ExternalLink size={16} /></a>
        </div>
      </section>
    </div>
  );
}
