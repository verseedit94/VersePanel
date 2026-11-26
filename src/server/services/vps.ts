import http from "http";
import https from "https";
import net from "net";
import { readJSON, writeJSON } from "./db.js";
import { encryptSecret, decryptSecret } from "./crypto.js";
import { readOrders, getPlans } from "./site.js";

/**
 * VPS bought by customers. An admin links the delivered VPS to the customer's order (IP, SSH login, optional Proxmox API);
 * the customer then sees exactly their VPS in the panel and can check it, reboot / start / stop it and open a web terminal.
 *  - provider "proxmox": power actions go through the Proxmox VE API (token, never the root password)
 *  - provider "manual":  only "reboot" works (over SSH); everything else is done through a Discord ticket
 */
export interface Vps {
  id: string; ownerId: string; ownerName: string; orderId?: string; name: string; planName?: string;
  ip: string; sshPort: number; sshUser: string; sshPassEnc: string; os: string; vcpu: number; ramGB: number; diskGB: number;
  provider: "manual" | "proxmox" | "docker";
  docker?: { containerId: string };
  proxmox?: { url: string; node: string; vmid: number; type: "qemu" | "lxc"; tokenId: string; tokenSecretEnc: string; verifyTls: boolean };
  createdAt: string;
}
const FILE = "vps.json";
export const readVps = async (): Promise<Vps[]> => (await readJSON(FILE)) || [];
const isStaff = (u: any) => !!u && (u.role === "admin" || u.role === "owner");
export const canAccess = (u: any, v: Vps) => isStaff(u) || (!!u && v.ownerId === u.id);

/** the Docker container of a docker VPS (resolved lazily; tests replace dockerHook) */
export const dockerHook: { get: () => any } = { get: () => { throw new Error("Docker is not available on this host"); } };
/** called once by the routes: connects the hook to the panel's Docker client */
export async function bindDocker() { const D: any = await import("./docker.js"); dockerHook.get = () => D.defaultDocker; }
const dockerOf = (v: Vps) => dockerHook.get().getContainer(v.docker!.containerId);

/** test hook: replace the SSH command runner */
export const hooks: { sshExec: (v: Vps, cmd: string) => Promise<string> } = { sshExec: (v, cmd) => defaultSshExec(v, cmd) };

const str = (x: any, max: number) => String(x ?? "").trim().slice(0, max);
const hostOk = (h: string) => /^[A-Za-z0-9]([A-Za-z0-9.:-]{0,251}[A-Za-z0-9])?$/.test(h);
const num = (x: any, lo: number, hi: number, what: string) => { const n = Number(x); if (!Number.isFinite(n) || n < lo || n > hi) throw new Error(`${what} must be between ${lo} and ${hi}`); return n; };

/** what a customer may see: never the passwords / token secrets */
export function view(v: Vps, order?: any, staff = false) {
  const pm = v.provider === "proxmox" || v.provider === "docker";
  return {
    id: v.id, name: v.name, planName: v.planName, ownerId: v.ownerId, ownerName: v.ownerName, orderId: v.orderId,
    ...(staff ? { ip: v.ip, sshPort: v.sshPort, sshUser: v.sshUser } : {}), os: v.os, vcpu: v.vcpu, ramGB: v.ramGB, diskGB: v.diskGB, provider: v.provider, createdAt: v.createdAt,
    dueAt: order?.nextDueAt || null, orderStatus: order?.status || null,
    can: { start: pm, stop: pm, shutdown: pm, reboot: true, terminal: true, sshx: true }
  };
}

export async function listFor(user: any) {
  const orders = await readOrders();
  return (await readVps()).filter(v => canAccess(user, v)).map(v => view(v, orders.find(o => o.id === v.orderId), isStaff(user)));
}

/* ------------------------------------------------------------------ admin */
function cleanProxmox(p: any, old?: Vps["proxmox"]): Vps["proxmox"] {
  const url = str(p?.url, 200).replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+(:\d+)?$/.test(url)) throw new Error("Proxmox URL must look like https://host:8006");
  const tokenId = str(p?.tokenId, 120); if (!/^[^\s!]+![^\s]+$/.test(tokenId)) throw new Error("Proxmox token id must look like user@pam!tokenname");
  const secret = str(p?.tokenSecret, 200);
  if (!secret && !old?.tokenSecretEnc) throw new Error("Proxmox token secret is required");
  return { url, node: str(p?.node, 60), vmid: num(p?.vmid, 1, 999999999, "VM id"), type: p?.type === "lxc" ? "lxc" : "qemu", tokenId, tokenSecretEnc: secret ? encryptSecret(secret) : old!.tokenSecretEnc, verifyTls: !!p?.verifyTls };
}

export async function createVps(b: any): Promise<Vps> {
  const users = (await readJSON("users.json")) || [];
  const owner = users.find((u: any) => u.id === b.ownerId); if (!owner) throw new Error("Customer not found");
  const all = await readVps();
  let order: any = null, plan: any = null;
  if (b.orderId) {
    order = (await readOrders()).find(o => o.id === b.orderId);
    if (!order) throw new Error("Order not found");
    if (order.category !== "vps") throw new Error("This order is not a VPS plan");
    if (order.userId !== owner.id) throw new Error("This order belongs to another customer");
    if (all.some(v => v.orderId === order.id)) throw new Error("A VPS is already linked to this order");
    plan = (await getPlans(true)).find(p => p.id === order.planId);
  }
  const ip = str(b.ip, 253); if (!hostOk(ip)) throw new Error("IP / hostname is not valid");
  const user = str(b.sshUser || "root", 32); if (!/^[a-z_][a-z0-9_-]{0,31}$/.test(user)) throw new Error("SSH user is not valid");
  const pass = String(b.sshPassword || ""); if (!pass || pass.length > 200) throw new Error("SSH password is required");
  const provider = b.provider === "proxmox" ? "proxmox" : "manual";
  const v: Vps = {
    id: "vps-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ownerId: owner.id, ownerName: owner.username, orderId: order?.id,
    name: str(b.name, 50) || (plan ? `${owner.username}-${plan.name}` : `${owner.username}-vps`), planName: plan?.name || str(b.planName, 60) || undefined,
    ip, sshPort: num(b.sshPort ?? 22, 1, 65535, "SSH port"), sshUser: user, sshPassEnc: encryptSecret(pass), os: str(b.os, 40) || "Linux",
    vcpu: num(b.vcpu ?? plan?.cpu ?? 1, 0, 1000, "vCPU"), ramGB: num(b.ramGB ?? plan?.ramGB ?? 1, 0, 4096, "RAM"), diskGB: num(b.diskGB ?? plan?.diskGB ?? 10, 0, 100000, "Storage"),
    provider, createdAt: new Date().toISOString()
  };
  if (provider === "proxmox") v.proxmox = cleanProxmox(b.proxmox);
  await writeJSON(FILE, [...all, v]);
  if (order) { const orders = await readOrders(); const o: any = orders.find(x => x.id === order.id); if (o) { o.vpsId = v.id; await writeJSON("orders.json", orders); } }
  return v;
}

export async function updateVps(id: string, b: any): Promise<Vps> {
  const all = await readVps(); const v = all.find(x => x.id === id); if (!v) throw new Error("VPS not found");
  if (b.name !== undefined) v.name = str(b.name, 50) || v.name;
  if (b.ip !== undefined) { const ip = str(b.ip, 253); if (!hostOk(ip)) throw new Error("IP / hostname is not valid"); v.ip = ip; }
  if (b.sshPort !== undefined) v.sshPort = num(b.sshPort, 1, 65535, "SSH port");
  if (b.sshUser !== undefined) { const u = str(b.sshUser, 32); if (!/^[a-z_][a-z0-9_-]{0,31}$/.test(u)) throw new Error("SSH user is not valid"); v.sshUser = u; }
  if (b.sshPassword) v.sshPassEnc = encryptSecret(String(b.sshPassword).slice(0, 200));
  if (b.os !== undefined) v.os = str(b.os, 40) || v.os;
  for (const [k, hi] of [["vcpu", 1000], ["ramGB", 4096], ["diskGB", 100000]] as const) if (b[k] !== undefined) (v as any)[k] = num(b[k], 0, hi, k);
  if (b.provider !== undefined) v.provider = b.provider === "proxmox" ? "proxmox" : "manual";
  if (v.provider === "proxmox") v.proxmox = cleanProxmox(b.proxmox ?? v.proxmox, v.proxmox); else delete v.proxmox;
  await writeJSON(FILE, all); return v;
}

export async function deleteVps(id: string) {
  const all = await readVps(); const v = all.find(x => x.id === id); if (!v) throw new Error("VPS not found");
  if (v.provider === "docker" && v.docker) { try { await dockerOf(v).remove({ force: true, v: true }); } catch { /* already gone */ } }
  await writeJSON(FILE, all.filter(x => x.id !== id));
  const orders = await readOrders(); const o: any = orders.find(x => x.vpsId === id); if (o) { delete o.vpsId; await writeJSON("orders.json", orders); }
}

export const credentials = (v: Vps) => ({ ip: v.ip, port: v.sshPort, user: v.sshUser, password: decryptSecret(v.sshPassEnc) });

/* ------------------------------------------------------------------ status + power */
const tcp = (host: string, port: number, ms = 4000) => new Promise<boolean>(resolve => {
  const s = net.connect({ host, port }); const done = (ok: boolean) => { s.destroy(); resolve(ok); };
  s.setTimeout(ms, () => done(false)); s.on("connect", () => done(true)); s.on("error", () => done(false));
});

function pveCall(v: Vps, method: "GET" | "POST", path: string): Promise<any> {
  const p = v.proxmox!; const u = new URL(`${p.url}/api2/json${path}`);
  const lib = u.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = lib.request({ method, hostname: u.hostname, port: u.port || (u.protocol === "https:" ? 443 : 80), path: u.pathname + u.search, timeout: 15000,
      headers: { Authorization: `PVEAPIToken=${p.tokenId}=${decryptSecret(p.tokenSecretEnc)}` },
      ...(u.protocol === "https:" ? { agent: new https.Agent({ rejectUnauthorized: p.verifyTls }) } : {}) }, res => {
      let b = ""; res.on("data", d => b += d);
      res.on("end", () => {
        let j: any = null; try { j = JSON.parse(b); } catch {}
        if ((res.statusCode || 500) >= 400) return reject(new Error(`Proxmox ${res.statusCode}: ${j?.errors ? JSON.stringify(j.errors) : String(res.statusMessage || "request failed")}`));
        resolve(j?.data);
      });
    });
    req.on("timeout", () => { req.destroy(new Error("Proxmox did not answer")); });
    req.on("error", reject); req.end();
  });
}
const pveBase = (v: Vps) => `/nodes/${encodeURIComponent(v.proxmox!.node)}/${v.proxmox!.type}/${v.proxmox!.vmid}/status`;

export async function probe(v: Vps) {
  const out: { reachable: boolean; power: string | null; note?: string } = { reachable: await tcp(v.ip, v.sshPort), power: null };
  if (v.provider === "docker") { try { out.power = String((await dockerOf(v).inspect())?.State?.Status || "unknown"); } catch (e: any) { out.note = e.message; } return out; }
  if (v.provider === "proxmox") { try { out.power = String((await pveCall(v, "GET", `${pveBase(v)}/current`))?.status || "unknown"); } catch (e: any) { out.note = e.message; } }
  return out;
}

export async function power(v: Vps, action: string) {
  if (!["start", "stop", "shutdown", "reboot"].includes(action)) throw new Error("action must be start, stop, shutdown or reboot");
  if (v.provider === "docker") {
    const c = dockerOf(v);
    if (action === "start") await c.start(); else if (action === "reboot") await c.restart({ t: 5 }); else await c.stop({ t: action === "stop" ? 0 : 10 });
    return { ok: true, via: "docker" };
  }
  if (v.provider === "proxmox") { await pveCall(v, "POST", `${pveBase(v)}/${action}`); return { ok: true, via: "proxmox" }; }
  if (action !== "reboot") throw new Error("Only reboot is available for this VPS. For start / stop open a ticket on Discord.");
  await hooks.sshExec(v, "reboot");
  return { ok: true, via: "ssh" };
}

/** run one command over SSH (a dropped connection after "reboot" counts as success) */
async function defaultSshExec(v: Vps, cmd: string): Promise<string> {
  const { Client } = await import("ssh2");
  return new Promise((resolve, reject) => {
    const c = new Client(); let out = ""; let settled = false;
    const done = (e?: Error) => { if (settled) return; settled = true; try { c.end(); } catch {} e ? reject(e) : resolve(out); };
    c.on("ready", () => c.exec(cmd, (err, stream) => {
      if (err) return done(err);
      stream.on("data", (d: Buffer) => { out += d.toString(); });
      stream.stderr.on("data", (d: Buffer) => { out += d.toString(); });
      stream.on("close", () => done());
    }));
    c.on("error", e => { if (/reboot|shutdown|poweroff/.test(cmd) && /ECONNRESET|read ECONN|socket/i.test(e.message)) done(); else done(e); });
    c.on("close", () => done());
    c.connect({ host: v.ip, port: v.sshPort, username: v.sshUser, password: decryptSecret(v.sshPassEnc), readyTimeout: 15000 });
    setTimeout(() => done(new Error("SSH timed out")), 30000);
  });
}

/* ------------------------------------------------------------------ create a real VPS (Docker container with SSH) */
const OS_IMAGES: Record<string, { image: string; label: string }> = {
  "ubuntu-22.04": { image: "ubuntu:22.04", label: "Ubuntu 22.04" },
  "ubuntu-24.04": { image: "ubuntu:24.04", label: "Ubuntu 24.04" },
  "debian-12": { image: "debian:12", label: "Debian 12" }
};
export const OS_LIST = Object.keys(OS_IMAGES);

export async function provisionDocker(b: any): Promise<{ vps: Vps; password: string }> {
  const users = (await readJSON("users.json")) || [];
  const owner = users.find((u: any) => u.id === b.ownerId); if (!owner) throw new Error("Customer not found");
  const os = OS_IMAGES[String(b.os || "ubuntu-22.04")]; if (!os) throw new Error(`OS must be one of ${OS_LIST.join(", ")}`);
  const ram = num(Math.ceil(Number(b.ramGB)), 1, 256, "RAM"), cores = num(b.cpuCores, 0.5, 64, "CPU cores"), disk = num(Math.ceil(Number(b.diskGB)), 5, 2000, "Storage");
  const docker = dockerHook.get();
  const all = await readVps();
  // link to an order when asked
  let order: any = null, plan: any = null;
  if (b.orderId) {
    order = (await readOrders()).find(o => o.id === b.orderId);
    if (!order || order.category !== "vps" || order.userId !== owner.id) throw new Error("That order is not a VPS order of this customer");
    if (all.some(v => v.orderId === order.id)) throw new Error("A VPS is already linked to this order");
    plan = (await getPlans(true)).find(p => p.id === order.planId);
  }
  // image
  try { await docker.getImage(os.image).inspect(); }
  catch { await new Promise<void>((res, rej) => docker.pull(os.image, (e: any, st: any) => e ? rej(e) : docker.modem.followProgress(st, (e2: any) => e2 ? rej(e2) : res()))); }

  const password = (await import("crypto")).randomBytes(12).toString("base64url");
  const used = new Set(all.filter(v => v.provider === "docker").map(v => v.sshPort));
  const script = 'export DEBIAN_FRONTEND=noninteractive; if ! command -v sshd >/dev/null 2>&1; then apt-get update -qq && apt-get install -y -qq openssh-server sudo curl wget nano htop ca-certificates >/dev/null 2>&1; fi; mkdir -p /run/sshd; echo "root:$ROOT_PASS" | chpasswd; sed -i "s/^#\\?PermitRootLogin.*/PermitRootLogin yes/; s/^#\\?PasswordAuthentication.*/PasswordAuthentication yes/" /etc/ssh/sshd_config; exec /usr/sbin/sshd -D -e';
  const id = "vps-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  let container: any = null, port = 22000;
  for (let tries = 0; tries < 8 && !container; tries++) {
    while (used.has(port)) port++;
    const host: any = { Memory: ram * 1024 ** 3, MemorySwap: ram * 1024 ** 3, NanoCpus: Math.round(cores * 1e9), PidsLimit: 4096, RestartPolicy: { Name: "unless-stopped" }, PortBindings: { "22/tcp": [{ HostPort: String(port) }] } };
    const make = (h: any) => docker.createContainer({ name: `aura-${id}`, Image: os.image, Cmd: ["bash", "-c", script], Env: [`ROOT_PASS=${password}`], ExposedPorts: { "22/tcp": {} }, HostConfig: h, Labels: { "verse.vps": id } });
    try {
      try { container = await make({ ...host, StorageOpt: { size: `${disk}G` } }); }
      catch (e: any) { if (/storage-opt|storage opt|quota/i.test(String(e?.message))) container = await make(host); else throw e; }
      await container.start();
    } catch (e: any) {
      if (container) { try { await container.remove({ force: true }); } catch {} container = null; }
      if (/port is already allocated|address already in use/i.test(String(e?.message))) { used.add(port); continue; }
      throw e;
    }
  }
  if (!container) throw new Error("Could not find a free SSH port");
  const { getPublicIp } = await import("./domain.js");
  const ip = (await getPublicIp().catch(() => "")) || "127.0.0.1";
  const v: Vps = {
    id, ownerId: owner.id, ownerName: owner.username, orderId: order?.id, name: str(b.name, 50) || (plan ? `${owner.username}-${plan.name}` : `${owner.username}-vps`), planName: plan?.name,
    ip, sshPort: port, sshUser: "root", sshPassEnc: encryptSecret(password), os: os.label, vcpu: cores, ramGB: ram, diskGB: disk, provider: "docker", docker: { containerId: container.id }, createdAt: new Date().toISOString()
  };
  await writeJSON(FILE, [...all, v]);
  if (order) { const orders = await readOrders(); const o: any = orders.find(x => x.id === order.id); if (o) { o.vpsId = v.id; await writeJSON("orders.json", orders); } }
  return { vps: v, password };
}

/* ------------------------------------------------------------------ run commands inside a VPS + sshx link */
/** run a shell command inside the VPS and return its output (docker exec for container VPS, SSH for the others) */
export async function runInVps(v: Vps, cmd: string): Promise<string> {
  if (v.provider !== "docker") return hooks.sshExec(v, cmd);
  const c = dockerOf(v);
  const exec = await c.exec({ Cmd: ["bash", "-lc", cmd], AttachStdout: true, AttachStderr: true });
  const stream: any = await exec.start({ hijack: false, stdin: false });
  return new Promise((resolve, reject) => {
    let out = ""; const dm = dockerHook.get().modem;
    const sink = { write: (b: Buffer) => { out += b.toString(); } } as any;
    try { dm.demuxStream(stream, sink, sink); } catch { stream.on("data", (d: Buffer) => { out += d.toString(); }); }
    stream.on("end", () => resolve(out)); stream.on("close", () => resolve(out)); stream.on("error", reject);
    setTimeout(() => resolve(out), 30000);
  });
}

const SSHX_LINK = /https:\/\/sshx\.io\/s\/[A-Za-z0-9_-]+#[A-Za-z0-9_-]+/;
/** start an sshx session inside the VPS (https://sshx.io) and return its share link */
export async function startSshx(v: Vps): Promise<string> {
  await runInVps(v, 'kill $(cat /tmp/sshx.pid 2>/dev/null) 2>/dev/null; rm -f /tmp/sshx.log; command -v curl >/dev/null 2>&1 || (apt-get update -qq && apt-get install -y -qq curl >/dev/null 2>&1); nohup sh -c "curl -sSf https://sshx.io/get | sh -s run" >/tmp/sshx.log 2>&1 & echo $! >/tmp/sshx.pid');
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 1500));
    const log = (await runInVps(v, "cat /tmp/sshx.log 2>/dev/null")).replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
    const m = SSHX_LINK.exec(log); if (m) return m[0];
    if (/not found|Could not resolve|Failed to connect|error:/i.test(log) && i > 4) throw new Error("sshx could not start inside the VPS (is the internet reachable from it?)");
  }
  throw new Error("sshx did not give a link in time — try again in a minute");
}
