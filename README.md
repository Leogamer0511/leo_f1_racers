# 🏎️ Leo Formula Racing — Corrida Turbo 3D

Jogo de corrida F1 em 3D com multiplayer, feito com React, TypeScript, [react-three-fiber](https://docs.pmnd.rs/react-three-fiber) e Tailwind CSS.

## Como jogar

- **Setas ← →** (ou **A/D**): trocar de faixa
- **Shift** (ou **N**): nitro
- **C**: alterna câmera (perseguição / cockpit / vista de cima)
- **Espaço**: largar
- No celular: botões ◀ ⚡ ▶ na parte de baixo da tela

## Recursos

- Largada estilo F1 com luzes e contagem regressiva
- **10 pilotos** selecionáveis com atributos de velocidade e controle
- **10 pistas** de países diferentes, com cores próprias, curvas, extensão de volta e nível de tráfego — incluindo noturnas
- **3 dificuldades**: Fácil (3 vidas), Normal (2), Difícil (1) — mudam tráfego e velocidade
- **Vidas e invencibilidade**: ao bater, você perde uma vida e fica invulnerável por 2,5s
- **Nitro** (⚡): carrega com o tempo e dá um boost de velocidade com efeito de câmera
- **Itens na pista**: moedas (+25 pontos) e turbo (recarrega o nitro)
- **Modo chuva**: partículas e pista escorregadia (menos controle)
- **3 câmeras** e minimapa ao vivo
- **Recordes salvos** no navegador (geral e por pista)
- **Efeitos sonoros** sintetizados (motor, largada, batida, moeda, nitro, volta)
- Cenário lateral com árvores e arquibancadas, sombras e flash na batida
- **Multiplayer** com salas: tráfego sincronizado no servidor (corrida justa), chat rápido, corrida ao vivo no placar final e **ranking global** persistido no servidor
- **PWA**: instalável no celular e funciona offline (service worker)
- **Deploy automático no GitHub Pages** via GitHub Actions

## Rodando localmente

```bash
npm install
npm run dev
```

Abra http://localhost:5173 no navegador.

## Multiplayer

O mesmo servidor entrega o jogo (estático) e o WebSocket — um serviço só:

```bash
npm run build
npm run server   # porta 8787 (mude com PORT)
```

Abra http://localhost:8787 em duas abas, escolha 🌐 Multiplayer, use o mesmo código de sala e conecte. O anfitrião (👑) dispara a largada com a pista e dificuldade escolhidos.

### Hospedando online

- **Render/Railway/Fly**: o repositório inclui `render.yaml` — o servidor sobe com o jogo e o WebSocket na mesma porta (use `wss://seu-servidor` no campo de servidor)
- **GitHub Pages**: o workflow `.github/workflows/deploy.yml` publica o front automaticamente em cada push (ative Pages em *Settings → Pages → Source: GitHub Actions*). Para o multiplayer nesse caso, hospede o servidor separadamente e informe o endereço `wss://...`

## Build de produção

```bash
npm run build
```
