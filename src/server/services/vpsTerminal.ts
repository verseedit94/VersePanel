import { readVps, canAccess, credentials, dockerHook } from "./vps.js";

/**
 * Web terminal for a customer's own VPS (browser xterm ⇄ socket.io ⇄ shell).
 *  - container VPS: a shell is opened with docker exec — no SSH, IP or password involved
 *  - other VPS:     an SSH shell with the stored login (the password never leaves the server)
 */
export function attachVpsTerminal(socket: any) {
  let stream: any = null; let conn: any = null; let resize: ((cols: number, rows: number) => void) | null = null;
  const close = () => { try { stream?.end(); } catch {} try { stream?.destroy?.(); } catch {} try { conn?.end(); } catch {} stream = null; conn = null; resize = null; };
  const clamp = (p: any) => ({ cols: Math.max(20, Math.min(300, Number(p?.cols) || 80)), rows: Math.max(5, Math.min(100, Number(p?.rows) || 24)) });

  socket.on("vps:open", async (p: any) => {
    close();
    try {
      const v = (await readVps()).find(x => x.id === String(p?.id));
      if (!v || !canAccess(socket.user, v)) return socket.emit("vps:error", "VPS not found");
      const { cols, rows } = clamp(p);

      if (v.provider === "docker") {
        const docker = dockerHook.get();
        const container = docker.getContainer(v.docker!.containerId);
        const info = await container.inspect();
        if (!info?.State?.Running) return socket.emit("vps:error", "The VPS is stopped — start it first.");
        const exec = await container.exec({ Cmd: ["bash", "-l"], AttachStdin: true, AttachStdout: true, AttachStderr: true, Tty: true, Env: ["TERM=xterm-256color", `COLUMNS=${cols}`, `LINES=${rows}`] });
        const s = await exec.start({ hijack: true, stdin: true, Tty: true });
        stream = s;
        resize = (c, r) => { exec.resize({ w: c, h: r }).catch(() => {}); };
        resize(cols, rows);
        s.on("data", (d: Buffer) => socket.emit("vps:data", d));
        s.on("end", () => { socket.emit("vps:closed"); close(); });
        s.on("error", () => { socket.emit("vps:closed"); close(); });
        socket.emit("vps:ready");
        return;
      }

      const { Client } = await import("ssh2");
      const c = new Client(); conn = c;
      c.on("ready", () => c.shell({ term: "xterm-256color", cols, rows }, (err: any, s: any) => {
        if (err) return socket.emit("vps:error", err.message);
        stream = s;
        resize = (cc, rr) => { try { s.setWindow(rr, cc, 0, 0); } catch {} };
        s.on("data", (d: Buffer) => socket.emit("vps:data", d));
        s.stderr?.on("data", (d: Buffer) => socket.emit("vps:data", d));
        s.on("close", () => { socket.emit("vps:closed"); close(); });
        socket.emit("vps:ready");
      }));
      c.on("error", (e: any) => socket.emit("vps:error", e.level === "client-authentication" ? "Terminal login failed — ask support to fix the VPS login." : e.message));
      const cr = credentials(v);
      c.connect({ host: cr.ip, port: cr.port, username: cr.user, password: cr.password, readyTimeout: 15000 });
    } catch (e: any) { socket.emit("vps:error", e?.message || "Could not open the terminal"); }
  });
  socket.on("vps:input", (d: any) => { if (stream && (typeof d === "string" || Buffer.isBuffer(d))) stream.write(d); });
  socket.on("vps:resize", (p: any) => { const { cols, rows } = clamp(p); try { resize?.(cols, rows); } catch {} });
  socket.on("vps:close", close);
  socket.on("disconnect", close);
}
