import { createRoot } from "react-dom/client";
import "./index.css";

const GAME_URL = "./jogo.html";
const REPO = "https://github.com/Leogamer0511/leo_f1_racers";
const ACTIONS_URL = `${REPO}/actions/workflows/windows-build.yml`;

const features = [
  { icon: "🌍", title: "10 pistas mundiais", text: "Interlagos, Mônaco, Suzuka, Monza, Silverstone, Cingapura à noite e mais — cada uma com cor, curva e clima próprios." },
  { icon: "🏎️", title: "10 pilotos", text: "Escolha seu piloto com estatísticas de velocidade e pilotagem. Cada um muda o jeito do carro na pista." },
  { icon: "🌐", title: "Multiplayer", text: "Crie uma sala, chame os amigos e corram juntos com tráfego sincronizado no servidor e chat rápido." },
  { icon: "⚡", title: "Nitro e itens", text: "Turbo com barra de energia, moedas e itens de velocidade na pista. Use no momento certo!" },
  { icon: "🌧️", title: "Chuva e noite", text: "Pista molhada escorregadia, circuitos noturnos com faróis acesos e iluminação dinâmica." },
  { icon: "🎥", title: "3 câmeras", text: "Terceira pessoa, cockpit ou vista de topo — aperte C e troque durante a corrida." },
  { icon: "🏆", title: "Recordes salvos", text: "Melhor pontuação e melhores voltas por pista ficam gravadas no seu navegador." },
  { icon: "📱", title: "Jogue em todo lugar", text: "No navegador (PC e celular), instalado como app, no Windows e no Android." },
];

const difficulties = [
  {
    name: "Fácil",
    detail: "3 vidas · tráfego leve",
    cls: "border border-emerald-400/30 bg-emerald-500/10",
  },
  {
    name: "Normal",
    detail: "2 vidas · tráfego normal",
    cls: "border border-amber-400/30 bg-amber-500/10",
  },
  {
    name: "Difícil",
    detail: "1 vida · tráfego pesado",
    cls: "border border-rose-400/30 bg-rose-500/10",
  },
];

function Checkers() {
  return (
    <div
      className="h-4 w-full"
      style={{
        backgroundImage:
          "repeating-conic-gradient(#e2e8f0 0% 25%, #020617 0% 50%)",
        backgroundSize: "28px 28px",
      }}
    />
  );
}

function App() {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#0c4a6e,#020617_60%)] text-white">
      {/* Hero */}
      <header className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 pb-16 pt-20 text-center">
        <span className="rounded-full border border-white/15 bg-white/5 px-4 py-1 text-sm text-white/70">
          🏁 Gratuito · Jogue no navegador ou baixe
        </span>
        <h1 className="text-5xl font-black tracking-tight md:text-7xl">
          Leo{" "}
          <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-red-500 bg-clip-text text-transparent">
            Formula Racing
          </span>
        </h1>
        <p className="max-w-xl text-lg text-white/70">
          Corrida de F1 em 3D direto no navegador: largada com luzes, curvas,
          voltas cronometradas, nitro, chuva e multiplayer com os amigos.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a
            href={GAME_URL}
            className="rounded-xl bg-amber-400 px-8 py-4 text-lg font-bold text-slate-950 shadow-[0_0_30px_rgba(251,191,36,0.4)] transition hover:scale-105 hover:bg-amber-300"
          >
            🏎️ JOGAR AGORA
          </a>
          <a
            href={ACTIONS_URL}
            className="rounded-xl border border-white/20 px-8 py-4 text-lg font-semibold text-white/90 transition hover:bg-white/10"
          >
            ⬇️ Baixar para Windows
          </a>
        </div>
        <p className="text-sm text-white/40">
          Sem instalar nada para jogar no navegador · teclado ou botões de toque
        </p>
      </header>

      <Checkers />

      {/* Recursos */}
      <section className="mx-auto max-w-5xl px-4 py-16">
        <h2 className="mb-10 text-center text-3xl font-bold">
          Tudo o que tem dentro 🏎️
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-white/10 bg-white/5 p-5 transition hover:border-amber-300/40 hover:bg-white/10"
            >
              <div className="mb-2 text-3xl">{f.icon}</div>
              <h3 className="mb-1 font-bold">{f.title}</h3>
              <p className="text-sm text-white/60">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dificuldades */}
      <section className="mx-auto max-w-3xl px-4 pb-16 text-center">
        <h2 className="mb-8 text-3xl font-bold">Escolha seu desafio 🔥</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {difficulties.map((d) => (
            <div key={d.name} className={`rounded-2xl p-5 ${d.cls}`}>
              <div className="text-xl font-bold">{d.name}</div>
              <div className="text-sm text-white/60">{d.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Plataformas */}
      <section className="mx-auto max-w-5xl px-4 pb-16">
        <h2 className="mb-8 text-center text-3xl font-bold">
          Onde jogar 🎮
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-6">
            <div className="mb-1 text-2xl">🌐 Navegador</div>
            <p className="mb-4 text-sm text-white/60">
              PC e celular, direto no site. Pode instalar como app (PWA).
            </p>
            <a
              href={GAME_URL}
              className="font-semibold text-emerald-300 hover:underline"
            >
              Jogar agora →
            </a>
          </div>
          <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 p-6">
            <div className="mb-1 text-2xl">🪟 Windows</div>
            <p className="mb-4 text-sm text-white/60">
              Instalador ou versão portátil, gerado automaticamente no GitHub
              Actions.
            </p>
            <a
              href={ACTIONS_URL}
              className="font-semibold text-sky-300 hover:underline"
            >
              Baixar .exe →
            </a>
          </div>
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-6">
            <div className="mb-1 text-2xl">🤖 Android</div>
            <p className="mb-4 text-sm text-white/60">
              A caminho da Play Store! Enquanto isso, jogue pelo navegador no
              celular.
            </p>
            <span className="text-sm font-semibold text-amber-300">
              Em breve 🏁
            </span>
          </div>
        </div>
      </section>

      {/* Multiplayer */}
      <section className="mx-auto max-w-3xl px-4 pb-20">
        <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-purple-500/15 to-sky-500/10 p-8 text-center">
          <h2 className="mb-3 text-2xl font-bold">
            🌐 Corrida com os amigos
          </h2>
          <p className="mx-auto mb-6 max-w-lg text-white/70">
            No menu do jogo, abra a aba <strong>Multiplayer</strong>, crie uma
            sala e mande o código. O anfitrião escolhe a pista e dispara a
            largada — todos correm na mesma pista, ao mesmo tempo!
          </p>
          <a
            href={GAME_URL}
            className="inline-block rounded-xl bg-white/10 px-6 py-3 font-semibold transition hover:bg-white/20"
          >
            Montar a sala →
          </a>
        </div>
      </section>

      <Checkers />

      <footer className="mx-auto flex max-w-5xl flex-col items-center gap-2 px-4 py-10 text-center text-sm text-white/40">
        <div className="text-lg font-bold text-white/70">🏎️ Leo Formula Racing</div>
        <div>
          Feito por{" "}
          <a
            className="text-white/70 hover:underline"
            href="https://github.com/Leogamer0511"
          >
            Leogamer0511
          </a>{" "}
          · código aberto no{" "}
          <a className="text-white/70 hover:underline" href={REPO}>
            GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
