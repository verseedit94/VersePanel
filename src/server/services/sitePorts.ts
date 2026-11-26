import http from "http";
import { getCfg } from "./site.js";

/**
 * The same panel app can answer on extra ports: one for the website and one for billing (set in Billing → Site).
 * Which page is shown is decided by the port the request arrived on, so panel / website / billing open on three ports.
 */
let appRef: any = null;
const servers = new Map<number, http.Server>();
export const portStatus: Record<number, string> = {};
export const panelPort = () => (process.env.PORT ? parseInt(process.env.PORT, 10) : (process.env.NODE_ENV === "development" ? 3000 : 6767));

export const registerApp = (app: any) => { appRef = app; };

export async function syncPorts() {
  if (!appRef) return;
  const cfg = await getCfg();
  const want = [cfg.websitePort, cfg.billingPort].filter((p, i, a) => p > 0 && p !== panelPort() && a.indexOf(p) === i);
  for (const [p, s] of [...servers]) {
    if (!want.includes(p)) { try { (s as any).closeAllConnections?.(); s.close(); } catch {} servers.delete(p); delete portStatus[p]; }
  }
  for (const p of want) {
    if (servers.has(p)) continue;
    const s = http.createServer(appRef);
    portStatus[p] = "starting";
    s.on("error", (e: any) => { portStatus[p] = e?.code === "EADDRINUSE" ? "port already in use" : `error: ${e?.code || e?.message}`; servers.delete(p); console.error(`[site] port ${p}:`, portStatus[p]); });
    s.listen(p, "0.0.0.0", () => { portStatus[p] = "listening"; console.log(`[site] extra port ${p} is open`); });
    servers.set(p, s);
  }
  if (cfg.websitePort === panelPort() || cfg.billingPort === panelPort()) console.error("[site] a site port equals the panel port and is ignored");
}
