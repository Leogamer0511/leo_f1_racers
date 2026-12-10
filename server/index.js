import http from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, "..", "dist");
const SCORES_FILE = path.join(__dirname, "scores.json");
const PORT = Number(process.env.PORT) || 8787;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    let file = path.join(DIST, urlPath === "/" ? "index.html" : urlPath);
    if (!file.startsWith(DIST)) throw new Error("forbidden");
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    try {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(await readFile(path.join(DIST, "index.html")));
    } catch {
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      res.end("Servidor Leo F1 Racing. Rode 'npm run build' para servir o jogo nesta porta.");
    }
  }
});

const wss = new WebSocketServer({ server });

const TRAFFIC_COLORS = ["#ef4444", "#f59e0b", "#22d3ee", "#a78bfa", "#34d399", "#f472b6", "#e2e8f0"];
const rooms = new Map();
let top = [];
try {
  top = JSON.parse(await readFile(SCORES_FILE, "utf8")).top ?? [];
} catch {}

const saveTop = () => {
  mkdir(path.dirname(SCORES_FILE), { recursive: true })
    .then(() => writeFile(SCORES_FILE, JSON.stringify({ top }, null, 2)))
    .catch(() => {});
};

function broadcast(room, msg, exceptWs = null) {
  const data = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.ws !== exceptWs && p.ws.readyState === 1) p.ws.send(data);
  }
}

function snapshot(room) {
  return {
    t: "players",
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      host: p.host,
      dist: Math.round(p.dist),
      lane: p.lane,
      x: Math.round(p.x * 100) / 100,
      speed: Math.round(p.speed * 10) / 10,
      lapCount: p.lapCount,
      bestLap: p.bestLap,
      crashed: p.crashed,
      place: p.place,
    })),
    traffic: room.traffic.map((t) => ({
      id: t.id, lane: t.lane, d: Math.round(t.d), speed: Math.round(t.speed * 10) / 10, color: t.color,
    })),
  };
}

// simulação de tráfego compartilhado por sala
setInterval(() => {
  for (const room of rooms.values()) {
    const alive = [...room.players.values()].filter((p) => !p.crashed);
    if (alive.length > 0 && room.racing) {
      room.trafficTimer -= 0.1;
      if (room.trafficTimer <= 0 && room.traffic.length < 14) {
        const lanes = [0, 1, 2, 3].filter((l) => l !== room.lastTrafficLane || Math.random() < 0.3);
        const lane = lanes[Math.floor(Math.random() * lanes.length)];
        room.lastTrafficLane = lane;
        const leaderDist = Math.max(...alive.map((p) => p.dist));
        room.traffic.push({
          id: room.nextTrafficId++,
          lane,
          d: leaderDist + 130,
          speed: 3 + Math.random() * 4,
          color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)],
        });
        room.trafficTimer = Math.max(0.5, 1.4 * (room.settings?.trafficMul ?? 1));
      }
      for (const t of room.traffic) t.d += t.speed * 0.1;
      const minDist = Math.min(...alive.map((p) => p.dist));
      room.traffic = room.traffic.filter((t) => t.d > minDist - 20);
    }
    broadcast(room, snapshot(room));
  }
}, 100);

wss.on("connection", (ws) => {
  let room = null;
  let me = null;

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.t === "join") {
      const code = String(msg.room || "SALA").toUpperCase().slice(0, 8);
      if (!rooms.has(code)) {
        rooms.set(code, {
          code, players: new Map(), traffic: [], trafficTimer: 1.2, nextTrafficId: 1,
          lastTrafficLane: -1, crashed: 0, nextId: 1, racing: false, settings: null,
        });
      }
      room = rooms.get(code);
      const id = `${room.code}-${room.nextId++}`;
      me = {
        id,
        ws,
        name: String(msg.name || "Piloto").slice(0, 16),
        color: String(msg.color || "#3b82f6").slice(0, 16),
        host: room.players.size === 0,
        dist: 0,
        lane: 1,
        x: 0,
        speed: 0,
        lapCount: 1,
        bestLap: null,
        crashed: false,
        place: null,
      };
      room.players.set(id, me);
      ws.send(JSON.stringify({ t: "welcome", id, host: me.host, room: code }));
      broadcast(room, snapshot(room));
      return;
    }

    if (!room || !me) return;

    if (msg.t === "state") {
      me.dist = Number(msg.dist) || 0;
      me.lane = Math.max(0, Math.min(3, Number(msg.lane) || 0));
      me.x = Number(msg.x) || 0;
      me.speed = Number(msg.speed) || 0;
      me.lapCount = Number(msg.lapCount) || 1;
      me.bestLap = typeof msg.bestLap === "number" ? msg.bestLap : me.bestLap;
      return;
    }

    if (msg.t === "start") {
      if (!me.host) return;
      const s = msg.settings || {};
      const diff = DIFF_MULT[s.difficulty] ?? 1;
      room.settings = { trackId: String(s.trackId || "bra"), trafficMul: diff };
      room.racing = true;
      room.crashed = 0;
      room.traffic = [];
      room.trafficTimer = 1.2;
      for (const p of room.players.values()) {
        p.crashed = false;
        p.place = null;
        p.dist = 0;
        p.lane = 1;
        p.lapCount = 1;
        p.bestLap = null;
      }
      broadcast(room, { t: "start", settings: { trackId: room.settings.trackId, difficulty: s.difficulty || "normal" } }, ws);
      return;
    }

    if (msg.t === "crash") {
      if (!me.crashed) {
        me.crashed = true;
        me.place = room.players.size - room.crashed;
        room.crashed += 1;
        const score = Number(msg.score) || 0;
        if (score > 0) {
          top.push({ name: me.name, score, room: room.code, at: Date.now() });
          top.sort((a, b) => b.score - a.score);
          top = top.slice(0, 10);
          saveTop();
        }
        broadcast(room, { t: "crash", id: me.id, place: me.place, score });
        broadcast(room, snapshot(room));
        broadcast(room, { t: "top", scores: top });
      }
      return;
    }

    if (msg.t === "chat") {
      broadcast(room, { t: "chat", name: me.name, text: String(msg.text || "").slice(0, 60) });
      return;
    }

    if (msg.t === "top") {
      ws.send(JSON.stringify({ t: "top", scores: top }));
      return;
    }
  });

  ws.on("close", () => {
    if (!room || !me) return;
    room.players.delete(me.id);
    if (room.players.size === 0) {
      rooms.delete(room.code);
    } else {
      if (me.host) {
        const first = room.players.values().next().value;
        first.host = true;
      }
      broadcast(room, snapshot(room));
    }
  });
});

const DIFF_MULT = { facil: 0.7, normal: 1, dificil: 1.3 };

server.listen(PORT, () => {
  console.log(`Servidor Leo F1 Racing na porta ${PORT} (jogo + WebSocket)`);
});
