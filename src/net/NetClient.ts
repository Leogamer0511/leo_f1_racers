export type RemotePlayer = {
  id: string;
  name: string;
  color: string;
  host: boolean;
  dist: number;
  lane: number;
  x: number;
  speed: number;
  lapCount: number;
  bestLap: number | null;
  crashed: boolean;
  place: number | null;
};

export type NetTraffic = { id: number; lane: number; d: number; speed: number; color: string };
export type RaceSettings = { trackId: string; difficulty: string };
export type TopScore = { name: string; score: number; room?: string; at?: number };

export type NetEvents = {
  onOpen?: () => void;
  onClose?: () => void;
  onError?: () => void;
  onSnapshot?: (players: RemotePlayer[], traffic: NetTraffic[]) => void;
  onStart?: (settings?: RaceSettings) => void;
  onCrash?: (id: string, place: number) => void;
  onChat?: (name: string, text: string) => void;
  onTop?: (scores: TopScore[]) => void;
};

const SEND_INTERVAL_MS = 100;

export class NetClient {
  id: string | null = null;
  host = false;
  connected = false;

  private ws: WebSocket | null = null;
  private lastSent = 0;
  private ev: NetEvents = {};

  connect(url: string, room: string, name: string, color: string, ev: NetEvents) {
    this.disconnect();
    this.ev = ev;
    try {
      this.ws = new WebSocket(url);
    } catch {
      this.ev.onError?.();
      return;
    }
    this.ws.onopen = () => {
      this.ws?.send(JSON.stringify({ t: "join", room, name, color }));
    };
    this.ws.onmessage = (e) => {
      let m: { t: string; [k: string]: unknown };
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.t === "welcome") {
        this.id = String(m.id);
        this.host = !!m.host;
        this.connected = true;
        this.ev.onOpen?.();
      } else if (m.t === "players") {
        this.ev.onSnapshot?.(m.players as RemotePlayer[], (m.traffic ?? []) as NetTraffic[]);
      } else if (m.t === "start") {
        this.ev.onStart?.(m.settings as RaceSettings | undefined);
      } else if (m.t === "crash") {
        this.ev.onCrash?.(String(m.id), Number(m.place));
      } else if (m.t === "chat") {
        this.ev.onChat?.(String(m.name), String(m.text));
      } else if (m.t === "top") {
        this.ev.onTop?.((m.scores ?? []) as TopScore[]);
      }
    };
    this.ws.onerror = () => {
      this.ev.onError?.();
    };
    this.ws.onclose = () => {
      this.connected = false;
      this.ws = null;
      this.ev.onClose?.();
    };
  }

  disconnect() {
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        /* ignore */
      }
    }
    this.ws = null;
    this.connected = false;
    this.id = null;
    this.host = false;
  }

  sendState(s: { dist: number; lane: number; x: number; speed: number; lapCount: number; bestLap: number | null }) {
    const now = performance.now();
    if (!this.connected || !this.ws || now - this.lastSent < SEND_INTERVAL_MS) return;
    this.lastSent = now;
    try {
      this.ws.send(JSON.stringify({ t: "state", ...s }));
    } catch {
      /* ignore */
    }
  }

  sendStart(settings?: RaceSettings) {
    if (this.connected && this.ws) this.ws.send(JSON.stringify({ t: "start", settings }));
  }

  sendCrash(score: number) {
    if (this.connected && this.ws) this.ws.send(JSON.stringify({ t: "crash", score }));
  }

  sendChat(text: string) {
    if (this.connected && this.ws) this.ws.send(JSON.stringify({ t: "chat", text }));
  }

  requestTop() {
    if (this.connected && this.ws) this.ws.send(JSON.stringify({ t: "top" }));
  }
}
