# Prompts para o Antigravity

Abra a pasta `CortesAutomaticos` no Antigravity e cole um prompt de cada vez.
Comece pela tela **Início** (define o estilo); depois faça os **Ajustes** usando a
variação escolhida como referência.

---

## 1. Tela Início — 3 variações

```
Leia, nesta ordem:
- design/DESIGN.md (sistema visual e regras técnicas — siga à risca)
- design/telas/inicio/DESIGN.md (conteúdo, estados e animações da tela)
- design/telas/inicio/atual.png (como a tela é hoje)

Crie 3 variações da tela Início em:
- design/telas/inicio/prototipos/variacao-a.html
- design/telas/inicio/prototipos/variacao-b.html
- design/telas/inicio/prototipos/variacao-c.html

Cada uma é um arquivo HTML único (CSS e JS dentro), sem nada carregado da internet,
sem frameworks. As três seguem o mesmo sistema ("Névoa": claro, vidro, degradê azul-ciano
suave, cantos grandes, muito movimento discreto), mas mudam a composição:
- A: área do vídeo grande no topo, opções em uma linha embaixo, "Meus cortes" no fim.
- B: duas colunas — vídeo à esquerda, opções e botão "Fazer cortes" num cartão à direita.
- C: fluxo em passos (1 Vídeo → 2 Tipo → 3 Quantidade), cada passo se revela ao concluir o anterior.

Obrigatório em todas:
- Seletor de estados fixo no canto com TODOS os estados da tabela do DESIGN.md da tela.
- Objeto `api` de mentira no topo do script com as funções listadas no DESIGN.md.
- Todas as animações do sistema (§6) e da tela, respeitando prefers-reduced-motion.
- Testar em 980x760 e 880x680 e mostrar um print de cada variação nesses dois tamanhos.
```

## 2. Ajuste fino da variação escolhida

```
Gostei da variação <A/B/C>. Ajustes: <o que mudar>.
Salve como design/telas/inicio/prototipos/final.html e mostre o print em 980x760.
Não mexa em nada fora da pasta design/.
```

## 3. Tela Ajustes — 3 variações

```
Leia design/DESIGN.md, design/telas/ajustes/DESIGN.md, design/telas/ajustes/atual.png
e o protótipo escolhido da tela Início (design/telas/inicio/prototipos/final.html) —
os Ajustes precisam parecer parte do mesmo app (mesmas cores, botões, barra do topo).

Crie 3 variações em design/telas/ajustes/prototipos/variacao-a.html, -b e -c.
O painel de Ajustes abre por cima da tela Início (pode mostrar a Início desfocada atrás).
- A: painel lateral da direita com menu de seções à esquerda dentro dele.
- B: tela cheia com menu lateral fixo e conteúdo rolando.
- C: seções em abas no topo do painel, com a seção "Inteligência artificial" em destaque.

Obrigatório: seletor de estados com todos os estados listados no DESIGN.md da tela;
objeto `api` de mentira; catálogo de modelos com os modelos reais (veja MODELOS_PRONTOS
em controle.py — nome, tamanho, placa mínima, grupo, texto); prévia ao vivo da cor da
legenda; prints em 980x760 e 880x680.
```

---

## Depois

Quando as duas telas tiverem `final.html`, volte ao Claude Code e peça:
"Implemente a interface nova a partir de design/telas/*/prototipos/final.html".
