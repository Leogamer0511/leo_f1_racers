import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT) || 8787;
const wss = new WebSocketServer({ port: PORT });

const rooms = new Map();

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
  };
}

setInterval(() => {
  for (const room of rooms.values()) broadcast(room, snapshot(room));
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
      if (!rooms.has(code)) rooms.set(code, { code, players: new Map(), crashed: 0, nextId: 1 });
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
      room.crashed = 0;
      for (const p of room.players.values()) {
        p.crashed = false;
        p.place = null;
        p.dist = 0;
        p.lane = 1;
        p.lapCount = 1;
        p.bestLap = null;
      }
      broadcast(room, { t: "start" }, ws);
      return;
    }

    if (msg.t === "crash") {
      if (!me.crashed) {
        me.crashed = true;
        me.place = room.players.size - room.crashed;
        room.crashed += 1;
        broadcast(room, { t: "crash", id: me.id, place: me.place, score: Number(msg.score) || 0 });
        broadcast(room, snapshot(room));
      }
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

console.log(`Servidor multiplayer rodando na porta ${PORT}`);
