import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NetClient, type RemotePlayer } from "@/net/NetClient";

const LANE_X = [-3.4, -1.15, 1.15, 3.4];
const PLAYER_Z = 4;
const SPAWN_Z = -130;
const LAP_LENGTH = 2500;
const POOL = 12;

type Enemy = { id: number; lane: number; z: number; speed: number; color: string };

type Driver = { id: string; name: string; team: string; color: string; speed: number; handling: number };

const DRIVERS: Driver[] = [
  { id: "vega", name: "Leão Vega", team: "Scuderia Leão", color: "#ef4444", speed: 1.03, handling: 0.95 },
  { id: "nina", name: "Nina Turbo", team: "Equipe Vendaval", color: "#22d3ee", speed: 0.97, handling: 1.08 },
  { id: "bruno", name: "Bruno Kimura", team: "Kimura GP", color: "#f59e0b", speed: 1.0, handling: 1.0 },
  { id: "zoe", name: "Zoe Alpina", team: "Alpina Verde", color: "#34d399", speed: 0.98, handling: 1.05 },
  { id: "duda", name: "Duda Foguete", team: "Foguete Racing", color: "#a78bfa", speed: 1.04, handling: 0.92 },
  { id: "coruja", name: "Max Coruja", team: "Coruja Motors", color: "#e2e8f0", speed: 0.99, handling: 1.03 },
];

const StatBar = ({ label, value }: { label: string; value: number }) => (
  <div className="flex items-center gap-1.5">
    <span className="w-14 text-[10px] uppercase tracking-wide text-white/50">{label}</span>
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full bg-white/70"
        style={{ width: `${Math.round(((value - 0.9) / 0.2) * 100)}%` }}
      />
    </div>
  </div>
);

type GameState = {
  x: number; lane: number; speed: number; distance: number; score: number;
  enemies: Enemy[]; spawnTimer: number; nextId: number; lastLane: number;
  curve: number; curveTarget: number; curveTimer: number;
  lapStart: number; lapCount: number; lastLap: number | null; bestLap: number | null;
  speedMul: number; handling: number;
  lapLength: number; curveMul: number; trafficMul: number;
};

const ENEMY_COLORS = ["#ef4444", "#f59e0b", "#22d3ee", "#a78bfa", "#34d399", "#f472b6", "#e2e8f0"];

type Track = {
  id: string; flag: string; country: string; name: string;
  curve: number; lapLength: number; traffic: number; night: boolean;
  colors: { sky: string; grass: string; road: string; edge: string };
};

const TRACKS: Track[] = [
  {
    id: "bra", flag: "🇧🇷", country: "Brasil", name: "Interlagos",
    curve: 1.0, lapLength: 2500, traffic: 1.0, night: false,
    colors: { sky: "#7dd3fc", grass: "#14532d", road: "#1e293b", edge: "#e2e8f0" },
  },
  {
    id: "mon", flag: "🇲🇨", country: "Mônaco", name: "Monte Carlo",
    curve: 1.35, lapLength: 2200, traffic: 1.15, night: false,
    colors: { sky: "#93c5fd", grass: "#3f6212", road: "#334155", edge: "#f8fafc" },
  },
  {
    id: "jpn", flag: "🇯🇵", country: "Japão", name: "Suzuka",
    curve: 1.25, lapLength: 2700, traffic: 1.0, night: false,
    colors: { sky: "#bfdbfe", grass: "#166534", road: "#1e293b", edge: "#f1f5f9" },
  },
  {
    id: "ita", flag: "🇮🇹", country: "Itália", name: "Monza",
    curve: 0.7, lapLength: 2800, traffic: 1.25, night: false,
    colors: { sky: "#60a5fa", grass: "#15803d", road: "#293548", edge: "#e2e8f0" },
  },
  {
    id: "usa", flag: "🇺🇸", country: "EUA", name: "Austin",
    curve: 1.1, lapLength: 2400, traffic: 1.1, night: false,
    colors: { sky: "#fdba74", grass: "#92400e", road: "#44403c", edge: "#fde68a" },
  },
  {
    id: "uae", flag: "🇦🇪", country: "Emirados Árabes", name: "Yas Marina",
    curve: 1.0, lapLength: 2500, traffic: 0.9, night: true,
    colors: { sky: "#020617", grass: "#0a1a0f", road: "#0f172a", edge: "#64748b" },
  },
];

const curveStars = (t: Track) => {
  const n = Math.max(1, Math.min(5, Math.round(((t.curve - 0.55) / 0.9) * 5)));
  return "★".repeat(n) + "☆".repeat(5 - n);
};

// deslocamento visual da curva, baseado na profundidade z
const curveOffset = (z: number, curve: number) => curve * 0.0015 * z * z;

// Carro estilo F1
function F1Car({ color, headlights }: { color: string; headlights?: boolean }) {
  const wheels = useMemo(
    () => [
      [-0.95, 0.18, 1.35],
      [0.95, 0.18, 1.35],
      [-1.0, 0.2, -1.35],
      [1.0, 0.2, -1.35],
    ],
    []
  );
  return (
    <group>
      <mesh position={[0, 0.28, 1.4]}>
        <boxGeometry args={[0.5, 0.28, 1.6]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.32, -0.4]}>
        <boxGeometry args={[0.85, 0.36, 2.2]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.15, 2.25]}>
        <boxGeometry args={[2.1, 0.08, 0.45]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.75, -1.75]}>
        <boxGeometry args={[1.9, 0.08, 0.5]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.45, -1.75]}>
        <boxGeometry args={[0.1, 0.6, 0.15]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh position={[0, 0.52, -0.1]}>
        <boxGeometry args={[0.5, 0.3, 0.9]} />
        <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.68, 0.25]} rotation={[0.15, 0, 0]}>
        <torusGeometry args={[0.32, 0.05, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      {wheels.map((p, i) => (
        <mesh key={i} position={p as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.36, 0.36, 0.42, 18]} />
          <meshStandardMaterial color="#111827" roughness={0.9} />
        </mesh>
      ))}
      {headlights &&
        [-0.18, 0.18].map((x) => (
          <mesh key={x} position={[x, 0.3, 2.2]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshBasicMaterial color="#fef9c3" />
          </mesh>
        ))}
    </group>
  );
}

// Pista em segmentos para permitir curvas
function Road({
  curveRef,
  curveScaleRef,
  night,
  track,
}: {
  curveRef: React.MutableRefObject<number>;
  curveScaleRef: React.MutableRefObject<number>;
  night: boolean;
  track: Track;
}) {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const segments = useMemo(() => {
    const arr: number[] = [];
    for (let z = 12; z >= -130; z -= 7) arr.push(z);
    return arr;
  }, []);

  useFrame(() => {
    const curve = curveRef.current * curveScaleRef.current;
    groups.current.forEach((g, i) => {
      if (g) g.position.x = curveOffset(segments[i], curve);
    });
  });

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -60]}>
        <planeGeometry args={[240, 280]} />
        <meshStandardMaterial color={night ? "#0a1a0f" : track.colors.grass} />
      </mesh>
      {segments.map((z, i) => (
        <group key={i} ref={(el) => { groups.current[i] = el; }} position={[0, 0, z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <planeGeometry args={[10.6, 7.2]} />
            <meshStandardMaterial color={night ? "#0f172a" : track.colors.road} roughness={0.95} />
          </mesh>
          {[-5.5, 5.5].map((x) => (
            <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, 0]}>
              <planeGeometry args={[0.5, 7.2]} />
              <meshStandardMaterial color={night ? "#64748b" : track.colors.edge} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

function DashLines({
  speedRef,
  curveRef,
  curveScaleRef,
}: {
  speedRef: React.MutableRefObject<number>;
  curveRef: React.MutableRefObject<number>;
  curveScaleRef: React.MutableRefObject<number>;
}) {
  const group = useRef<THREE.Group>(null);
  const lines = useMemo(() => {
    const arr: [number, number][] = [];
    for (let z = -130; z <= 10; z += 8) for (let i = 1; i < 4; i++) arr.push([LANE_X[i] - 1.125, z]);
    return arr;
  }, []);
  useFrame(() => {
    if (!group.current) return;
    const curve = curveRef.current * curveScaleRef.current;
    group.current.children.forEach((child) => {
      child.position.z += speedRef.current * 0.6;
      if (child.position.z > 12) child.position.z -= 144;
      child.position.x = LANE_X[Math.round((child.userData.laneIdx ?? 1))] - 1.125 + curveOffset(child.position.z, curve);
    });
  });
  return (
    <group ref={group}>
      {lines.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.03, z]} rotation={[-Math.PI / 2, 0, 0]} userData={{ laneIdx: (i % 3) + 1 }}>
          <planeGeometry args={[0.14, 4]} />
          <meshBasicMaterial color="#94a3b8" />
        </mesh>
      ))}
    </group>
  );
}

function GameWorld({
  statusRef,
  gameRef,
  onGameOver,
  night,
  driverColor,
}: {
  statusRef: React.MutableRefObject<string>;
  gameRef: React.MutableRefObject<GameState>;
  onGameOver: (score: number, lapInfo: { lastLap: number | null; bestLap: number | null }) => void;
  night: boolean;
  driverColor: string;
}) {
  const playerRef = useRef<THREE.Group>(null);
  const enemiesRef = useRef<THREE.Group>(null);
  const [poolColors, setPoolColors] = useState<string[]>(() => Array(POOL).fill("#ffffff"));

  useFrame((state, delta) => {
    const s = gameRef.current;
    const playing = statusRef.current === "playing";
    const dt = Math.min(delta, 0.05);

    // curvas: alvo muda a cada 6s
    if (playing) {
      s.curveTimer -= dt;
      if (s.curveTimer <= 0) {
        s.curveTarget = Math.random() < 0.3 ? 0 : Math.random() < 0.5 ? -1 : 1;
        s.curveTimer = 5 + Math.random() * 3;
      }
      s.curve += (s.curveTarget - s.curve) * Math.min(1, dt * 0.5);
    }

    if (playing) {
      s.speed = (14 + s.score / 90) * (s.speedMul ?? 1);
      s.distance += s.speed * dt;
      s.score = Math.floor(s.distance * 2);

      // voltas
      if (s.distance - s.lapStart >= (s.lapLength ?? LAP_LENGTH)) {
        const lapTime = (s.distance - s.lapStart) / s.speed;
        s.lastLap = lapTime;
        if (s.bestLap === null || lapTime < s.bestLap) s.bestLap = lapTime;
        s.lapStart = s.distance;
        s.lapCount += 1;
      }

      const targetX = LANE_X[s.lane];
      s.x += (targetX - s.x) * Math.min(1, dt * 10 * (s.handling ?? 1));

      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        const lanes = [0, 1, 2, 3].filter((l) => l !== s.lastLane || Math.random() < 0.3);
        const lane = lanes[Math.floor(Math.random() * lanes.length)];
        s.lastLane = lane;
        s.enemies.push({
          id: s.nextId++,
          lane,
          z: SPAWN_Z,
          speed: 3 + Math.random() * 4,
          color: ENEMY_COLORS[Math.floor(Math.random() * ENEMY_COLORS.length)],
        });
        s.spawnTimer = Math.max(0.5, (1.4 - s.score / 6000) * (s.trafficMul ?? 1));
      }

      for (const e of s.enemies) e.z += (s.speed - e.speed) * dt;
      s.enemies = s.enemies.filter((e: Enemy) => e.z < 12);

      setPoolColors((prev) => {
        let changed = false;
        const next = prev.slice();
        s.enemies.forEach((e: Enemy, i: number) => {
          if (i < POOL && next[i] !== e.color) {
            next[i] = e.color;
            changed = true;
          }
        });
        return changed ? next : prev;
      });

      const hit = s.enemies.some(
        (e: Enemy) => Math.abs(e.z - PLAYER_Z) < 2.4 && Math.abs(LANE_X[e.lane] - s.x) < 1.6
      );
      if (hit) {
        statusRef.current = "over";
        onGameOver(s.score, { lastLap: s.lastLap, bestLap: s.bestLap });
      }
    }

    if (playerRef.current) {
      playerRef.current.position.x = s.x + curveOffset(PLAYER_Z, s.curve);
      playerRef.current.position.y = playing ? 0.08 * Math.sin(state.clock.elapsedTime * 30) : 0;
    }

    if (enemiesRef.current) {
      enemiesRef.current.children.forEach((child, i) => {
        const e = s.enemies[i];
        child.visible = !!e;
        if (!e) return;
        child.position.set(LANE_X[e.lane] + curveOffset(e.z, s.curve), 0, e.z);
      });
    }
  });

  return (
    <>
      <group ref={playerRef} position={[0, 0, PLAYER_Z]} rotation={[0, Math.PI, 0]}>
        <F1Car color={driverColor} headlights={night} />
      </group>
      <group ref={enemiesRef}>
        {poolColors.map((c, i) => (
          <group key={i} visible={false} position={[0, 0, -999]} rotation={[0, Math.PI, 0]}>
            <F1Car color={c} headlights={night} />
          </group>
        ))}
      </group>
    </>
  );
}

function CameraRig({ gameRef }: { gameRef: React.MutableRefObject<GameState> }) {
  useFrame((state) => {
    const s = gameRef.current;
    const targetX = s.x * 0.55 + curveOffset(PLAYER_Z, s.curve);
    state.camera.position.x += (targetX - state.camera.position.x) * 0.08;
    state.camera.lookAt(s.x * 0.4 + s.curve * 2.5, 0.6, -14);
  });
  return null;
}

const REMOTE_POOL = 8;

function RemotePlayers({
  remotesRef,
  gameRef,
  night,
}: {
  remotesRef: React.MutableRefObject<RemotePlayer[]>;
  gameRef: React.MutableRefObject<GameState>;
  night: boolean;
}) {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const [colors, setColors] = useState<string[]>(() => Array(REMOTE_POOL).fill("#ffffff"));

  useFrame(() => {
    const s = gameRef.current;
    const remotes = remotesRef.current;
    let changed = false;
    const next = colors.slice();
    remotes.forEach((r, i) => {
      if (i < REMOTE_POOL && next[i] !== r.color) {
        next[i] = r.color;
        changed = true;
      }
    });
    if (changed) setColors(next);

    groups.current.forEach((g, i) => {
      const r = remotes[i];
      if (!g) return;
      const rel = r && !r.crashed ? r.dist - s.distance : null;
      if (rel === null || rel < -126 || rel > 14) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const z = PLAYER_Z - rel;
      g.position.set(r.x + curveOffset(z, s.curve), 0, z);
    });
  });

  return (
    <group>
      {colors.map((c, i) => (
        <group key={i} ref={(el) => { groups.current[i] = el; }} visible={false} position={[0, 0, -999]} rotation={[0, Math.PI, 0]}>
          <F1Car color={c} headlights={night} />
        </group>
      ))}
    </group>
  );
}

function fmtTime(t: number | null) {
  if (t === null || t === undefined) return "--:--";
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(2).padStart(5, "0");
  return `${m}:${s}`;
}

export default function F1RacingGame() {
  const [status, setStatus] = useState<"menu" | "countdown" | "playing" | "over">("menu");
  const [count, setCount] = useState(5);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [lastLap, setLastLap] = useState<number | null>(null);
  const [bestLap, setBestLap] = useState<number | null>(null);
  const [night, setNight] = useState(false);
  const [muted, setMuted] = useState(false);
  const [driverId, setDriverId] = useState(DRIVERS[0].id);
  const driver = DRIVERS.find((d) => d.id === driverId) ?? DRIVERS[0];
  const [trackId, setTrackId] = useState(TRACKS[0].id);
  const track = TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
  const [mode, setMode] = useState<"solo" | "multi">("solo");
  const [netStatus, setNetStatus] = useState<"off" | "connecting" | "lobby" | "error">("off");
  const [serverUrl, setServerUrl] = useState("ws://localhost:8787");
  const [roomCode, setRoomCode] = useState("SALA1");
  const [playerName, setPlayerName] = useState("Piloto");
  const [players, setPlayers] = useState<RemotePlayer[]>([]);
  const [myPlace, setMyPlace] = useState<number | null>(null);
  const netRef = useRef(new NetClient());
  const remotesRef = useRef<RemotePlayer[]>([]);
  const driverRef = useRef(driver);
  driverRef.current = driver;
  const trackRef = useRef(track);
  trackRef.current = track;
  const [, setTick] = useState(0);

  const statusRef = useRef(status);
  statusRef.current = status;
  const gameRef = useRef<GameState>({
    x: LANE_X[1], lane: 1, speed: 14, distance: 0, score: 0,
    enemies: [], spawnTimer: 0, nextId: 1, lastLane: -1,
    curve: 0, curveTarget: 0, curveTimer: 5,
    lapStart: 0, lapCount: 1, lastLap: null, bestLap: null,
    speedMul: 1, handling: 1,
    lapLength: LAP_LENGTH, curveMul: 1, trafficMul: 1,
  });
  const curveRef = useRef(0);
  const curveScaleRef = useRef(1);
  const speedRef = useRef(14);

  // ===== som de motor =====
  const audioRef = useRef<{ ctx: AudioContext; osc: OscillatorNode; osc2: OscillatorNode; gain: GainNode } | null>(null);
  const startEngine = useCallback(() => {
    if (audioRef.current) return;
    try {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      const ctx: AudioContext = new Ctx();
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      const osc2 = ctx.createOscillator();
      osc2.type = "square";
      osc2.detune.value = 15;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc2.start();
      audioRef.current = { ctx, osc, osc2, gain };
    } catch {
      /* sem áudio */
    }
  }, []);

  const stopEngine = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    try {
      a.osc.stop();
      a.osc2.stop();
      a.ctx.close();
    } catch {}
    audioRef.current = null;
  }, []);

  // tick para som, curva e refs fora do Canvas
  useEffect(() => {
    const hud = setInterval(() => setTick((t) => t + 1), 500);
    return () => clearInterval(hud);
  }, []);

  useEffect(() => {
    let id = 0;
    const loop = () => {
      const s: GameState = gameRef.current;
      speedRef.current = s.speed;
      curveRef.current = s.curve;
      curveScaleRef.current = s.curveMul ?? 1;
      const net = netRef.current;
      if (net.connected && statusRef.current === "playing") {
        net.sendState({ dist: s.distance, lane: s.lane, x: s.x, speed: s.speed, lapCount: s.lapCount, bestLap: s.bestLap });
      }
      const a = audioRef.current;
      if (a) {
        const target = statusRef.current === "playing" ? (muted ? 0 : 0.035) : 0;
        a.gain.gain.setTargetAtTime(target, a.ctx.currentTime, 0.1);
        const freq = 55 + s.speed * 6;
        a.osc.frequency.setTargetAtTime(freq, a.ctx.currentTime, 0.05);
        a.osc2.frequency.setTargetAtTime(freq * 0.5, a.ctx.currentTime, 0.05);
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [muted]);

  useEffect(() => () => stopEngine(), [stopEngine]);

  const runCountdown = useCallback(() => {
    setStatus("countdown");
    setCount(5);
    let n = 5;
    const iv = setInterval(() => {
      n -= 1;
      setCount(n);
      if (n <= 0) {
        clearInterval(iv);
        setStatus("playing");
      }
    }, 700);
  }, []);

  const beginRace = useCallback(() => {
    const d = driverRef.current;
    const t = trackRef.current;
    gameRef.current = {
      x: LANE_X[1], lane: 1, speed: 14, distance: 0, score: 0,
      enemies: [], spawnTimer: 1.2, nextId: 1, lastLane: -1,
      curve: 0, curveTarget: 0, curveTimer: 5,
      lapStart: 0, lapCount: 1, lastLap: null, bestLap: null,
      speedMul: d.speed, handling: d.handling,
      lapLength: t.lapLength, curveMul: t.curve, trafficMul: t.traffic,
    };
    startEngine();
    runCountdown();
  }, [runCountdown, startEngine]);

  const start = useCallback(() => {
    setMyPlace(null);
    if (mode === "multi") netRef.current.sendStart();
    beginRace();
  }, [beginRace, mode]);

  const connectNet = useCallback(() => {
    setNetStatus("connecting");
    setMyPlace(null);
    netRef.current.connect(serverUrl.trim(), roomCode.trim().toUpperCase() || "SALA1", playerName.trim() || "Piloto", driverRef.current.color, {
      onOpen: () => setNetStatus("lobby"),
      onClose: () => {
        setNetStatus("off");
        setPlayers([]);
        remotesRef.current = [];
      },
      onError: () => setNetStatus((st) => (st === "connecting" ? "error" : st)),
      onPlayers: (ps) => {
        setPlayers(ps);
        remotesRef.current = ps.filter((p) => p.id !== netRef.current.id);
      },
      onStart: () => beginRace(),
      onCrash: (id, place) => {
        if (id === netRef.current.id) setMyPlace(place);
      },
    });
    startEngine();
  }, [serverUrl, roomCode, playerName, beginRace, startEngine]);

  const disconnectNet = useCallback(() => {
    netRef.current.disconnect();
    setNetStatus("off");
    setPlayers([]);
    remotesRef.current = [];
    stopEngine();
  }, [stopEngine]);

  useEffect(() => () => netRef.current.disconnect(), []);

  const onGameOver = useCallback((sc: number, lapInfo: { lastLap: number | null; bestLap: number | null }) => {
    setScore(sc);
    setBest((b) => Math.max(b, sc));
    setLastLap(lapInfo.lastLap);
    setBestLap(lapInfo.bestLap);
    if (netRef.current.connected) netRef.current.sendCrash(sc);
    stopEngine();
    setStatus("over");
  }, [stopEngine]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = gameRef.current;
      if (statusRef.current !== "playing") {
        if (e.key === " " && statusRef.current !== "countdown") start();
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "a") s.lane = Math.max(0, s.lane - 1);
      if (e.key === "ArrowRight" || e.key === "d") s.lane = Math.min(3, s.lane + 1);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [start]);

  const move = (dir: -1 | 1) => {
    if (statusRef.current !== "playing") return;
    const s: GameState = gameRef.current;
    s.lane = Math.max(0, Math.min(3, s.lane + dir));
  };

  const skyColor = night ? "#020617" : track.colors.sky;

  return (
    <div className={`min-h-screen p-4 text-white ${night ? "bg-[radial-gradient(circle_at_top,#1e1b4b,#020617)]" : "bg-[radial-gradient(circle_at_top,#0c4a6e,#020617)]"}`}>
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-4">
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold">🏎️ Corrida Turbo 3D - F1</h1>
            <p className="text-sm text-white/60">Setas (ou A/D) para trocar de faixa. Espaço para largar.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-white/10 text-white">🏎️ {driver.name}</Badge>
            <Badge className="bg-white/10 text-white">{track.flag} {track.name}</Badge>
            {netStatus === "lobby" && <Badge className="bg-white/10 text-white">👥 {players.length}</Badge>}
            <Badge className="bg-white/10 text-white">Recorde: {best}</Badge>
            <Badge className="bg-emerald-500/20 text-emerald-200">Volta {gameRef.current.lapCount ?? 1}</Badge>
            <Badge className="bg-purple-500/20 text-purple-200">Melhor volta: {fmtTime(bestLap)}</Badge>
            <Button variant="outline" size="sm" onClick={() => setNight((n) => !n)}>
              {night ? "☀️ Dia" : "🌙 Noite"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setMuted((m) => !m)}>
              {muted ? "🔇 Som" : "🔊 Som"}
            </Button>
          </div>
        </div>

        <div className="relative h-[520px] w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
          <Canvas camera={{ position: [0, 3.4, 9], fov: 62 }}>
            <color attach="background" args={[skyColor]} />
            <fog attach="fog" args={[skyColor, 40, 130]} />
            <ambientLight intensity={night ? 0.35 : 0.7} />
            <directionalLight position={[6, 10, 4]} intensity={night ? 0.5 : 1.4} />
            {night && <pointLight position={[0, 2, PLAYER_Z]} intensity={12} distance={12} color="#fef9c3" />}
            <Road curveRef={curveRef} curveScaleRef={curveScaleRef} night={night} track={track} />
            <DashLines speedRef={speedRef} curveRef={curveRef} curveScaleRef={curveScaleRef} />
            <GameWorld statusRef={statusRef} gameRef={gameRef} onGameOver={onGameOver} night={night} driverColor={driver.color} />
            <RemotePlayers remotesRef={remotesRef} gameRef={gameRef} night={night} />
            <CameraRig gameRef={gameRef} />
          </Canvas>

          {status === "menu" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
              <h2 className="text-3xl font-bold">🏎️ Corrida Turbo 3D</h2>
              <div className="flex gap-2">
                <Button variant={mode === "solo" ? "default" : "outline"} size="sm" onClick={() => setMode("solo")}>🎮 Solo</Button>
                <Button variant={mode === "multi" ? "default" : "outline"} size="sm" onClick={() => setMode("multi")}>🌐 Multiplayer</Button>
              </div>
              <p className="max-w-xs text-center text-sm text-white/70">
                Escolha piloto e pista, largue com luzes, desvie do tráfego e marque a melhor volta!
              </p>
              <p className="text-xs font-semibold uppercase tracking-widest text-white/40">Pilotos</p>
              <div className="grid max-h-48 w-full max-w-md grid-cols-2 gap-2 overflow-y-auto px-1 sm:grid-cols-3">
                {DRIVERS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDriverId(d.id)}
                    className={`flex flex-col gap-1.5 rounded-xl border p-2.5 text-left transition-all ${
                      d.id === driverId
                        ? "border-white/60 bg-white/15 ring-2 ring-white/40"
                        : "border-white/10 bg-black/30 hover:border-white/30 hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30" style={{ backgroundColor: d.color }} />
                      <span className="truncate text-xs font-bold text-white">{d.name}</span>
                    </div>
                    <span className="truncate text-[10px] text-white/50">{d.team}</span>
                    <StatBar label="Vel" value={d.speed} />
                    <StatBar label="Ctrl" value={d.handling} />
                  </button>
                ))}
              </div>
              <p className="text-xs font-semibold uppercase tracking-widest text-white/40">Pistas</p>
              <div className="grid max-h-40 w-full max-w-md grid-cols-2 gap-2 overflow-y-auto px-1 sm:grid-cols-3">
                {TRACKS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTrackId(t.id);
                      setNight(t.night);
                    }}
                    className={`flex flex-col gap-0.5 rounded-xl border p-2.5 text-left transition-all ${
                      t.id === trackId
                        ? "border-white/60 bg-white/15 ring-2 ring-white/40"
                        : "border-white/10 bg-black/30 hover:border-white/30 hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{t.flag}</span>
                      <span className="truncate text-xs font-bold text-white">{t.country}</span>
                    </div>
                    <span className="truncate text-[10px] text-white/50">{t.name}</span>
                    <span className="text-[10px] text-amber-200">{curveStars(t)}</span>
                    {t.night && <span className="text-[9px] uppercase tracking-wide text-indigo-300">🌙 Noturna</span>}
                  </button>
                ))}
              </div>
              {mode === "multi" && (
                <div className="flex w-full max-w-md flex-col gap-2 rounded-xl border border-white/10 bg-black/40 p-3">
                  <div className="flex gap-2">
                    <input
                      className="h-8 min-w-0 flex-1 rounded-md border border-white/20 bg-black/40 px-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/40"
                      value={serverUrl}
                      onChange={(e) => setServerUrl(e.target.value)}
                      placeholder="ws://servidor:8787"
                    />
                    <input
                      className="h-8 w-24 rounded-md border border-white/20 bg-black/40 px-2 text-xs uppercase text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/40"
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value)}
                      placeholder="Sala"
                    />
                  </div>
                  <input
                    className="h-8 w-full rounded-md border border-white/20 bg-black/40 px-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/40"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Seu nome"
                  />
                  {netStatus === "lobby" ? (
                    <>
                      <div className="text-center text-xs text-white/70">
                        👥 {players.map((p) => `${p.name}${p.host ? " 👑" : ""}`).join(" · ")}
                      </div>
                      {netRef.current.host ? (
                        <Button size="sm" onClick={start}>🏁 Largar a corrida</Button>
                      ) : (
                        <div className="text-center text-xs text-white/50">Aguardando o anfitrião largar…</div>
                      )}
                      <Button size="sm" variant="outline" onClick={disconnectNet}>Desconectar</Button>
                    </>
                  ) : (
                    <Button size="sm" onClick={connectNet}>
                      {netStatus === "connecting" ? "Conectando…" : netStatus === "error" ? "Tentar de novo" : "Conectar"}
                    </Button>
                  )}
                  <p className="text-center text-[10px] text-white/40">Rode o servidor com: npm run server</p>
                </div>
              )}
              {mode === "solo" && <Button size="lg" onClick={start}>Largar</Button>}
            </div>
          )}

          {status === "countdown" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-black/70 backdrop-blur-sm">
              {/* luzes de largada da F1 */}
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className={`h-10 w-10 rounded-full border-2 border-white/30 ${
                      5 - count >= i ? "bg-red-500 shadow-[0_0_20px_#ef4444]" : "bg-white/10"
                    }`}
                  />
                ))}
              </div>
              <h2 className="text-5xl font-black tracking-widest">{count > 0 ? count : "GO! 🏁"}</h2>
            </div>
          )}

          {status === "over" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/70 backdrop-blur-sm">
              <h2 className="text-2xl font-bold">💥 Bateu!</h2>
              <p className="text-lg">Pontuação: <span className="font-bold text-amber-300">{score}</span></p>
              <p className="text-sm text-white/70">Última volta: {fmtTime(lastLap)} · Melhor volta: {fmtTime(bestLap)}</p>
              {myPlace !== null && <Badge className="bg-sky-500/20 text-sky-200">🏁 {myPlace}º lugar de {players.length}</Badge>}
              {score >= best && score > 0 && <Badge className="bg-amber-500/20 text-amber-200">🏆 Novo recorde!</Badge>}
              <Button size="lg" onClick={mode === "multi" ? () => setStatus("menu") : start}>
                {mode === "multi" ? "Voltar ao lobby" : "Correr de novo"}
              </Button>
            </div>
          )}
        </div>

        <div className="flex w-full gap-3 md:hidden">
          <Button className="flex-1 py-6 text-2xl" variant="outline" onPointerDown={() => move(-1)}>◀</Button>
          <Button className="flex-1 py-6 text-2xl" variant="outline" onPointerDown={() => move(1)}>▶</Button>
        </div>
      </div>
    </div>
  );
}
