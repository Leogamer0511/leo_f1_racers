# 🏎️ Leo Formula Racing— Corrida Turbo 3D

Jogo de corrida F1 em 3D feito com React, TypeScript, [react-three-fiber](https://docs.pmnd.rs/react-three-fiber) e Tailwind CSS.

## Como jogar

- **Setas ← →** (ou **A/D**): trocar de faixa
- **Espaço**: largar
- No celular, use os botões ◀ ▶ na parte de baixo da tela

## Recursos

- Largada estilo F1 com luzes e contagem regressiva
- 6 pilotos selecionáveis com atributos de velocidade e controle
- 6 pistas de países diferentes (Brasil, Mônaco, Japão, Itália, EUA e Emirados Árabes), cada uma com cores próprias, curvas, extensão de volta e nível de tráfego — incluindo uma corrida noturna
- Pista com curvas dinâmicas
- Voltas cronometradas (melhor volta e última volta)
- Tráfego de oponentes com cores variadas
- Modo dia/noite
- Som de motor sintetizado (Web Audio API), com mudo
- Recorde salvo na sessão
- Controles de teclado e toque (mobile)

## Rodando localmente

```bash
npm install
npm run dev
```

Abra http://localhost:5173 no navegador.

## Build de produção

```bash
npm run build
npm run preview
```

## 🌐 Multiplayer

O jogo tem modo multiplayer com salas (corrida fantasma: as posições dos outros jogadores são sincronizadas ~10x/s; o tráfego é simulado localmente em cada tela).

### Rodando o servidor

```bash
npm run server
```

O servidor WebSocket sobe na porta `8787` (mude com a variável `PORT`).

### Jogando

1. Inicie o servidor (`npm run server`) em um terminal
2. Abra o jogo em duas abas/máquinas
3. No menu, escolha **🌐 Multiplayer**, informe o endereço do servidor (`ws://localhost:8787`), o código da sala e seu nome
4. O primeiro a conectar é o anfitrião (👑) e dispara a largada para todos
5. Ao bater, cada jogador recebe sua posição final (1º = último sobrevivente)

### Hospedando online

Faça deploy de `server/index.js` em qualquer host Node (Render, Railway, Fly.io, etc.) e use o endereço `wss://seu-servidor` no campo de servidor do jogo.
