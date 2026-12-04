# pup_cortes — Design System

> Documento-base do redesign. Vale para **todas** as telas do app.
> Cada tela tem o seu próprio `DESIGN.md` em `design/telas/<tela>/`, que detalha
> conteúdo, estados e animações daquela tela e **segue as regras daqui**.
>
> Quem lê: o Antigravity (protótipos), o Claude Code (implementação) e o dono do app.

---

## 1. Visão

**"Névoa"**: um app leve, claro e calmo, que parece flutuar. Superfícies translúcidas
sobre um fundo com um degradê azul-ciano muito suave e vivo, cantos bem arredondados,
sombras difusas e movimento em tudo, sempre discreto.

O app é usado por gente que **não é técnica** (o LEIA-ME fala em "peça para um adulto").
Então o visual é moderno e diferente, mas cada tela tem **uma ação principal óbvia**
e textos curtos em português simples.

Três palavras: **leve · fluido · confiante**.

O que **não** queremos: cara de Windows 7 (o app atual), painel de controle cheio de
caixinhas, tema escuro "gamer" carregado, neon, excesso de ícones.

---

## 2. Decisão técnica (importante para os protótipos)

O app atual é **Tkinter**, que não faz bem degradê, transparência, sombra ou animação suave.
Para chegar no visual pedido, a interface nova será **HTML/CSS/JS dentro de uma janela
nativa** (pywebview + WebView2 do Windows, que já vem no Windows 10/11). O Python continua
fazendo todo o trabalho (cortes, IA, downloads); a página só mostra e chama funções.

Consequência boa: **o protótipo HTML que o Antigravity fizer vira a tela de verdade**.
Por isso os protótipos precisam seguir as regras abaixo.

### Regras para os protótipos HTML
- **HTML + CSS + JavaScript puro.** Sem React/Vue/Tailwind por CDN, sem etapa de build.
  Pode usar CSS moderno à vontade (variáveis, `@container`, `:has()`, `color-mix()`,
  `backdrop-filter`, View Transitions API): o WebView2 é Chromium atualizado.
- **Funciona sem internet.** Nada de fonte, ícone ou script carregado de fora.
  Ícones: SVG inline (estilo [Lucide](https://lucide.dev), traço 1.75px).
- **Um arquivo por variação** (`variacao-a.html`), com CSS e JS dentro.
- **Dados de mentira realistas** (nomes de vídeo, tamanhos em GB, modelos reais da lista).
- **Seletor de estados** fixo no canto (só no protótipo): botões para alternar entre os
  estados da tela (vazio, carregando, erro, etc.). Ver o `DESIGN.md` de cada tela.
- **Tamanho da janela:** 980 × 760 (padrão) e precisa funcionar em 880 × 680 (mínimo).
  Testar também com zoom de 125% e 150% do Windows.
- Todas as funções que no app real chamam o Python devem ficar num objeto `api` de mentira
  no topo do script (ex.: `api.escolherVideo()`, `api.baixarModelo(id)`), retornando
  Promises com atraso simulado. Assim a troca pela ponte real é direta.

---

## 3. Cores

Base: as cores do site da loja (nextlevelpc.com.br): azul `#2563EB`, ciano `#00D4FF`,
marinho `#0F172A`. Tema **claro** (o escuro pode vir depois, já prever variáveis).

```css
:root {
  /* fundo e superfícies */
  --fundo:            #F5F8FD;                 /* atrás de tudo */
  --fundo-aurora:     radial-gradient(1200px 600px at 10% -10%, #DCEBFF 0%, transparent 60%),
                      radial-gradient(900px 500px at 110% 10%, #D6F7FF 0%, transparent 55%),
                      radial-gradient(800px 600px at 50% 120%, #EEE9FF 0%, transparent 60%);
  --vidro:            rgba(255, 255, 255, 0.68);  /* cartões translúcidos */
  --vidro-forte:      rgba(255, 255, 255, 0.86);  /* menus, modais */
  --vidro-borda:      rgba(255, 255, 255, 0.9);   /* filete claro em cima do vidro */
  --linha:            rgba(15, 23, 42, 0.07);     /* divisórias e bordas */

  /* texto */
  --texto:            #0F172A;
  --texto-2:          #475569;   /* secundário */
  --texto-3:          #94A3B8;   /* dicas, placeholders (nunca em texto importante) */

  /* marca */
  --azul:             #2563EB;
  --azul-forte:       #1D4ED8;
  --ciano:            #00D4FF;
  --marinho:          #0F172A;
  --degrade-marca:    linear-gradient(135deg, #2563EB 0%, #3B82F6 45%, #00D4FF 100%);
  --azul-suave:       #EAF1FF;   /* fundo de item selecionado */

  /* estados */
  --verde:            #16A34A;  --verde-suave:    #E8F8EE;
  --ambar:            #D97706;  --ambar-suave:    #FFF5E1;
  --vermelho:         #DC2626;  --vermelho-suave: #FDECEC;
}
```

- Contraste mínimo: **4.5:1** para texto, **3:1** para ícones e bordas de controles.
  `--texto-3` só em placeholder e legenda pequena de apoio.
- Verde = pronto/carregado. Âmbar = atenção (modelo fraco, lento). Vermelho = erro ou
  "pode travar". Nunca usar cor sozinha: sempre com ícone ou texto.
- O degradê da marca é **raro**: só no botão principal da tela, na barra de progresso e
  em detalhes pequenos (anel do logo, indicador da aba). Não pintar cartões inteiros.

---

## 4. Tipografia

Fonte do sistema, nada para baixar:

```css
font-family: "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;  /* texto */
font-family: "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif; /* títulos */
```

| Uso | Tamanho / peso | Observação |
|---|---|---|
| Título da tela | 26px / 600 | `letter-spacing: -0.02em`, fonte Display |
| Título de cartão | 16px / 600 | |
| Texto | 14px / 400 | `line-height: 1.5` |
| Rótulo de campo | 13px / 500 | `--texto-2` |
| Dica / legenda | 12.5px / 400 | `--texto-2` |
| Número em destaque | 28–40px / 600 | `font-variant-numeric: tabular-nums` (GB, %, tempo) |

Português do Brasil, frases curtas, sem jargão ("modelo de IA" pode; "quantização", "VRAM",
"GGUF" só em área "Avançado").

---

## 5. Forma, espaço e profundidade

- **Grade de 4px.** Espaços comuns: 8, 12, 16, 24, 32, 48.
- **Cantos:** controles 12px · cartões 20px · modais 24px · chips e pílulas 999px.
- **Cartão de vidro:**
  ```css
  background: var(--vidro);
  backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid var(--linha);
  box-shadow: 0 1px 0 var(--vidro-borda) inset,
              0 8px 24px -12px rgba(15, 23, 42, 0.12),
              0 2px 6px -2px rgba(15, 23, 42, 0.05);
  border-radius: 20px;
  ```
- **Elevação ao passar o mouse:** sobe 2px e a sombra abre um pouco. Só em itens clicáveis.
- Margem da janela: 24px (32px quando a janela for larga). Largura máxima do conteúdo: 920px.

---

## 6. Movimento (a parte que diferencia)

Princípio: **tudo se move, nada atrapalha.** Animação explica o que mudou; nunca
segura o usuário esperando.

```css
:root {
  --rapido: 140ms;   /* hover, press, foco */
  --medio:  240ms;   /* abrir/fechar, trocar estado */
  --lento:  420ms;   /* entrada de tela, elementos grandes */
  --suave:  cubic-bezier(0.2, 0.8, 0.2, 1);      /* padrão (sai rápido, pousa macio) */
  --mola:   cubic-bezier(0.34, 1.56, 0.64, 1);   /* leve "quique": chips, checks, toasts */
}
```

Regras:
- Animar só `transform` e `opacity` (e `filter` em casos pontuais). Nunca `width/height/top`
  em loop. Tudo a 60 fps numa placa de vídeo comum.
- **Entrada de tela:** os blocos aparecem em cascata (fade + subir 8px), 40ms entre cada.
- **Troca de tela:** View Transitions (cross-fade + leve escala 0.98 → 1).
- **Botões:** hover clareia; ao clicar, `scale(0.97)` por 100ms.
- **Números que mudam** (GB baixados, %, memória) contam até o valor, não pulam.
- **Carregando:** esqueleto com brilho passando (shimmer), nunca tela vazia com "Conferindo...".
- **Progresso:** barra com degradê da marca e um brilho que corre por cima; ao terminar,
  vira um check verde com "quique" (`--mola`).
- **Fundo vivo:** o degradê do fundo (`--fundo-aurora`) se desloca devagar (ciclo de 40s,
  amplitude pequena). Quase imperceptível; dá a sensação de "névoa".
- **Indicador de status da IA:** ponto que "respira" (pulso de opacidade 2s) quando ligada;
  gira um anel fino quando está carregando.
- **Acessibilidade:** com `prefers-reduced-motion: reduce`, desligar fundo vivo, cascata e
  "quique"; manter só cross-fades de até 150ms.

---

## 7. Componentes (comuns às telas)

| Componente | Descrição |
|---|---|
| **Barra do topo** | Vidro claro, 64px. Logo (o `app_arquivos/icone_grande.png`) + "pup_cortes" à esquerda; abas no centro/direita como **pílula com indicador deslizante** (Cortes · Postagens · Contas — as duas últimas só existem na versão da loja); à direita, a **pílula de status da IA** (ponto colorido + "IA pronta" / "IA desligada" / "Ligando IA…"; clicar abre os Ajustes na seção IA) e o botão de Ajustes (engrenagem). |
| **Faixa de atualização** | Aparece deslizando de cima, embaixo da barra: "Atualização disponível (versão X)" · *Ver novidades* · botão *Atualizar agora* · *Depois*. Fundo `--ambar-suave` translúcido. |
| **Botão principal** | Degradê da marca, texto branco, 44px de altura, cantos 12px, sombra azulada suave. Um por tela. Desativado: cinza claro **com o motivo** embaixo ("Escolha um vídeo primeiro"). |
| **Botão secundário** | Vidro com borda `--linha`, texto `--texto`. |
| **Botão fantasma** | Só texto azul, fundo aparece no hover. Substitui os "links sublinhados" de hoje. |
| **Controle segmentado** | Pílula com opções; a selecionada tem um "deslizador" branco que corre entre elas (`--mola`). Usado em: tipo de vídeo, quantos cortes. |
| **Campo de texto** | 44px, fundo branco 80%, borda `--linha`; foco = anel azul de 3px com 25% de opacidade. Rótulo em cima. |
| **Chip** | Pílula pequena com ícone: `Recomendado` (degradê), `Compatível` (verde), `Fraco` (âmbar), `Pode travar` (vermelho), `Só fala` (cinza), `Pensa antes` (âmbar). |
| **Medidor** | Barra fina arredondada com rótulo e número (memória da placa, RAM, download). |
| **Toast** | Canto inferior direito, vidro forte, entra com `--mola`, some em 4s. Substitui o "aviso rápido" da barra de status. |
| **Modal / painel lateral** | Fundo escurece 30% + desfoque 6px; painel entra deslizando. Fecha com Esc e clicando fora. |
| **Esqueleto** | Blocos `--linha` com shimmer, no formato do conteúdo que vai chegar. |
| **Barra de status (rodapé)** | Some. O que ela mostra hoje vai para a pílula de status da IA (topo) e para toasts. O lembrete "Use só vídeos de quem deixou você cortar…" vai para um rodapé discreto de 12px na tela inicial. |

---

## 8. Telas

| Tela | Documento | Situação |
|---|---|---|
| Início (escolher vídeo e fazer cortes) | [`telas/inicio/DESIGN.md`](telas/inicio/DESIGN.md) | **Fazer agora** |
| Ajustes (incluindo a IA local) | [`telas/ajustes/DESIGN.md`](telas/ajustes/DESIGN.md) | **Fazer agora** |
| Trabalhando (andamento dos cortes) | — | Depois, no mesmo estilo |
| Pronto (cortes prontos) | — | Depois |
| Erro | — | Depois |
| Postagens e Contas (só versão da loja) | — | Depois |

---

## 9. Fluxo de trabalho Antigravity + Claude Code

1. **Antigravity** lê este arquivo + o `DESIGN.md` da tela + o print `atual.png` e gera
   **3 variações** em `design/telas/<tela>/prototipos/variacao-a.html` (b, c).
   O prompt pronto está em [`PROMPT_ANTIGRAVITY.md`](PROMPT_ANTIGRAVITY.md).
2. **Você** abre as variações, escolhe uma (ou mistura) e pede ajustes ao Antigravity até
   gostar. A escolhida vira `prototipos/final.html`.
3. **Claude Code** transforma o `final.html` na tela real: liga os botões às funções do
   Python, confere no app de verdade com prints e compara com o protótipo.
4. Só **um** dos dois mexe por vez. O Antigravity mexe só dentro de `design/`; o código
   do app (`app_cortes.pyw`, `controle.py`, a interface nova) fica com o Claude Code.
5. Trabalhe num ramo do Git (`git checkout -b novo-design`). O app atual continua
   funcionando até a interface nova estar completa.
