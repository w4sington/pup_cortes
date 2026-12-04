# Tela: Ajustes

> Segue o sistema de [`design/DESIGN.md`](../../DESIGN.md). Print de hoje: [`atual.png`](atual.png).
> Protótipos: `prototipos/variacao-a.html`, `-b`, `-c` → a escolhida vira `prototipos/final.html`.

## Para que serve

Mudar o jeito dos cortes (cor da legenda, crédito, quantidade, assunto do canal) e cuidar
da **inteligência artificial local** (baixar, carregar e trocar o modelo). A parte da IA é
a mais importante e a mais confusa hoje.

## O que tem hoje (e o que muda)

| Hoje | Problema | No novo |
|---|---|---|
| Janela separada, comprida, com rolagem | Tudo empilhado; a parte da IA fica no fim | **Painel que desliza da direita** sobre o app (≈ 720px de largura, ou tela cheia em janela pequena), com **menu lateral** de seções |
| 4 molduras do Windows | Visual antigo | Seções com título grande e cartões de vidro |
| IA: campo de pasta + lista + 4 botões + 2 links soltos + 3 linhas de status pequenas | Ninguém entende o que fazer | **Cartão de status** no topo + **meus modelos** + **catálogo para baixar** |
| "Baixar modelo…" abre outra janela com tabela | Mais uma janela | Catálogo **dentro** da seção, em cartões, com o download acontecendo no próprio cartão |
| Salvar / Cancelar fixos embaixo | Salva tudo de uma vez | Barra "Alterações não salvas · Descartar · Salvar" que **só aparece quando algo mudou** |

## Estrutura

Menu lateral (ícone + nome; a seção ativa tem fundo `--azul-suave` e um indicador que desliza):

1. **Legenda** · 2. **Cortes** · 3. **Inteligência artificial** · 4. **Baixador de vídeos** · 5. **Sobre**

Abrir os Ajustes pela pílula de status da IA leva direto para a seção 3.

### 1. Legenda
- **Cor da palavra em destaque:** 9 bolinhas de cor, as mesmas que saem no vídeo
  (`cortes.py`, `CORES_RGB`): amarelo `#FFE600`, verde `#3CFF3C`, vermelho `#FF3232`,
  azul `#28A0FF`, laranja `#FF8C00`, rosa `#FF69B4`, roxo `#AA50FF`, ciano `#00E6FF`,
  branco `#FFFFFF`. A escolhida tem anel e um check com `--mola`.
- **Prévia ao vivo** (novo): um mini quadro 9:16 de um vídeo de exemplo com a legenda
  "ISSO AQUI É **MUITO** BOM" onde a palavra em destaque troca de cor junto. É o que deixa a
  seção bonita e fácil.
- **Crédito do canal original:** campo "@nomedocanal" (aparece no rodapé dos cortes com fala;
  a prévia mostra ele também).

### 2. Cortes
- **Quantos cortes por vídeo:** segmentado 3 · 5 · 8 · 10.
- **Assunto do canal:** campo, com dica "Ex.: podcast de tecnologia, com humor. Ajuda a IA a
  escolher".

### 3. Inteligência artificial
Três blocos, de cima para baixo:

**a) Cartão de status (herói da seção)**
- Estado grande com ícone animado:
  - **Pronta** (verde, ponto respirando): "Qwen 3.5 9B carregado · inteiro na placa de vídeo".
  - **Desligada** (cinza): "Nenhum modelo carregado. Escolha um abaixo."
  - **Carregando** (azul, anel girando + contador "Carregando na placa de vídeo… 12 s").
  - **Baixando o motor** (primeira vez, automático): "Preparando a IA (só na primeira vez)…" com barra.
  - **Não coube inteiro** (âmbar): "Uma parte ficou no processador: vai ficar mais lento."
  - **Outro programa na porta** (vermelho): "Outro programa está usando a IA. Feche-o."
- **Medidores** lado a lado: **Placa de vídeo** "AMD Radeon RX 9060 XT · 7,9 de 15,9 GB" e
  **RAM** "7,5 GB livres de 15,9 GB" (barras finas, números contando até o valor).
- Ações: **Descarregar** (secundário) e **Testar** (fantasma) — "Testar" mostra a resposta do
  modelo numa bolha de conversa que aparece embaixo, com o tempo ("respondeu em 1,8 s").

**b) Meus modelos** (os `.gguf` que já estão no PC)
- Lista de cartões: nome amigável, arquivo pequeno embaixo, tamanho, chips (`Tem visão`,
  `Só fala`), e o botão **Carregar** (ou o selo verde "Carregado").
- Vazio: ilustração leve + "Você ainda não tem nenhum modelo. Baixe um abaixo — o marcado
  com ★ é o melhor para o seu PC."
- Perguntas de confirmação viram **mini-diálogos dentro do cartão** (não janelas do Windows):
  "Para carregar este, o LM Studio sai da frente. Continuar?".

**c) Baixar modelos** (catálogo)
- Filtro segmentado: **Recomendados · Menores · Maiores**.
- Grade de cartões (2 colunas). Cada cartão: nome (ex.: "Qwen 3.5 9B"), empresa pequena
  (Alibaba, Google, Xiaomi…), uma frase do que faz, download "7,8 GB", placa mínima "10 GB",
  chips de situação e botão **Baixar**.
- O cartão **recomendado para a placa do PC** vem primeiro, com borda em degradê e chip ★.
- Situações (chips — vêm do Python, função `compatibilidade`):
  `★ Recomendado` · `Compatível` · `Compatível (só fala)` · `Fraco: pode dar erro` (âmbar) ·
  `Lento: pensa antes` (âmbar) · `Não cabe: pode travar` (vermelho) · `Já baixado` (verde).
- **Baixando:** o botão vira barra de progresso no próprio cartão: "3,2 de 7,8 GB · 41% ·
  ~4 min" + *Pausar*. Pausado: "Continuar de onde parou". Ao terminar: check verde, e o
  cartão pergunta inline "Carregar agora?".
- Modelo **fraco** ou **pesado**: ao clicar Baixar, o cartão vira um aviso inline âmbar ou
  vermelho com o texto de explicação e *Baixar mesmo assim* / *Cancelar*.

**d) Avançado** (fechado por padrão, abre com animação)
- Pasta dos modelos (campo + *Procurar* + *Abrir a pasta*).
- Motor de IA: "llama.cpp b12973" + *Atualizar o motor*.
- Endereço para scripts: `http://127.0.0.1:1234/v1` + *Copiar* (vira "Copiado ✓" por 2s).

### 4. Baixador de vídeos
- "Versão 2026.11.23" + botão *Atualizar o baixador* (com anel girando enquanto atualiza).
- Dica: "O YouTube muda sempre. Se um link parar de baixar, atualize aqui."
- **Qualidade máxima do download** (novo aqui; hoje só existe no `configuracoes.ini`):
  segmentado 720p · 1080p (recomendado) · Máxima.

### 5. Sobre
- Logo grande, "pup_cortes", versão instalada, *Procurar atualização* (mesma lógica da
  faixa de atualização), link para o LEIA-ME.

## Seletor de estados do protótipo (precisa ter)

IA pronta · IA desligada sem nenhum modelo · Carregando modelo · Baixando o motor ·
Baixando um modelo (41%) · Download pausado · Modelo não coube inteiro · Erro de porta ocupada ·
Alterações não salvas.

## Animações específicas desta tela

- **Abrir/fechar o painel:** desliza da direita (`translateX(24px)` → 0 + fade, `--medio`);
  o app atrás escurece e desfoca de leve.
- **Trocar de seção:** o indicador do menu desliza até o item; o conteúdo troca com fade +
  `translateY(6px)`.
- **Cor da legenda:** a prévia troca a cor com transição de 200ms; a bolinha escolhida faz
  "quique".
- **Catálogo:** cartões entram em cascata; trocar o filtro reorganiza a grade com animação
  (View Transitions ou FLIP).
- **Download:** barra com shimmer; o número de GB conta; ao terminar, o botão vira check com
  `--mola` e o cartão "Meus modelos" ganha o novo item entrando de cima.
- **Barra de alterações não salvas:** sobe de baixo quando algo muda; some ao salvar com um
  check "Salvo ✓".

## Funções do Python que a tela usa (para o objeto `api` de mentira)

```js
api.lerAjustes()                    // -> {cor, credito, qtd, tema, qualidade}
api.salvarAjustes(dados)
api.situacaoIA()                    // -> {estado, modelo, inteiroNaPlaca, motor:{versao}, portaOcupada}
api.memoria()                       // -> {placa:{nome, usadoGB, totalGB}, ram:{livreGB, totalGB}}
api.meusModelos()                   // -> [{arquivo, nome, gb, temVisao, carregado}]
api.carregarModelo(arquivo, trocar) // pode devolver {perguntar: ['o LM Studio…']}
api.descarregarModelo()
api.testarModelo()                  // -> {segundos, resposta}
api.catalogo()                      // -> [{id, nome, empresa, texto, gb, placaGB, grupo, situacao, tipo, baixado}]
api.baixarModelo(id)                // progresso por evento 'download-modelo' {id, feito, total}
api.pausarDownloadModelo(id)
api.atualizarMotor()
api.versaoBaixador() / api.atualizarBaixador()
api.escolherPastaModelos() / api.abrirPastaModelos()
api.procurarAtualizacao()
```
