// =====================================================================
// Postagens, Contas e Programar (versao da loja, com o site)
// Usa o que o inicio.html ja tem: api(), $, esc, toast, confirmar, S, T,
// handlers, mostrarTela, TELAS, entrarTrabalhando, irInicio.
// O Python (app_web.py, funcoes site_*) fala com o site pelo redes.py.
// =====================================================================
(() => {
  const R = {
    info: null, telaCortes: "inicio",
    post: null, postAssinatura: null, postPedido: 0, postTimer: null,
    contas: null, contasPedido: 0,
    capas: new Map(), avatares: new Map(),
  };
  const TELAS_CORTES = ["inicio", "trabalhando", "pronto", "erro"];
  TELAS.postagens = "viewPostagens";
  TELAS.contas = "viewContas";

  const ICONE = {
    x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    seta: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    link: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    alerta: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    agenda: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/></svg>',
    pessoas: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    mais: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>',
    girar: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  };

  const nomeConta = (c) => (c.usuario ? "@" + c.usuario : c.nome || "?");
  const corRede = (rede) => R.info?.corRede?.[rede] || "#2563EB";
  const nomeRede = (rede) => R.info?.nomes?.[rede] || rede;
  const mesmoId = (a, b) => a != null && b != null && String(a) === String(b);
  const avisoZap = () => (S.textos?.avisoZap ? " O aviso chega no WhatsApp quando sair." : "");

  async function garantirInfo() {
    if (!R.info) R.info = await api().site_info();
    return R.info;
  }

  // -------------------------------------------------------------------
  // Abas do topo
  // -------------------------------------------------------------------
  function marcarAba(aba) {
    document.querySelectorAll(".nav-tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === aba)));
    requestAnimationFrame(() => syncAllIndicators());
  }

  // chamado pelo mostrarTela do inicio.html sempre que a tela muda
  window.aoMostrarTela = (nome) => {
    if (TELAS_CORTES.includes(nome)) R.telaCortes = nome;
    marcarAba(TELAS_CORTES.includes(nome) ? "cortes" : nome);
    if (nome !== "postagens") clearInterval(R.postTimer);
  };

  window.irAba = (aba) => {
    if (aba === "postagens") { abrirPostagens(); return; }
    if (aba === "contas") { abrirContas(); return; }
    const t = R.telaCortes;               // "Cortes" volta para onde estava
    if (S.tela === t) return;
    if (t === "trabalhando") { if (T.ativo) mostrarTela("trabalhando"); else entrarTrabalhando(false); }
    else if (t === "inicio") irInicio();
    else mostrarTela(t);
  };

  // -------------------------------------------------------------------
  // Pecas comuns
  // -------------------------------------------------------------------
  function carregando(n = 3) {
    return `<div class="carregando-site">${Array.from({ length: n }, () => '<div class="skeleton"></div>').join("")}</div>`;
  }

  function linhaAgendador(el, texto) {
    el.hidden = !texto;
    if (!texto) return;
    const parado = !/funcionando/i.test(texto);
    el.className = "site-linha" + (parado ? " parado" : "");
    el.innerHTML = `<span class="ponto"></span><span>${esc(texto)}</span>`;
  }

  // Quadro "nao deu para falar com o site", com o botao que resolve
  function avisoSite(alvo, r, depois) {
    const senha = r.tipo === "senha";
    alvo.innerHTML = `
      <section class="glass-card site-aviso ${senha ? "" : "ambar"}">
        <div class="error-icon-badge">${senha ? ICONE.link : ICONE.alerta}</div>
        <div>
          <h2>${senha ? "Ligue este PC ao site" : "Não deu para falar com o site"}</h2>
          <p>${esc(r.erro)}</p>
          <button class="btn-primary" type="button" data-resolver>${senha ? "Ligar ao site…" : "Tentar de novo"}</button>
        </div>
      </section>`;
    alvo.querySelector("[data-resolver]").onclick = () => (senha ? abrirSenha(depois) : depois());
  }

  // Janelinha grande (formularios). Devolve {q, qa, msg, fechar}
  function painel({ titulo, sub = "", largura = 560, corpo = "", rodape = "", aoFechar = null }) {
    const fundo = document.createElement("div");
    fundo.className = "modal-fundo painel-fundo";
    fundo.innerHTML = `
      <div class="painel" role="dialog" aria-modal="true" style="width:min(${largura}px, calc(100vw - 40px))">
        <header class="painel-head">
          <div><h3>${esc(titulo)}</h3>${sub ? `<p>${esc(sub)}</p>` : ""}</div>
          <button class="icon-btn painel-x" type="button" data-fechar aria-label="Fechar">${ICONE.x}</button>
        </header>
        <div class="painel-corpo">${corpo}</div>
        <footer class="painel-rodape"><span class="painel-msg" data-msg></span>${rodape}</footer>
      </div>`;
    const P = {
      el: fundo,
      q: (s) => fundo.querySelector(s),
      qa: (s) => [...fundo.querySelectorAll(s)],
      msg(texto, tipo = "erro") { const m = P.q("[data-msg]"); m.textContent = texto || ""; m.dataset.tipo = tipo; },
      fechar() {
        if (P.fechado) return;
        P.fechado = true;
        document.removeEventListener("keydown", tecla, true);
        fundo.classList.add("saindo");
        setTimeout(() => fundo.remove(), 160);
      },
    };
    const pedirFechar = async () => {
      if (aoFechar && (await aoFechar()) === false) return;
      P.fechar();
    };
    P.pedirFechar = pedirFechar;
    const tecla = (e) => {
      const topo = [...document.querySelectorAll(".modal-fundo")].pop();
      if (topo !== fundo) return;           // tem outra janelinha por cima
      if (e.key === "Escape") { e.stopPropagation(); pedirFechar(); }
    };
    fundo.addEventListener("click", (e) => { if (e.target.closest("[data-fechar]")) pedirFechar(); });
    document.addEventListener("keydown", tecla, true);
    document.body.appendChild(fundo);
    return P;
  }

  // -------------------------------------------------------------------
  // POSTAGENS
  // -------------------------------------------------------------------
  async function abrirPostagens() {
    await garantirInfo();
    mostrarTela("postagens");
    if (!R.post) $("postLista").innerHTML = carregando();
    R.postAssinatura = null;
    carregarPostagens();
    clearInterval(R.postTimer);
    R.postTimer = setInterval(() => { if (S.tela === "postagens") carregarPostagens(); }, 20000);
  }

  async function carregarPostagens(forcar = false) {
    if (forcar) R.postAssinatura = null;
    const pedido = ++R.postPedido;
    const r = await api().site_postagens();
    if (pedido !== R.postPedido) return;
    R.post = r;
    montarPostagens();
  }
  window.recarregarPostagens = () => { if (S.tela === "postagens") carregarPostagens(true); };

  function nichoDoFiltro(p, filtro) {
    if (filtro === "todos") return true;
    if (filtro === "sem") return p.nichos.includes(null);
    return p.nichos.some((id) => mesmoId(id, filtro));
  }

  function montarPostagens() {
    const r = R.post, lista = $("postLista");
    if (!r) return;
    if (r.erro) {
      R.postAssinatura = null;
      $("postSub").textContent = "";
      linhaAgendador($("postAgendador"), "");
      avisoSite(lista, r, () => carregarPostagens(true));
      return;
    }
    const sel = $("postFiltro");
    const antes = sel.value || "todos";
    sel.innerHTML = `<option value="todos">Todos os nichos</option>`
      + r.nichos.map((n) => `<option value="${esc(n.id)}">${esc(n.nome)}</option>`).join("")
      + `<option value="sem">Sem nicho</option>`;
    sel.value = [...sel.options].some((o) => o.value === antes) ? antes : "todos";
    sel.hidden = !r.nichos.length;
    const filtro = sel.value;
    const prox = r.proximas.filter((p) => nichoDoFiltro(p, filtro));
    const ant = r.anteriores.filter((p) => nichoDoFiltro(p, filtro));
    linhaAgendador($("postAgendador"), r.agendador);

    // nada mudou desde a ultima olhada: nao redesenha (senao a lista pisca a cada 20 s)
    const assinatura = JSON.stringify([prox, ant, filtro]) + Math.floor(Date.now() / 60000);
    if (assinatura === R.postAssinatura) return;
    R.postAssinatura = assinatura;

    $("postSub").textContent = prox.length || ant.length
      ? `${prox.length} para sair · ${ant.length} nos últimos 30 dias`
      : "O que vai sair (e o que já saiu) nas suas redes.";
    if (!prox.length && !ant.length) {
      lista.innerHTML = filtro !== "todos"
        ? `<div class="glass-card vazio-site"><p>Nenhuma postagem deste nicho.</p></div>`
        : `<div class="glass-card vazio-site">
             <div class="vazio-icone">${ICONE.agenda}</div>
             <h2>Nenhuma postagem ainda</h2>
             <p>Nos cortes prontos, clique em Programar postagem, ou comece por aqui.</p>
             <button class="btn-primary" type="button" onclick="novaPostagem()">${ICONE.mais} Nova postagem</button>
           </div>`;
      return;
    }
    const nichos = Object.fromEntries(r.nichos.map((n) => [String(n.id), n]));
    R.postPorId = {};
    let grupo = null, i = 0, html = "";
    for (const p of [...prox, ...ant]) {
      R.postPorId[p.id] = p;
      if (p.grupo !== grupo) {
        grupo = p.grupo;
        html += `<h2 class="dia-titulo ${p.futura && grupo.startsWith("Atrasadas") ? "atrasadas" : ""}">${esc(grupo)}</h2>`;
      }
      html += cartaoPost(p, nichos, i++);
    }
    lista.innerHTML = `<div class="post-lista">${html}</div>`;
    carregarCapasPost(lista);
  }

  function cartaoPost(p, nichos, i) {
    const chips = p.nichos.filter((id) => id != null && nichos[String(id)])
      .map((id) => `<span class="chip" style="--cor:${nichos[String(id)].cor}">${esc(nichos[String(id)].nome)}</span>`).join("");
    const destinos = p.destinos.map((d) => `
      <li>
        <span class="rede-dot" style="--rede:${corRede(d.rede)}"></span>
        <span>${esc(d.redeNome)} ${esc(d.nome)}</span>
        <span class="estado" style="--cor:${d.estadoCor}">${esc(d.estadoTexto)}</span>
        ${d.link ? `<button class="link-btn" type="button" data-acao="link" data-url="${esc(d.link)}">Abrir</button>` : ""}
        ${d.estado === "erro" && p.tem_arquivo ? `<button class="link-btn" type="button" data-acao="tentar" data-dest="${esc(d.id)}">Tentar de novo</button>` : ""}
        ${d.estado === "rascunho" ? `<span class="post-nota">(abra a notificação do TikTok no celular)</span>` : ""}
      </li>
      ${d.estado === "erro" && d.erro ? `<li class="post-erro">${esc(d.erro)}</li>` : ""}`).join("");
    const capa = R.capas.get(p.origem);
    return `
      <article class="glass-card post-card ${p.futura ? "futura" : "passada"}" style="animation-delay:${Math.min(i, 10) * 40}ms">
        <div class="post-thumb ${capa === null || !p.origem ? "vazia" : ""}" data-origem="${esc(p.origem || "")}">${capa ? `<img src="${capa}" alt="" />` : ""}</div>
        <div class="post-meio">
          <div class="post-cab">
            <span class="post-hora">${esc(p.quandoTexto)}</span>
            ${p.daqui ? `<span class="post-daqui">${esc(p.daqui)}</span>` : ""}
            ${chips}
          </div>
          <p class="post-titulo" title="${esc(p.titulo || "")}">${esc(p.titulo || "(sem título)")}</p>
          <ul class="post-destinos">${destinos}</ul>
        </div>
        <div class="post-botoes">
          ${p.podePostar ? `<button class="btn-secondary sm azul" type="button" data-acao="agora" data-post="${esc(p.id)}">Postar agora</button>` : ""}
          ${p.podeMudar ? `<button class="btn-secondary sm" type="button" data-acao="mudar" data-post="${esc(p.id)}">Mudar…</button>` : ""}
          ${p.podePostar ? `<button class="btn-ghost sm perigo" type="button" data-acao="cancelar" data-post="${esc(p.id)}">Cancelar</button>` : ""}
        </div>
      </article>`;
  }

  async function carregarCapasPost(lista) {
    for (const box of lista.querySelectorAll(".post-thumb[data-origem]")) {
      const origem = box.dataset.origem;
      if (!origem || box.querySelector("img") || R.capas.get(origem) === null) continue;
      let capa = R.capas.get(origem);
      if (capa === undefined) {
        capa = await api().site_capa_post(origem, false);
        R.capas.set(origem, capa || null);
      }
      if (!box.isConnected) return;
      if (capa) box.innerHTML = `<img src="${capa}" alt="" />`;
      else box.classList.add("vazia");
    }
  }

  async function acaoPost(e) {
    const b = e.target.closest("[data-acao]");
    if (!b) return;
    const p = R.postPorId?.[b.dataset.post];
    const acao = b.dataset.acao;
    if (acao === "link") { api().site_abrir_link(b.dataset.url); return; }
    if (acao === "mudar" && p) { abrirAgendar({ post: p }); return; }
    if (acao === "agora" && p) {
      if (!(await confirmar({ titulo: "Postar agora?", texto: p.titulo || "", ok: "Postar agora" }))) return;
      b.disabled = true;
      toast("Postando… pode levar um minuto.");
      const r = await api().site_postar_agora(p.id);
      if (r.erro) await confirmar({ titulo: "Não deu para postar", texto: r.erro, ok: "OK", soOk: true });
      else toast("Mandei para a rede." + avisoZap(), "ok");
      carregarPostagens(true);
    }
    if (acao === "cancelar" && p) {
      if (!(await confirmar({ titulo: "Cancelar esta postagem?", texto: `${p.titulo || ""}\n\nO vídeo não vai sair.`, ok: "Cancelar a postagem", cancelar: "Voltar", perigo: true }))) return;
      const r = await api().site_cancelar(p.id);
      if (r.erro) await confirmar({ titulo: "Não deu para cancelar", texto: r.erro, ok: "OK", soOk: true });
      else toast("Postagem cancelada.");
      carregarPostagens(true);
    }
    if (acao === "tentar") {
      b.disabled = true;
      toast("Tentando de novo… pode levar um minuto.");
      const r = await api().site_tentar(b.dataset.dest);
      if (r.erro) await confirmar({ titulo: "Não deu certo", texto: r.erro, ok: "OK", soOk: true });
      else toast("Tentando de novo." + avisoZap(), "ok");
      carregarPostagens(true);
    }
  }

  // -------------------------------------------------------------------
  // CONTAS E NICHOS
  // -------------------------------------------------------------------
  async function abrirContas() {
    await garantirInfo();
    mostrarTela("contas");
    if (!R.contas) $("contasLista").innerHTML = carregando(2);
    carregarContas();
  }

  async function carregarContas() {
    const pedido = ++R.contasPedido;
    const r = await api().site_contas();
    if (pedido !== R.contasPedido) return;
    R.contas = r;
    montarContas();
  }
  window.recarregarContas = () => { if (S.tela === "contas") carregarContas(); };

  function montarContas() {
    const r = R.contas, lista = $("contasLista");
    if (r.erro) {
      linhaAgendador($("contasAgendador"), "");
      avisoSite(lista, r, carregarContas);
      return;
    }
    linhaAgendador($("contasAgendador"), r.agendador);
    let html = "";
    if (r.faltam.length) {
      html += `
        <section class="glass-card site-aviso ambar">
          <div class="error-icon-badge">${ICONE.alerta}</div>
          <div>
            <h2>Falta configurar no site</h2>
            <p>Falta colar no site as chaves do app do ${esc(r.faltam.join(" e do "))} (só uma vez). O passo a passo está no painel da loja, aba Ajuda.</p>
            <button class="btn-secondary" type="button" onclick="pywebview.api.site_abrir_painel('redes')">Abrir o painel…</button>
          </div>
        </section>`;
    }
    const ids = new Set(r.nichos.map((n) => String(n.id)));
    let i = 0;
    for (const n of r.nichos) html += cartaoNicho(n, r.contas.filter((c) => mesmoId(c.nicho, n.id)), r, i++);
    const soltas = r.contas.filter((c) => c.nicho == null || !ids.has(String(c.nicho)));
    if (soltas.length || !r.nichos.length) html += cartaoNicho(null, soltas, r, i++);
    lista.innerHTML = `<div class="contas-grade">${html}</div>`;
    carregarAvatares(lista);
  }

  function cartaoNicho(n, contas, r, i) {
    const texto = n ? "Posta " + n.texto
      : r.nichos.length ? "Contas que ainda não estão em nenhum nicho. Escolha o nicho ao lado da conta."
        : "Crie um nicho (botão Novo nicho, lá em cima) e coloque as contas nele.";
    const conectar = r.prontas.map((rede) => `
      <button class="btn-secondary sm" type="button" data-acao="conectar" data-rede="${rede}" data-nicho="${n ? esc(n.id) : ""}">
        <span class="rede-dot" style="--rede:${corRede(rede)}"></span>Conectar ${esc(nomeRede(rede))}
      </button>`).join("");
    return `
      <section class="glass-card nicho-card" style="--nicho:${n ? n.cor : "#94A3B8"};animation-delay:${i * 60}ms">
        <header class="nicho-head">
          <span class="nicho-cor">${n ? esc((n.nome || "?").slice(0, 1).toUpperCase()) : "?"}</span>
          <div><h2>${n ? esc(n.nome) : "Sem nicho"}</h2><p>${esc(texto)}</p></div>
          ${n ? `<button class="btn-ghost sm" type="button" data-acao="nicho" data-nicho="${esc(n.id)}">Mudar nicho…</button>` : ""}
        </header>
        <div class="contas-lista">
          ${contas.map((c) => linhaConta(c, r)).join("") || `<p class="vazio-mini">Nenhuma conta neste nicho ainda.</p>`}
        </div>
        ${conectar ? `<footer class="nicho-rodape">${conectar}</footer>` : ""}
      </section>`;
  }

  function linhaConta(c, r) {
    const extra = c.usuario && c.nome && c.nome !== c.usuario ? c.nome : "";
    let modo = "";
    if (c.rede === "tiktok") {
      const atual = c.modo || "rascunho";
      const opcoes = [["rascunho", "Rascunho: eu termino de postar no celular"]];
      if (r.tiktokDireto || c.modo === "direto") opcoes.push(["direto", "Postar direto (precisa da aprovação do TikTok)"]);
      modo = `<div class="modo-tiktok">${opcoes.map(([v, t]) => `
        <label class="radio-linha"><input type="radio" name="modo-${esc(c.id)}" value="${v}" data-acao="modo" data-conta="${esc(c.id)}" ${v === atual ? "checked" : ""} />${esc(t)}</label>`).join("")}</div>`;
    }
    const opcoesNicho = `<option value="">(sem nicho)</option>` + r.nichos.map((n) =>
      `<option value="${esc(n.id)}" ${mesmoId(c.nicho, n.id) ? "selected" : ""}>${esc(n.nome)}</option>`).join("");
    const av = R.avatares.get(c.id);
    return `
      <div class="conta-row">
        <div class="avatar" data-avatar="${esc(c.id)}" style="--rede:${corRede(c.rede)}">${av ? `<img src="${av}" alt="" />` : esc(nomeConta(c).replace("@", "").slice(0, 1).toUpperCase())}</div>
        <div class="conta-meio">
          <div class="conta-cab"><strong>${esc(nomeConta(c))}</strong><span class="rede-badge" style="--rede:${corRede(c.rede)}">${esc(nomeRede(c.rede))}</span></div>
          ${c.problema ? `<p class="conta-problema">⚠ ${esc(c.problema)}</p>` : `<p class="conta-ok">${extra ? esc(extra) + " · " : ""}Conectada ✔</p>`}
          ${modo}
        </div>
        <div class="conta-lado">
          <label class="mini-label">Nicho <select class="select-input sm" data-acao="mover" data-conta="${esc(c.id)}">${opcoesNicho}</select></label>
          <div class="conta-botoes">
            ${c.problema ? `<button class="btn-secondary sm azul" type="button" data-acao="reconectar" data-conta="${esc(c.id)}">Conectar de novo</button>` : ""}
            <button class="btn-ghost sm perigo" type="button" data-acao="desconectar" data-conta="${esc(c.id)}">Desconectar</button>
          </div>
        </div>
      </div>`;
  }

  async function carregarAvatares(lista) {
    for (const c of R.contas.contas || []) {
      if (R.avatares.has(c.id)) continue;
      const img = await api().site_avatar(c);
      R.avatares.set(c.id, img);
      const box = lista.querySelector(`[data-avatar="${CSS.escape(String(c.id))}"]`);
      if (box && img) box.innerHTML = `<img src="${img}" alt="" style="animation:fadeIn var(--lento) var(--suave)" />`;
    }
  }

  const contaPorId = (id) => (R.contas?.contas || []).find((c) => mesmoId(c.id, id));
  const nichoPorId = (id) => (R.contas?.nichos || []).find((n) => mesmoId(n.id, id)) || null;

  async function cliqueContas(e) {
    const b = e.target.closest("button[data-acao]");
    if (!b) return;
    const acao = b.dataset.acao;
    if (acao === "conectar") abrirConectar(b.dataset.rede, nichoPorId(b.dataset.nicho));
    if (acao === "nicho") abrirNicho(nichoPorId(b.dataset.nicho));
    if (acao === "reconectar") {
      const c = contaPorId(b.dataset.conta);
      if (c) abrirConectar(c.rede, nichoPorId(c.nicho));
    }
    if (acao === "desconectar") {
      const c = contaPorId(b.dataset.conta);
      if (!c) return;
      if (!(await confirmar({ titulo: `Desconectar ${nomeRede(c.rede)} ${nomeConta(c)}?`, texto: "As postagens dela que ainda não saíram serão canceladas.", ok: "Desconectar", perigo: true }))) return;
      const r = await api().site_desconectar(c.id);
      if (r.erro) await confirmar({ titulo: "Não deu para desconectar", texto: r.erro, ok: "OK", soOk: true });
      else toast("Conta desconectada.");
      carregarContas();
    }
  }

  async function mudancaContas(e) {
    const el = e.target;
    const c = contaPorId(el.dataset.conta);
    if (!c) return;
    if (el.dataset.acao === "mover") {
      const nicho = nichoPorId(el.value);
      const r = await api().site_mover(c.id, el.value || null);
      if (r.erro) await confirmar({ titulo: "Não deu para mudar", texto: r.erro, ok: "OK", soOk: true });
      else toast(`${nomeConta(c)} agora está ` + (nicho ? `no nicho ${nicho.nome}.` : "sem nicho."), "ok");
      carregarContas();
    }
    if (el.dataset.acao === "modo") {
      const antes = c.modo || "rascunho", modo = el.value;
      if (modo === antes) return;
      const volta = () => { el.closest(".modo-tiktok").querySelector(`input[value="${antes}"]`).checked = true; };
      if (modo === "direto" && !(await confirmar({
        titulo: "Postar direto no TikTok?",
        texto: "Até o TikTok aprovar o seu app, o vídeo sai como \"Só eu\" e a conta precisa estar privada. Depois da aprovação, sai para todo mundo.",
        ok: "Mudar mesmo assim",
      }))) { volta(); return; }
      const r = await api().site_modo(c.id, modo);
      if (r.erro) { volta(); await confirmar({ titulo: "Não deu para mudar", texto: r.erro, ok: "OK", soOk: true }); return; }
      c.modo = modo;
      toast(`TikTok ${nomeConta(c)}: ` + (modo === "direto" ? "postar direto." : "rascunho."), "ok");
    }
  }

  // ----- ligar o PC ao site -------------------------------------------------
  function abrirSenha(depois) {
    const P = painel({
      titulo: "Ligar este PC ao site da loja", largura: 500,
      corpo: `
        <ol class="passos-lista">
          <li>Clique em <button class="link-btn" type="button" data-painel>Abrir o painel</button> e entre com o seu login de administrador.</li>
          <li>No quadro "PC dos cortes", clique em Copiar.</li>
          <li>Cole a senha aqui embaixo (Ctrl+V) e clique em Ligar.</li>
        </ol>
        <div class="bloco">
          <label class="bloco-titulo" for="senhaSite">Senha do PC</label>
          <input class="text-input" id="senhaSite" type="text" autocomplete="off" spellcheck="false" />
        </div>`,
      rodape: `<button class="btn-ghost subtle" type="button" data-fechar>Cancelar</button><button class="btn-primary sm" type="button" data-ok>Ligar</button>`,
    });
    const campo = P.q("#senhaSite"), ok = P.q("[data-ok]");
    P.q("[data-painel]").onclick = () => api().site_abrir_painel("senha");
    const ligar = async () => {
      if (!campo.value.trim()) { P.msg("Cole a senha primeiro."); return; }
      ok.disabled = true;
      P.msg("Conferindo com o site…", "info");
      const r = await api().site_ligar(campo.value);
      ok.disabled = false;
      if (r.erro) { P.msg(r.erro); return; }
      P.fechar();
      toast("Pronto: este PC está ligado ao site.", "ok");
      depois?.();
    };
    ok.onclick = ligar;
    campo.addEventListener("keydown", (e) => { if (e.key === "Enter") ligar(); });
    setTimeout(() => campo.focus(), 60);
  }

  // ----- conectar uma conta ---------------------------------------------------
  async function abrirConectar(rede, nicho = null) {
    await garantirInfo();
    const nome = nomeRede(rede);
    const lembrete = {
      instagram: "Cada conta do Instagram precisa estar como testadora no app da Meta (Funções do app) e ter aceitado o convite.",
      tiktok: "Sem a aprovação do TikTok, o app dele aceita até 10 contas no Sandbox (Target users).",
      youtube: "Enquanto o app do Google estiver em teste, o e-mail da conta precisa estar em Usuários de teste (Google Cloud > Tela de permissão OAuth). Se o Google avisar que o app não foi verificado, clique em Avançado e depois em Continuar.",
    }[rede] || "";
    let ativo = true;
    const P = painel({
      titulo: nicho ? `Conectar um ${nome} no nicho ${nicho.nome}` : `Conectar uma conta do ${nome}`, largura: 520,
      corpo: `
        <p class="painel-texto" data-texto>Abrindo o navegador…</p>
        <div class="progress-track indeterminado" data-barra><div class="progress-fill"></div></div>
        ${lembrete ? `<p class="painel-nota">${esc(lembrete)}</p>` : ""}`,
      rodape: `<button class="btn-ghost subtle esquerda" type="button" data-reabrir disabled>Abrir de novo</button><button class="btn-secondary" type="button" data-fechar>Cancelar</button>`,
      aoFechar: () => { ativo = false; },
    });
    const texto = P.q("[data-texto]"), reabrir = P.q("[data-reabrir]");
    const falhou = (t) => {
      ativo = false;
      P.q("[data-barra]").classList.add("parado");
      texto.textContent = t;
      texto.classList.add("erro");
      reabrir.disabled = true;
      P.q(".painel-rodape [data-fechar]").textContent = "Fechar";
    };
    const r = await api().site_conectar(rede, nicho ? nicho.id : null);
    if (!ativo) return;
    if (r.erro) { falhou(r.erro); return; }
    const quem = { instagram: "na conta profissional do Instagram", tiktok: "na conta do TikTok", youtube: "na conta Google do canal do YouTube" }[rede] || "na conta";
    texto.textContent = `Termine no navegador: entre ${quem}${nicho ? " do nicho " + nicho.nome : ""} e clique em Permitir. Se ele já entrar sozinho em outra conta, saia dela e entre na certa.\n\nEsta janela fecha sozinha quando der certo.`;
    reabrir.disabled = false;
    reabrir.onclick = () => api().site_abrir_link(r.url);
    const inicio = Date.now();
    const olhar = async () => {
      if (!ativo) return;
      if (Date.now() - inicio > 20 * 60 * 1000) { falhou("Demorou demais. Feche e clique em Conectar de novo."); return; }
      const res = await api().site_conexao(r.state);
      if (!ativo) return;
      if (!res || res.estado === "esperando") { setTimeout(olhar, 2500); return; }
      if (res.estado === "ok") {
        ativo = false;
        P.fechar();
        toast(res.mensagem || "Conta conectada!", "ok");
        carregarContas();
        return;
      }
      falhou(res.mensagem || "Não deu para conectar.");
    };
    setTimeout(olhar, 3000);
  }

  // ----- criar ou mudar um nicho ----------------------------------------------
  async function abrirNicho(n = null) {
    await garantirInfo();
    const h = n && n.horarios && Object.keys(n.horarios).length ? n.horarios : { horas: ["12:00", "18:00", "21:00"], dias: [0, 1, 2, 3, 4, 5, 6] };
    let horas = [...(h.horas || [])];
    const dias = new Set(h.dias && h.dias.length ? h.dias : [0, 1, 2, 3, 4, 5, 6]);
    const usadas = new Set((R.contas?.nichos || []).map((x) => x.cor));
    let cor = n?.cor || R.info.cores.find((c) => !usadas.has(c)) || R.info.cores[0];
    const P = painel({
      titulo: n ? "Mudar o nicho" : "Novo nicho", largura: 540,
      sub: "Cada nicho tem as contas dele e os horários em que posta.",
      corpo: `
        <div class="bloco">
          <label class="bloco-titulo" for="nichoNome">Nome</label>
          <input class="text-input sm" id="nichoNome" type="text" maxlength="60" placeholder="Ex.: Carros, Tecnologia, Podcast, Humor" value="${esc(n?.nome || "")}" />
        </div>
        <div class="bloco">
          <span class="bloco-titulo">Cor</span>
          <div class="cores-nicho">${R.info.cores.map((c) => `<button class="cor-nicho" type="button" style="--c:${c}" data-cor="${c}" aria-label="Cor ${c}" aria-pressed="${c === cor}"></button>`).join("")}</div>
        </div>
        <div class="bloco">
          <span class="bloco-titulo">Horários em que este nicho posta</span>
          <div class="horas-lista" data-horas></div>
          <div class="linha-campos">
            <input class="text-input sm input-hora" type="time" step="300" value="19:00" data-nova />
            <button class="btn-secondary" type="button" data-por>${ICONE.mais} Pôr na lista</button>
          </div>
          <p class="dica">Dica: 12:00, 18:00 e 21:00 costumam dar mais visualização em Reels e TikTok.</p>
        </div>
        <div class="bloco">
          <span class="bloco-titulo">Dias</span>
          <div class="dias-semana">${R.info.dias.map((d, i) => `<button class="dia-btn" type="button" data-dia="${i}" aria-pressed="${dias.has(i)}">${esc(d)}</button>`).join("")}</div>
          <p class="previsao" data-previsao></p>
        </div>`,
      rodape: `${n ? `<button class="btn-ghost perigo esquerda" type="button" data-apagar>Apagar nicho</button>` : ""}<button class="btn-ghost subtle" type="button" data-fechar>Cancelar</button><button class="btn-primary sm" type="button" data-ok>Salvar</button>`,
    });
    const grade = () => ({ horas: [...new Set(horas)].sort(), dias: [...dias].sort((a, b) => a - b) });
    let pedido = 0;
    const atualizar = async () => {
      P.q("[data-horas]").innerHTML = horas.length
        ? horas.map((x, i) => `<span class="hora-chip">${esc(x)}<button type="button" data-tirar="${i}" aria-label="Tirar ${esc(x)}">×</button></span>`).join("")
        : `<span class="dica">Nenhum horário ainda.</span>`;
      const meu = ++pedido;
      const r = await api().site_previsao_grade(grade());
      if (meu !== pedido) return;
      P.q("[data-previsao]").textContent = r.texto + (r.proximos?.length ? " Próximos: " + r.proximos.join(", ") + "." : "");
    };
    P.el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.cor) { cor = b.dataset.cor; P.qa(".cor-nicho").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.cor === cor))); }
      if (b.dataset.tirar != null) { horas.splice(Number(b.dataset.tirar), 1); atualizar(); }
      if (b.dataset.dia != null) {
        const d = Number(b.dataset.dia);
        dias.has(d) ? dias.delete(d) : dias.add(d);
        b.setAttribute("aria-pressed", String(dias.has(d)));
        atualizar();
      }
    });
    const por = () => {
      const v = P.q("[data-nova]").value;
      if (!/^\d{2}:\d{2}$/.test(v)) { P.msg("Confira a hora digitada."); return; }
      P.msg("");
      horas = [...new Set([...horas, v])].sort();
      atualizar();
    };
    P.q("[data-por]").onclick = por;
    P.q("[data-nova]").addEventListener("keydown", (e) => { if (e.key === "Enter") por(); });
    P.q("[data-ok]").onclick = async () => {
      const nome = P.q("#nichoNome").value.trim();
      if (!nome) { P.msg("Dê um nome para o nicho."); return; }
      const g = grade();
      if (g.horas.length && !g.dias.length) { P.msg("Marque pelo menos um dia."); return; }
      P.q("[data-ok]").disabled = true;
      const r = await api().site_nicho_salvar(n ? n.id : null, nome, cor, g);
      P.q("[data-ok]").disabled = false;
      if (r.erro) { P.msg(r.erro); return; }
      P.fechar();
      toast(`Nicho ${nome} salvo.`, "ok");
      carregarContas();
    };
    if (n) P.q("[data-apagar]").onclick = async () => {
      if (!(await confirmar({ titulo: `Apagar o nicho ${n.nome}?`, texto: "As contas dele ficam sem nicho (não são desconectadas) e as postagens já programadas continuam.", ok: "Apagar", perigo: true }))) return;
      const r = await api().site_nicho_apagar(n.id);
      if (r.erro) { P.msg(r.erro); return; }
      P.fechar();
      toast("Nicho apagado.");
      carregarContas();
    };
    atualizar();
    setTimeout(() => P.q("#nichoNome").focus(), 60);
  }

  // -------------------------------------------------------------------
  // NOVA POSTAGEM: escolher os cortes
  // -------------------------------------------------------------------
  window.novaPostagem = async () => {
    await garantirInfo();
    const P = painel({
      titulo: "Quais cortes você quer postar?", largura: 640,
      sub: "Marque os cortes. Marcar o vídeo escolhe todos os cortes dele.",
      corpo: `<div class="escolher-lista" data-lista>${carregando(2)}</div>`,
      rodape: `<button class="btn-ghost subtle" type="button" data-fechar>Cancelar</button><button class="btn-primary sm" type="button" data-ok disabled>Continuar</button>`,
    });
    const videos = await api().site_cortes_recentes();
    const lista = P.q("[data-lista]"), ok = P.q("[data-ok]");
    if (!videos.length) {
      lista.innerHTML = `<div class="vazio-site"><div class="vazio-icone">${ICONE.agenda}</div><p>Nenhum corte pronto ainda. Faça os cortes primeiro, na aba Cortes.</p></div>`;
      return;
    }
    lista.innerHTML = videos.map((v, vi) => `
      <details class="escolher-video" ${vi === 0 ? "open" : ""}>
        <summary>
          <input type="checkbox" data-video="${vi}" aria-label="Todos os cortes de ${esc(v.nome)}" />
          <span class="nome">${esc(v.nome)}</span><small>${v.itens.length} ${v.itens.length === 1 ? "corte" : "cortes"}</small>
          <span class="seta">${ICONE.seta}</span>
        </summary>
        ${v.itens.map((it, ii) => `
          <label class="escolher-item">
            <input type="checkbox" data-v="${vi}" data-i="${ii}" />
            <span class="num">${String(it.numero).padStart(2, "0")}</span>
            <span class="tit">${esc(it.titulo)}</span>
            <span class="nota">${it.nota != null ? Math.round(Number(it.nota)) + "/10" : ""}</span>
          </label>`).join("")}
      </details>`).join("");
    const escolhidos = () => P.qa("input[data-i]:checked").map((x) => videos[x.dataset.v].itens[x.dataset.i]);
    const atualizar = () => {
      P.qa("input[data-video]").forEach((cb) => {
        const filhos = P.qa(`input[data-v="${cb.dataset.video}"]`);
        const n = filhos.filter((f) => f.checked).length;
        cb.checked = n === filhos.length;
        cb.indeterminate = n > 0 && n < filhos.length;
      });
      const n = escolhidos().length;
      ok.disabled = !n;
      ok.textContent = n > 1 ? `Continuar com ${n} cortes` : "Continuar";
    };
    lista.addEventListener("click", (e) => { if (e.target.matches("summary input")) e.stopPropagation(); });
    lista.addEventListener("change", (e) => {
      if (e.target.dataset.video != null) P.qa(`input[data-v="${e.target.dataset.video}"]`).forEach((f) => { f.checked = e.target.checked; });
      atualizar();
    });
    ok.onclick = () => {
      const itens = escolhidos();
      if (!itens.length) return;
      P.fechar();
      abrirAgendar({ itens });
    };
  };

  // -------------------------------------------------------------------
  // PROGRAMAR (ou mudar) UMA POSTAGEM
  // -------------------------------------------------------------------
  function sugestao() {
    // proximo horario bom de postar (12h, 18h ou 21h), com pelo menos 15 min de folga
    const agora = new Date();
    for (const dias of [0, 1]) {
      for (const h of [12, 18, 21]) {
        const t = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + dias, h, 0);
        if (t - agora >= 15 * 60 * 1000) return t.getTime() / 1000;
      }
    }
    return agora.getTime() / 1000 + 3600;
  }

  function opcoesDias() {
    const hoje = new Date();
    return Array.from({ length: 120 }, (_, i) => {
      const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i);
      const dia = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
      const nome = i === 0 ? `Hoje (${dia})` : i === 1 ? `Amanhã (${dia})` : `${R.info.dias[(d.getDay() + 6) % 7]} ${dia}`;
      return `<option value="${i}">${nome}</option>`;
    }).join("");
  }

  window.abrirAgendar = async ({ itens = [], post = null } = {}) => {
    await garantirInfo();
    const editando = !!post;
    if (!editando && !itens.length) { toast("Não tem corte aqui para programar."); return; }
    const n = Math.max(1, itens.length);
    const titulo = editando ? "Mudar horário ou legenda" : n === 1 ? "Programar a postagem do corte" : `Programar ${n} cortes`;
    const nomeCapa = editando ? post.titulo || "" : n === 1 ? itens[0].titulo : `${n} cortes`;
    const legendaInicial = editando ? post.legenda || "" : n === 1 ? itens[0].legenda || itens[0].titulo : "";
    const E = { contas: [], nichos: [], ultima: {}, lista: [], infos: null, chaveTT: null, maxDuracao: 0, enviando: false, pedido: 0 };

    const quando = editando
      ? `<div class="linha-campos">Sai em
           <select class="select-input" data-dia>${opcoesDias()}</select> às
           <input class="text-input sm input-hora" type="time" step="300" data-hora />
         </div>`
      : `<div class="quando-opcoes">
           <label class="quando-opcao"><input type="radio" name="quando" value="agora" />Agora</label>
           <label class="quando-opcao" data-opcao-nicho><input type="radio" name="quando" value="nicho" /><span data-texto-nicho>Nos próximos horários livres do nicho</span></label>
           <label class="quando-opcao"><input type="radio" name="quando" value="agendar" checked />Agendar para
             <span class="linha-campos"><select class="select-input" data-dia>${opcoesDias()}</select> às
             <input class="text-input sm input-hora" type="time" step="300" data-hora /></span>
           </label>
         </div>
         ${n > 1 ? `<div class="linha-campos">Depois, um corte a cada
             <select class="select-input" data-intervalo>${R.info.intervalos.map((x) => `<option value="${x.seg}">${esc(x.nome)}</option>`).join("")}</select></div>` : ""}`;

    const P = painel({
      titulo, largura: 720,
      corpo: `
        <div class="agendar-grade">
          <div class="agendar-capa">
            <div class="capa skeleton ${n > 1 ? "pilha" : ""}" data-capa></div>
            <p>${esc(nomeCapa.length > 90 ? nomeCapa.slice(0, 88) + "…" : nomeCapa)}</p>
          </div>
          <div class="agendar-campos">
            <section class="bloco">
              <h4 class="bloco-titulo">${editando ? "Vai para" : "Postar em"}</h4>
              <div data-contas>${editando
                ? post.destinos.filter((d) => d.estado !== "cancelado").map((d) => `<div class="check-linha"><span class="rede-dot" style="--rede:${corRede(d.rede)}"></span>${esc(d.redeNome)} ${esc(d.nome)}</div>`).join("")
                : `<p class="painel-nota">Carregando as contas…</p>`}</div>
            </section>
            <section class="bloco">
              <h4 class="bloco-titulo">Quando</h4>
              ${quando}
              <p class="previsao" data-previsao></p>
            </section>
            <section class="bloco">
              <h4 class="bloco-titulo">Legenda</h4>
              ${n === 1 || editando
                ? `<textarea class="text-input" data-legenda rows="6" spellcheck="true">${esc(legendaInicial)}</textarea><span class="contador" data-contador></span>`
                : `<p class="painel-nota">Cada corte vai com a própria legenda (a mesma do POSTAGENS.txt).</p>`}
            </section>
            <section class="bloco caixa" data-tiktok hidden></section>
            <section class="bloco caixa" data-youtube hidden>
              <h4 class="bloco-titulo">YouTube Shorts</h4>
              <div class="linha-campos">Quem pode ver
                <select class="select-input sm" data-priv-yt>${R.info.privYoutube.map((x) => `<option value="${x.valor}">${esc(x.nome)}</option>`).join("")}</select>
              </div>
              <p class="painel-nota">O título do Short é o título do corte (até ${R.info.maxTituloYoutube} letras) e a descrição é a legenda. Corte em pé de até 3 minutos vira Short sozinho.</p>
            </section>
            <section class="bloco andamento-envio" data-andamento hidden>
              <div class="progress-track"><div class="progress-fill" data-barra style="width:0%"></div></div>
              <span data-andamento-texto>Enviando para o site…</span>
            </section>
          </div>
        </div>`,
      rodape: `<button class="btn-ghost subtle" type="button" data-fechar>Cancelar</button><button class="btn-primary sm" type="button" data-ok>Agendar</button>`,
      aoFechar: async () => {
        if (!E.enviando) return true;
        if (!(await confirmar({ titulo: "Parar o envio para o site?", ok: "Parar o envio", cancelar: "Continuar enviando", perigo: true }))) return false;
        api().site_cancelar_envio();
        P.q("[data-andamento-texto]").textContent = "Parando…";
        return false; // fecha quando o envio parar
      },
    });

    const ok = P.q("[data-ok]");
    const selDia = P.q("[data-dia]"), inHora = P.q("[data-hora]"), selIntervalo = P.q("[data-intervalo]");
    const legenda = P.q("[data-legenda]");

    // --- horario -------------------------------------------------------
    const definir = (epoch) => {
      const t = new Date(epoch * 1000), hoje = new Date();
      const d0 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
      const d1 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
      selDia.value = String(Math.max(0, Math.min(119, Math.round((d1 - d0) / 86400000))));
      inHora.value = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
    };
    const epoch = () => {
      const m = /^(\d{2}):(\d{2})$/.exec(inHora.value || "");
      if (!m) return null;
      const hoje = new Date();
      return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + Number(selDia.value), Number(m[1]), Number(m[2])).getTime() / 1000;
    };
    definir(editando ? post.quando : sugestao());
    if (selIntervalo) {
      const nomes = R.info.intervalos.map((x) => x.nome);
      selIntervalo.value = String((R.info.intervalos.find((x) => x.nome === E.ultima.intervalo) || R.info.intervalos.find((x) => x.nome === "1 dia")).seg);
      selIntervalo.dataset.nomes = nomes.join("|");
    }
    const modo = () => (editando ? "agendar" : P.q('input[name="quando"]:checked')?.value || "agendar");
    const setModo = (m) => { const r = P.q(`input[name="quando"][value="${m}"]`); if (r) r.checked = true; };
    const nomeIntervalo = () => R.info.intervalos.find((x) => String(x.seg) === selIntervalo?.value)?.nome;

    // --- contas ----------------------------------------------------------
    const selNicho = () => P.q("[data-nicho]");
    const nichoAtual = () => (selNicho() && selNicho().value ? E.nichos.find((x) => mesmoId(x.id, selNicho().value)) || null : null);
    const escolhidas = () => P.qa("input[data-conta]:checked").map((x) => E.contas.find((c) => mesmoId(c.id, x.dataset.conta))).filter(Boolean);
    const diretas = () => escolhidas().filter((c) => c.rede === "tiktok" && c.modo === "direto");

    async function carregarContasAgendar() {
      const caixa = P.q("[data-contas]");
      caixa.innerHTML = `<p class="painel-nota">Carregando as contas…</p>`;
      const r = await api().site_preparar_agendar();
      if (P.fechado) return;
      if (r.erro) {
        caixa.innerHTML = `<p class="painel-texto erro">${esc(r.erro)}</p>
          <div><button class="btn-secondary" type="button" data-resolver>${r.tipo === "senha" ? "Ligar ao site…" : "Tentar de novo"}</button></div>`;
        caixa.querySelector("[data-resolver]").onclick = () => (r.tipo === "senha" ? abrirSenha(carregarContasAgendar) : carregarContasAgendar());
        atualizar();
        return;
      }
      E.contas = r.contas; E.nichos = r.nichos; E.ultima = r.ultima || {};
      if (selIntervalo && E.ultima.intervalo) {
        const x = R.info.intervalos.find((i) => i.nome === E.ultima.intervalo);
        if (x) selIntervalo.value = String(x.seg);
      }
      if (!E.contas.length) {
        caixa.innerHTML = `<p class="painel-nota">Nenhuma conta conectada ainda.</p>
          <div><button class="btn-primary sm" type="button" data-ir-contas>Conectar contas…</button></div>`;
        caixa.querySelector("[data-ir-contas]").onclick = () => { P.fechar(); abrirContas(); };
        atualizar();
        return;
      }
      const nomeNicho = Object.fromEntries(E.nichos.map((x) => [String(x.id), x.nome]));
      const antes = new Set((E.ultima.contas || []).map(String));
      const boas = E.contas.filter((c) => !c.problema);
      caixa.innerHTML = `
        ${E.nichos.length ? `<div class="linha-campos">Nicho
          <select class="select-input" data-nicho><option value="">(escolher as contas na mão)</option>${E.nichos.map((x) => `<option value="${esc(x.id)}">${esc(x.nome)}</option>`).join("")}</select></div>` : ""}
        <div>${E.contas.map((c) => {
          const marcada = (antes.size ? antes.has(String(c.id)) : boas.length <= 2) && !c.problema;
          let extra = c.nicho != null && nomeNicho[String(c.nicho)] ? ` · ${nomeNicho[String(c.nicho)]}` : "";
          if (c.rede === "tiktok") extra += c.modo === "direto" ? " (postar direto)" : " (rascunho)";
          return `<label class="check-linha ${c.problema ? "off" : ""}">
            <input type="checkbox" data-conta="${esc(c.id)}" ${marcada ? "checked" : ""} ${c.problema ? "disabled" : ""} />
            <span class="rede-dot" style="--rede:${corRede(c.rede)}"></span>${esc(nomeRede(c.rede))} ${esc(nomeConta(c))}
            <small>${esc(extra)}${c.problema ? " (precisa conectar de novo)" : ""}</small></label>`;
        }).join("")}</div>`;
      caixa.addEventListener("change", (e) => {
        if (e.target.matches("[data-nicho]")) usarNicho(true);
        else atualizar();
      });
      // da ultima vez foi por nicho? comeca no mesmo nicho (e nos horarios dele, se foi assim)
      if (selNicho() && E.nichos.some((x) => mesmoId(x.id, E.ultima.nicho))) {
        selNicho().value = String(E.ultima.nicho);
        usarNicho(E.ultima.modo === "nicho");
      } else {
        atualizar();
      }
    }

    function usarNicho(nosHorarios = true) {
      const nicho = nichoAtual();
      if (nicho) {
        P.qa("input[data-conta]").forEach((cb) => {
          const c = E.contas.find((x) => mesmoId(x.id, cb.dataset.conta));
          cb.checked = !!c && mesmoId(c.nicho, nicho.id) && !c.problema;
        });
        if (nosHorarios && nicho.horarios?.horas?.length) setModo("nicho");
      }
      if (!(nicho && nicho.horarios?.horas?.length) && modo() === "nicho") setModo("agendar");
      atualizar();
    }

    // --- previsao e botao --------------------------------------------------
    async function atualizar() {
      const m = modo();
      const nicho = nichoAtual();
      const comGrade = !!(nicho && nicho.horarios?.horas?.length);
      if (!editando) {
        const opc = P.q("[data-opcao-nicho]");
        opc.classList.toggle("off", !comGrade);
        opc.querySelector("input").disabled = !comGrade;
        P.q("[data-texto-nicho]").textContent = comGrade
          ? `Nos próximos horários livres do ${nicho.nome}: ${nicho.texto}`
          : "Nos próximos horários livres do nicho (escolha um nicho com horários)";
      }
      selDia.disabled = inHora.disabled = !(m === "agendar" || editando);
      if (selIntervalo) selIntervalo.disabled = m === "nicho";
      ok.textContent = editando ? "Salvar" : m === "agora" && n === 1 ? "Postar agora" : n === 1 ? "Agendar" : `Agendar ${n} cortes`;
      if (!editando) { atualizarTiktok(); P.q("[data-youtube]").hidden = !escolhidas().some((c) => c.rede === "youtube"); }
      const meu = ++E.pedido;
      const contas = escolhidas().map((c) => c.id);
      const ids = contas.length ? contas : nicho ? E.contas.filter((c) => mesmoId(c.nicho, nicho.id)).map((c) => c.id) : [];
      const r = await api().site_horarios(m, n, m === "agendar" ? epoch() : null, selIntervalo ? Number(selIntervalo.value) : 0, nicho, ids);
      if (meu !== E.pedido || P.fechado) return;
      E.lista = r.lista || [];
      E.problema = r.problema || null;
      const prev = P.q("[data-previsao]");
      prev.textContent = r.problema || r.texto || "";
      prev.classList.toggle("problema", !!r.problema);
    }

    function contar() {
      if (!legenda) return;
      const c = legenda.value.length, max = R.info.maxLegenda;
      const el = P.q("[data-contador]");
      el.textContent = `${c} de ${max} letras`;
      el.classList.toggle("passou", c > max);
    }

    // --- TikTok "postar direto" (regras do TikTok: escolher a privacidade sem nada
    //     marcado, interacoes desmarcadas, divulgacao comercial e o aviso de musica) --
    async function atualizarTiktok() {
      const caixa = P.q("[data-tiktok]");
      const ds = diretas();
      if (!ds.length) { caixa.hidden = true; E.chaveTT = null; E.infos = null; return; }
      caixa.hidden = false;
      const chave = ds.map((c) => c.id).join(",");
      if (chave === E.chaveTT) return;
      E.chaveTT = chave; E.infos = null;
      caixa.innerHTML = `<h4 class="bloco-titulo">TikTok: postar direto</h4><p class="painel-nota">Lendo as opções da conta no TikTok…</p>`;
      const r = await api().site_tiktok_info(ds.map((c) => c.id));
      if (chave !== E.chaveTT || P.fechado) return;
      if (r.erro) { caixa.innerHTML = `<h4 class="bloco-titulo">TikTok: postar direto</h4><p class="painel-texto erro">Não consegui ler as opções da conta: ${esc(r.erro)}</p>`; return; }
      const infos = E.infos = r.infos;
      let privs = null;
      for (const i of infos) {
        const o = i.privacy_level_options || [];
        privs = privs === null ? [...o] : privs.filter((x) => o.includes(x));
      }
      E.privs = privs || [];
      E.maxDuracao = Math.min(...infos.map((i) => Number(i.max_video_post_duration_sec) || 600));
      const nomes = infos.map((i) => i.creator_nickname || i.creator_username || "?").join(", ");
      const permitir = [["comentarios", "Permitir comentários", "comment_disabled"], ["dueto", "Permitir dueto", "duet_disabled"], ["stitch", "Permitir stitch", "stitch_disabled"]];
      caixa.innerHTML = `
        <h4 class="bloco-titulo">TikTok: postar direto</h4>
        <p class="painel-nota" style="color:var(--texto)">Conta: <strong>${esc(nomes)}</strong></p>
        <div class="linha-campos">Quem pode ver <select class="select-input sm" data-priv-tt></select></div>
        <div class="linha-campos">${permitir.map(([k, t, campo]) => {
          const off = infos.some((i) => i[campo]);
          return `<label class="check-linha ${off ? "off" : ""}"><input type="checkbox" data-permitir="${k}" ${off ? "disabled" : ""} />${esc(t)}</label>`;
        }).join("")}</div>
        <label class="check-linha"><input type="checkbox" data-comercial />Divulgação de conteúdo comercial</label>
        <div data-caixa-comercial hidden style="padding-left:24px">
          <label class="check-linha"><input type="checkbox" data-sua-marca />Sua marca (o vídeo fica marcado como "Conteúdo promocional")</label>
          <label class="check-linha"><input type="checkbox" data-de-marca />Conteúdo de marca (fica marcado como "Parceria paga")</label>
        </div>
        <p class="painel-nota" data-consentimento></p>
        <p class="painel-nota">O TikTok pode levar alguns minutos para mostrar o vídeo no perfil. Até aprovar o seu app, só funciona "Só eu", com a conta privada.</p>`;
      caixa.onchange = (e) => { if (e.target.matches("[data-comercial], [data-sua-marca], [data-de-marca]")) atualizarComercial(); };
      atualizarComercial();
    }

    function atualizarComercial() {
      const caixa = P.q("[data-tiktok]");
      const comercial = caixa.querySelector("[data-comercial]").checked;
      caixa.querySelector("[data-caixa-comercial]").hidden = !comercial;
      const marca = comercial && caixa.querySelector("[data-de-marca]").checked;
      // conteudo de marca nao pode ser "So eu" (regra do TikTok): a opcao some da lista
      const sel = caixa.querySelector("[data-priv-tt]");
      const atual = sel.value;
      const visiveis = E.privs.filter((x) => !(marca && x === "SELF_ONLY"));
      sel.innerHTML = `<option value="">Escolha…</option>` + visiveis.map((x) => `<option value="${x}">${esc(R.info.privTiktok[x] || x)}</option>`).join("");
      sel.value = visiveis.includes(atual) ? atual : "";
      caixa.querySelector("[data-consentimento]").textContent = marca
        ? "Ao postar, você concorda com a Política de Conteúdo de Marca e a Confirmação de Uso de Música do TikTok."
        : "Ao postar, você concorda com a Confirmação de Uso de Música do TikTok.";
    }

    function opcoesTiktok() {
      const caixa = P.q("[data-tiktok]");
      if (!E.infos) return { erro: "Espere carregar as opções do TikTok (ou desmarque a conta)." };
      const priv = caixa.querySelector("[data-priv-tt]").value;
      if (!priv) return { erro: "Escolha quem pode ver o vídeo no TikTok." };
      const comercial = caixa.querySelector("[data-comercial]").checked;
      const sua = caixa.querySelector("[data-sua-marca]").checked, de = caixa.querySelector("[data-de-marca]").checked;
      if (comercial && !(sua || de)) return { erro: "Em conteúdo comercial, marque Sua marca, Conteúdo de marca ou os dois." };
      const op = { privacidade: priv, sua_marca: comercial && sua, conteudo_de_marca: comercial && de };
      caixa.querySelectorAll("[data-permitir]").forEach((cb) => { op[cb.dataset.permitir] = cb.checked; });
      return op;
    }

    // --- confirmar -------------------------------------------------------
    async function confirmarAgendar() {
      if (E.enviando) return;
      P.msg("");
      const texto = legenda ? legenda.value.trim() : null;
      if (texto != null && texto.length > R.info.maxLegenda) { P.msg(`A legenda passa de ${R.info.maxLegenda} letras.`); return; }
      if (editando) {
        const q = epoch();
        if (q == null) { P.msg("Confira a hora digitada."); return; }
        if (q < Date.now() / 1000 + 60) { P.msg("Esse horário já passou. Escolha outro."); return; }
        ok.disabled = true;
        const r = await api().site_editar(post.id, q, texto);
        ok.disabled = false;
        if (r.erro) { P.msg(r.erro); return; }
        P.fechar();
        toast("Postagem mudada.", "ok");
        window.recarregarPostagens();
        return;
      }
      const contas = escolhidas();
      if (!contas.length) { P.msg("Marque pelo menos uma conta."); return; }
      await atualizar();
      const agora = modo() === "agora";
      if (E.problema) { P.msg(E.problema); return; }
      if (!E.lista.length) { P.msg("Confira a hora digitada."); return; }
      if (!agora && E.lista[0] < Date.now() / 1000 + 60) { P.msg("Esse horário já passou. Escolha outro (ou marque Agora)."); return; }
      let opTT = {};
      if (diretas().length) {
        opTT = opcoesTiktok();
        if (opTT.erro) { P.msg(opTT.erro); return; }
      }
      const opYT = { privacidade: P.q("[data-priv-yt]").value || "public" };
      const temYoutube = contas.some((c) => c.rede === "youtube");
      const destinos = contas.map((c) => ({
        conta: c.id,
        opcoes: c.rede === "tiktok" && c.modo === "direto" ? opTT : c.rede === "youtube" ? opYT : {},
      }));
      const nicho = nichoAtual();
      const pedido = {
        itens, quandos: E.lista, agora, legenda: n === 1 ? texto : null, destinos,
        maxTiktok: diretas().length ? E.maxDuracao : 0, temYoutube,
        lembrar: { contas: contas.map((c) => c.id), nicho: nicho ? nicho.id : null, modo: modo(), intervalo: selIntervalo ? nomeIntervalo() : E.ultima.intervalo },
      };
      ok.disabled = true;
      P.q("[data-andamento]").hidden = false;
      P.q("[data-barra]").style.width = "0%";
      P.q("[data-andamento-texto]").textContent = "Enviando para o site…";
      handlers.envio = (d) => {
        if (P.fechado) return;
        P.q("[data-barra]").style.width = ((d.i + d.fracao) / d.n) * 100 + "%";
        P.q("[data-andamento-texto]").textContent = `Enviando para o site${d.n > 1 ? ` o corte ${d.i + 1} de ${d.n}` : ""}… ${Math.round(d.fracao * 100)}%`;
      };
      handlers["envio-fim"] = (d) => {
        E.enviando = false;
        delete handlers.envio;
        delete handlers["envio-fim"];
        window.recarregarPostagens();
        if (d.cancelado) {
          P.fechar();
          if (d.feitos) toast(`Parei o envio. ${d.feitos} corte(s) já tinham ficado agendados.`);
          return;
        }
        if (d.erro && !d.feitos) {
          ok.disabled = false;
          P.q("[data-andamento]").hidden = true;
          P.msg(d.erro);
          return;
        }
        P.fechar();
        if (d.erro) confirmar({ titulo: `${d.feitos} de ${d.n} cortes foram agendados`, texto: "O resto deu erro:\n\n" + d.erro, ok: "OK", soOk: true });
        else if (d.agora) toast("Enviado! O site já está postando." + avisoZap(), "ok");
        else toast((d.n === 1 ? "Postagem agendada!" : `${d.n} cortes agendados!`) + " Veja na aba Postagens.", "ok");
      };
      E.enviando = true;
      const r = await api().site_agendar(pedido);
      if (r.erro) {
        E.enviando = false;
        ok.disabled = false;
        P.q("[data-andamento]").hidden = true;
        P.msg(r.erro);
      }
    }

    // --- ligar tudo ------------------------------------------------------
    P.el.addEventListener("change", (e) => {
      if (e.target.name === "quando" || e.target === selDia || e.target === selIntervalo) atualizar();
    });
    inHora.addEventListener("input", () => atualizar());
    if (legenda) { legenda.addEventListener("input", contar); contar(); }
    ok.onclick = confirmarAgendar;

    const capa = P.q("[data-capa]");
    (editando ? api().site_capa_post(post.origem || "", true) : api().capa_corte(itens[0].arquivo, itens[0].capa)).then((img) => {
      capa.classList.remove("skeleton");
      if (img) capa.innerHTML = `<img src="${img}" alt="" />`;
    });
    if (editando) atualizar();
    else carregarContasAgendar();
  };

  // -------------------------------------------------------------------
  // Botoes fixos das telas
  // -------------------------------------------------------------------
  $("postLista").addEventListener("click", acaoPost);
  $("postFiltro").addEventListener("change", () => { R.postAssinatura = null; montarPostagens(); });
  $("btnPostAtualizar").addEventListener("click", () => { carregarPostagens(true); toast("Atualizando…"); });
  $("btnNovaPostagem").addEventListener("click", () => window.novaPostagem());
  $("contasLista").addEventListener("click", cliqueContas);
  $("contasLista").addEventListener("change", mudancaContas);
  $("btnContasAtualizar").addEventListener("click", () => { carregarContas(); toast("Atualizando…"); });
  $("btnNovoNicho").addEventListener("click", () => abrirNicho(null));
})();
