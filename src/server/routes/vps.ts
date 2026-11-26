import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import * as V from "../services/vps.js";

/** /api/vps — the VPS a customer bought (own VPS only; admins see all and attach them to orders). */
const router = Router();
router.use(requireAuth);
router.use(async (_req, _res, next) => { try { await V.bindDocker(); } catch { /* docker optional */ } next(); });
const isStaff = (u: any) => !!u && (u.role === "admin" || u.role === "owner");
const staffOnly = (req: any, res: any, next: any) => isStaff(req.user) ? next() : res.status(403).json({ error: "Forbidden" });
const fail = (res: any, e: any) => res.status(400).json({ error: e?.message || String(e) });
const mine = async (req: any, res: any) => {
  const v = (await V.readVps()).find(x => x.id === req.params.id);
  if (!v || !V.canAccess(req.user, v)) { res.status(404).json({ error: "VPS not found" }); return null; }
  return v;
};

router.get("/", async (req: any, res) => res.json(await V.listFor(req.user)));
router.get("/:id/status", async (req, res) => { const v = await mine(req, res); if (!v) return; res.json(await V.probe(v)); });
router.post("/:id/power", async (req, res) => { const v = await mine(req, res); if (!v) return; try { res.json(await V.power(v, String(req.body?.action || ""))); } catch (e) { fail(res, e); } });
// connection details are for staff only; customers use the terminal in the panel
router.get("/:id/credentials", staffOnly, async (req, res) => { const v = await mine(req, res); if (!v) return; res.json(V.credentials(v)); });
/** start an sshx session inside the VPS and hand back its share link */
router.post("/:id/sshx", async (req, res) => { const v = await mine(req, res); if (!v) return; try { res.json({ url: await V.startSshx(v) }); } catch (e) { fail(res, e); } });

router.get("/os", (_req, res) => res.json(V.OS_LIST));
/** create a real VPS (Linux container with SSH) for a customer */
router.post("/provision", staffOnly, async (req, res) => {
  try {
    const D: any = await import("../services/docker.js");
    if (!(await D.checkDockerAlive(true))) throw new Error("Docker is not running on this host, so a VPS cannot be created here");
    const r = await V.provisionDocker(req.body || {});
    res.json({ ...V.view(r.vps, undefined, true), password: r.password, note: "The first start can take about a minute while the system is prepared." });
  } catch (e) { fail(res, e); }
});
router.post("/", staffOnly, async (req, res) => { try { res.json(V.view(await V.createVps(req.body || {}), undefined, true)); } catch (e) { fail(res, e); } });
router.put("/:id", staffOnly, async (req, res) => { try { res.json(V.view(await V.updateVps(req.params.id, req.body || {}), undefined, true)); } catch (e) { fail(res, e); } });
router.delete("/:id", staffOnly, async (req, res) => { try { await V.deleteVps(req.params.id); res.json({ ok: true }); } catch (e) { fail(res, e); } });

export default router;
