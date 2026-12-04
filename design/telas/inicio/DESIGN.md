# Tela: Início

> Segue o sistema de [`design/DESIGN.md`](../../DESIGN.md). Print de hoje: [`atual.png`](atual.png).
> Protótipos: `prototipos/variacao-a.html`, `-b`, `-c` → a escolhida vira `prototipos/final.html`.

## Para que serve

É a primeira tela do app e a mais usada. A pessoa precisa fazer **uma coisa**:
**escolher um vídeo comprido e clicar em "Fazer cortes"**. Todo o resto é apoio.

## O que tem hoje (e o que muda)

| Hoje | Problema | No novo |
|---|---|---|
| Quadro cinza "Nenhum vídeo" + botão Procurar + campo de link, separados | Ocupa espaço sem ajudar; são 3 lugares para a mesma coisa | **Uma área só**: soltar o vídeo, clicar para procurar ou colar o link |
| Grupos com moldura do Windows ("Vídeo", "Tipo de vídeo", "Opções") | Visual antigo e pesado | Cartões de vidro, sem molduras com título |
| Botões de opção redondos (fala/gameplay, 3/5/8/10) | Pequenos, difíceis de clicar | Controles segmentados grandes |
| "Fazer cortes" cinza no rodapé, longe de tudo | Quase não aparece; não diz por que está desligado | Botão principal no fluxo, com o motivo quando desligado |
| "Como funciona" cortado embaixo | Some na janela padrão | Só na primeira vez, em 3 passos ilustrados e compactos |
| Barra de status com textos compridos | Ninguém lê | Pílula de status da IA no topo (ver sistema) |

## Conteúdo, de cima para baixo

1. **Barra do topo** (componente do sistema): logo, abas (Cortes · Postagens · Contas, as
   duas últimas só na versão da loja), pílula de status da IA, engrenagem dos Ajustes.
2. **Faixa de atualização** (só quando houver).
3. **Título:** "Qual vídeo vamos cortar?" (sem subtítulo longo).
4. **Área do vídeo** (o coração da tela) — ver estados abaixo.
5. **Tipo de vídeo** — controle segmentado com 2 opções grandes, cada uma com ícone e
   uma linha de explicação:
   - **Com fala** — "Podcast, entrevista, live falada. A IA ouve e escolhe."
   - **Gameplay** — "Jogo, quase sem fala. A IA assiste e escolhe."
   - Ao escolher *Gameplay*, aparece deslizando o campo **"Nome do jogo"** (ex.: GTA VI)
     com a dica "Ajuda a IA a escrever os ganchos". Se o modelo de IA carregado **não tem
     visão**, mostrar aviso âmbar: "O modelo atual não enxerga imagens. Troque nos Ajustes."
6. **Quantos cortes** — segmentado: 3 · 5 · 8 · 10 (padrão 5).
7. **Botão principal "Fazer cortes"** (ícone de tesoura), largura confortável (~280px),
   alinhado à direita do bloco de opções ou centralizado embaixo. Desativado mostra o
   motivo em uma linha: "Escolha um vídeo primeiro" / "Esperando o download terminar".
8. **Meus cortes** (quando já existem resultados): fileira de até 4 cartões com a capa em
   pé (9:16), nome do vídeo, "5 cortes · ontem". Clicar abre os cortes.
   **Primeira vez** (sem resultados): no lugar, "Como funciona" em 3 passos lado a lado,
   com ícone e uma frase cada:
   1. "Escolha o vídeo ou cole o link"
   2. "A IA acha os melhores momentos"
   3. "Os cortes saem em pé, com legenda e capa"
9. **Rodapé discreto** (12px, `--texto-2`): "Use só vídeos de quem deixou você cortar, e
   sempre dê o crédito."

## Estados da área do vídeo (o seletor de estados do protótipo precisa ter todos)

| Estado | Como fica |
|---|---|
| **Vazio** | Área grande (≈ 200px de altura), borda tracejada suave em degradê, ícone de vídeo no centro, "Solte o vídeo aqui ou **clique para procurar**". Embaixo, dentro da mesma área, o campo **"…ou cole o link (YouTube, Instagram, TikTok, Kwai, Twitch)"** com botão *Baixar*. Dica pequena: "Ctrl+V em qualquer lugar também funciona". |
| **Arrastando por cima** | A borda vira contínua com o degradê da marca, o fundo clareia em azul, o ícone sobe e "Pode soltar" aparece. |
| **Lendo o vídeo** | Esqueleto com shimmer no formato do cartão do vídeo. |
| **Vídeo escolhido** | Cartão horizontal: miniatura 16:9 à esquerda (cantos 14px), nome do vídeo (2 linhas no máximo), detalhes "1h 42min · 1920×1080 · 2,3 GB", botões fantasma *Trocar vídeo* e, se ele já foi cortado antes, *Ver os cortes*. |
| **Baixando pelo link** | O cartão do vídeo aparece com a miniatura em esqueleto, o título assim que o site responder, barra de progresso com o texto "Baixando o vídeo: 42%" → "Baixando o som: 80%" → "Juntando vídeo e som…", e *Cancelar*. |
| **Erro no download** | Cartão com borda vermelha suave, ícone, mensagem curta ("Esse vídeo é privado ou foi removido") e *Tentar de novo*. |
| **Sem FFmpeg** (raro) | A tela toda vira um aviso centralizado "Falta instalar uma peça" com o texto do erro. |

## Animações específicas desta tela

- **Entrada:** título, área do vídeo, tipo, quantidade e botão entram em cascata (sistema §6).
- **Área vazia "respirando":** a borda tracejada desliza devagar (dash-offset, 12s) — dá vida
  sem chamar atenção.
- **Soltar o vídeo:** a miniatura "pousa" na área (escala 0.94 → 1 com `--mola`) e o resto
  do cartão aparece em fade.
- **Gameplay:** o campo "Nome do jogo" abre com altura + fade (use `grid-template-rows`
  0fr → 1fr para animar sem medir altura).
- **Fazer cortes:** ao habilitar, o botão dá um brilho que corre uma vez da esquerda para a
  direita. Ao clicar, o botão vira o início da tela "Trabalhando" (View Transition do
  botão para a barra de progresso daquela tela).
- **Meus cortes:** capas aparecem em cascata; no hover, a capa sobe 4px e mostra um ícone de
  play no centro.

## Comportamentos que precisam continuar existindo

- Arrastar um vídeo em cima do **ícone do app** (pup_cortes.exe) abre o app já com o vídeo.
- Clicar em *Baixar* com o campo vazio usa o link que estiver copiado (área de transferência).
  **Novo:** Ctrl+V em qualquer lugar da tela preenche o campo do link.
- O app lembra o último **tipo de vídeo** e o **nome do jogo** escolhidos.
- Se um corte estiver rodando (começou pelo WhatsApp ou fechou a janela no meio), o app abre
  direto na tela "Trabalhando".
- Fechar o app durante um download pede confirmação.

## Funções do Python que a tela usa (para o objeto `api` de mentira)

```js
api.escolherVideo()            // abre a janela do Windows; -> {caminho, nome, duracao, largura, altura, bytes, miniatura} | null
api.infoVideo(caminho)         // para o arrastar-e-soltar; mesmo formato
api.baixarVideo(url)           // inicia; o progresso chega por evento 'download' {etapa, pct, titulo}
api.cancelarDownload()
api.fazerCortes({video, tipo, qtd, jogo})
api.recentes(4)                // -> [{pasta, nome, qtd, quando, capa}]
api.abrirCortes(pasta)
api.statusIA()                 // -> {estado: 'pronta'|'desligada'|'ligando', modelo, temVisao}
```
