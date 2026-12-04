# -*- coding: utf-8 -*-
"""
PUP_CORTES - a janela nova (visual "Nevoa", em HTML)

A tela e feita em HTML/CSS/JS (pasta interface\\) e roda numa janela normal do
Windows com o motor do Edge (WebView2, que ja vem no Windows 10 e 11), pelo
pywebview. O Python continua fazendo tudo: esta classe Api e a ponte - a tela
chama `pywebview.api.<funcao>()` e recebe a resposta.

Quem abre e o app_cortes.pyw (o pup_cortes.exe nao muda): se o pywebview ou o
WebView2 faltarem, ele abre a janela classica (Tkinter). As abas Postagens e
Contas (versao da loja, com o redes.py) tambem sao feitas aqui.
"""

import base64
import datetime
import io
import json
import os
import threading
import time
import traceback
from pathlib import Path

import controle
import cortes
import formatar

PASTA_TELA = cortes.BASE / "interface"

EMPRESAS = [("qwen", "Alibaba"), ("gemma", "Google"), ("hunyuan", "Tencent"), ("deepseek", "DeepSeek"),
            ("internvl", "Shanghai AI Lab"), ("mimo", "Xiaomi"), ("glm", "Zhipu (Z.ai)"),
            ("kimi", "Moonshot"), ("ernie", "Baidu"), ("seed", "ByteDance")]


# ----------------------------------------------------------------------------
# Area de transferencia do Windows (sem o Tk)
# ----------------------------------------------------------------------------

def _clipboard():
    import ctypes
    from ctypes import wintypes
    u32, k32 = ctypes.WinDLL("user32"), ctypes.WinDLL("kernel32")
    u32.OpenClipboard.argtypes = (wintypes.HWND,)
    u32.GetClipboardData.restype = wintypes.HANDLE
    u32.GetClipboardData.argtypes = (wintypes.UINT,)
    u32.SetClipboardData.restype = wintypes.HANDLE
    u32.SetClipboardData.argtypes = (wintypes.UINT, wintypes.HANDLE)
    k32.GlobalAlloc.restype = wintypes.HGLOBAL
    k32.GlobalAlloc.argtypes = (wintypes.UINT, ctypes.c_size_t)
    k32.GlobalLock.restype = ctypes.c_void_p
    k32.GlobalLock.argtypes = (wintypes.HGLOBAL,)
    k32.GlobalUnlock.argtypes = (wintypes.HGLOBAL,)
    return ctypes, u32, k32


def ler_area_de_transferencia():
    try:
        ctypes, u32, k32 = _clipboard()
        for _ in range(5):  # outro programa pode estar com ela aberta
            if u32.OpenClipboard(None):
                break
            time.sleep(0.05)
        else:
            return ""
        try:
            h = u32.GetClipboardData(13)  # CF_UNICODETEXT
            if not h:
                return ""
            p = k32.GlobalLock(h)
            try:
                return ctypes.wstring_at(p) if p else ""
            finally:
                k32.GlobalUnlock(h)
        finally:
            u32.CloseClipboard()
    except Exception:
        return ""


def copiar_para_area(texto):
    ctypes, u32, k32 = _clipboard()
    dados = ctypes.create_unicode_buffer(texto)
    tam = ctypes.sizeof(dados)
    h = k32.GlobalAlloc(0x0002, tam)  # GMEM_MOVEABLE
    p = k32.GlobalLock(h)
    ctypes.memmove(p, dados, tam)
    k32.GlobalUnlock(h)
    for _ in range(5):
        if u32.OpenClipboard(None):
            break
        time.sleep(0.05)
    else:
        return False
    try:
        u32.EmptyClipboard()
        return bool(u32.SetClipboardData(13, h))
    finally:
        u32.CloseClipboard()


# ----------------------------------------------------------------------------
# Imagens para a tela (JPEG em data URI: nada de arquivo solto)
# ----------------------------------------------------------------------------

def gb(bytes_):
    return round((bytes_ or 0) / 1024 ** 3, 2)


def empresa(nome):
    n = nome.lower()
    for chave, quem in EMPRESAS:
        if chave in n:
            return quem
    return ""


class Api:
    """Tudo o que a tela pode pedir ao Python. Cada chamada roda numa linha
    separada (o pywebview cuida disso): pode demorar sem travar a janela."""

    def __init__(self, ac, video=None):
        self._ac = ac                     # o app_cortes (funcoes de miniatura, frases, etc.)
        self._janela = None
        self._video_inicial = video
        self._cfg = cortes.carregar_config()
        self._erro_ffmpeg = None
        try:
            cortes.FFMPEG, cortes.FFPROBE = cortes.achar_ffmpeg()
        except cortes.ErroAmigavel as e:
            self._erro_ffmpeg = str(e)
        self._proc = None
        self._video = None
        self._preparando = False
        self._desistir = False
        self._problema = None
        self._frase_ia = None
        self._parar_download = None
        self._parar_modelo = None
        self._atualizacao = None
        self._pode_fechar = False
        self._ultimo_evento = {}
        self._postagens_pendentes = None
        self._postagens_resp = None      # para achar os horarios livres do nicho
        self._enviando = self._cancelar_envio = False

    # --- comunicacao com a tela -------------------------------------------------
    def _evento(self, nome, dados=None, intervalo=0.0):
        """Manda um aviso para a tela (window.receber). `intervalo`: no maximo
        um aviso desse tipo a cada tantos segundos (barras de progresso)."""
        agora = time.time()
        if intervalo and agora - self._ultimo_evento.get(nome, 0) < intervalo:
            return
        self._ultimo_evento[nome] = agora
        if self._janela is None:
            return
        try:
            self._janela.evaluate_js(f"window.receber && window.receber({json.dumps(nome)}, "
                                     f"{json.dumps(dados, ensure_ascii=False)})")
        except Exception:
            pass

    def _imagem(self, img, w=None, h=None, qualidade=82):
        if img is None:
            return None
        try:
            if w and h:
                img = self._ac.encaixar(img, w, h)
            buf = io.BytesIO()
            img.convert("RGB").save(buf, "JPEG", quality=qualidade)
            return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
        except Exception:
            return None

    def _registrar(self):
        self._ac.registrar_erro(traceback.format_exc())

    # --- comeco -----------------------------------------------------------------
    def iniciar(self):
        cfg = self._cfg = cortes.carregar_config()
        qtd = int(cfg["geral"]["quantidade_cortes"] or 5)
        dados = {
            "ffmpegErro": formatar.texto_erro(self._erro_ffmpeg) if self._erro_ffmpeg else None,
            "rodando": controle.rodando_agora(),
            "site": self._ac.SITE,
            "tipo": self._ac.tipo_salvo(cfg),
            "qtd": qtd,
            "qtds": sorted(set(self._ac.QTDS + [qtd])),
            "jogo": cfg["gameplay"].get("jogo", "").strip(),
            "videoInicial": None,
            "frases": self._ac.FRASES,
            "frasesGameplay": self._ac.FRASES_GAMEPLAY,
            "etapas": self._ac.ETAPAS,
            "etapasGameplay": self._ac.ETAPAS_GAMEPLAY,
            "avisoZap": bool(self._ac.zap and self._ac.zap.avisos_ligados(cfg)),
        }
        if self._video_inicial:
            dados["videoInicial"] = str(self._video_inicial)
            self._video_inicial = None
        return dados

    # --- video ------------------------------------------------------------------
    def escolher_arquivo(self):
        import webview
        tipos = ";".join("*" + e for e in sorted(cortes.EXTENSOES))  # o pywebview so aceita ";"
        inicial = cortes.PASTA_ENTRADA if cortes.PASTA_ENTRADA.exists() else Path.home()
        r = self._janela.create_file_dialog(webview.FileDialog.OPEN, directory=str(inicial),
                                            file_types=(f"Vídeos ({tipos})", "Todos os arquivos (*.*)"))
        return str(r[0]) if r else None

    def info_video(self, caminho):
        video = Path(caminho)
        if not video.exists() or video.suffix.lower() not in cortes.EXTENSOES:
            return {"erro": f"Esse arquivo não é um vídeo que eu sei cortar: {video.name}"}
        try:
            info = cortes.info_video(video)
        except Exception as e:
            return {"erro": formatar.texto_erro(e)[:300]}
        img = self._ac.quadro_do_video(video, min(30.0, info["dur"] / 3), 640)
        pasta = cortes.PASTA_SAIDA / cortes.nome_seguro(video.stem, 60)
        try:
            tamanho = video.stat().st_size
        except OSError:
            tamanho = 0
        return {"caminho": str(video), "nome": video.name, "duracao": formatar.duracao(info["dur"]),
                "largura": info["w"], "altura": info["h"], "bytes": tamanho, "audio": bool(info["audio"]),
                "jaCortado": (pasta / "POSTAGENS.txt").exists(), "pastaCortes": str(pasta),
                "miniatura": self._imagem(img, 640, 360)}

    def baixar_video(self, texto=""):
        if self._parar_download is not None:
            return {"erro": "Já tem um vídeo baixando."}
        url = controle.achar_link(texto) or controle.achar_link(ler_area_de_transferencia())
        if not url:
            return {"semLink": True}
        parar = self._parar_download = threading.Event()
        self._evento("download", {"etapa": "preparando", "pct": 0, "titulo": "", "url": url})

        def progresso(etapa, pct, titulo):
            mudou = etapa != self._ultimo_evento.get("download_etapa")
            self._ultimo_evento["download_etapa"] = etapa
            self._evento("download", {"etapa": etapa, "pct": pct or 0, "titulo": titulo or ""},
                         intervalo=0 if mudou else 0.25)
        try:
            arq = controle.baixar_video(url, cortes.PASTA_ENTRADA, controle.qualidade_download(self._cfg),
                                        progresso, parar)
        except controle.DownloadCancelado:
            return {"cancelado": True}
        except cortes.ErroAmigavel as e:
            return {"erro": formatar.texto_erro(e), "url": url}
        except Exception as e:
            self._registrar()
            return {"erro": f"Não consegui baixar o vídeo: {e}", "url": url}
        finally:
            self._parar_download = None
        return {"caminho": str(arq), "url": url}

    def cancelar_download(self):
        if self._parar_download is not None:
            self._parar_download.set()
        return True

    def salvar_inicio(self, tipo=None, jogo=None):
        """O app lembra o tipo de video e o nome do jogo."""
        cfg = self._cfg
        if tipo in ("fala", "gameplay") and tipo != self._ac.tipo_salvo(cfg):
            cortes.salvar_opcao("geral", "tipo_video", tipo)
            cfg["geral"]["tipo_video"] = tipo
        if jogo is not None:
            jogo = str(jogo).strip()
            if jogo != cfg["gameplay"].get("jogo", "").strip():
                cortes.salvar_opcao("gameplay", "jogo", jogo)
                cfg["gameplay"]["jogo"] = jogo
        return True

    # --- meus cortes ------------------------------------------------------------
    def recentes(self, limite=4):
        lista = []
        for pasta in controle.resultados_recentes(int(limite)):
            try:
                itens = controle.ler_resultado(pasta)
                quando = formatar.quando((pasta / "POSTAGENS.txt").stat().st_mtime)
            except Exception:
                continue
            lista.append({"pasta": str(pasta), "nome": controle.nome_original(pasta),
                          "qtd": len(itens), "quando": quando})
        return lista

    def capa_recente(self, pasta):
        itens = controle.ler_resultado(Path(pasta))
        if not itens:
            return None
        return self._imagem(self._ac.imagem_do_corte(itens[0]), 180, 320)

    def resultado(self, pasta):
        pasta = Path(pasta)
        itens = controle.ler_resultado(pasta, self._cfg["video"]["credito"].strip())
        return {"pasta": str(pasta), "nome": controle.nome_original(pasta),
                "itens": [{"numero": i["numero"], "titulo": i["titulo"], "nota": i.get("nota"),
                           "arquivo": str(i["arquivo"]), "capa": str(i["capa"]) if i.get("capa") else None,
                           "legenda": i.get("legenda") or ""} for i in itens]}

    def capa_corte(self, arquivo, capa=None):
        item = {"arquivo": Path(arquivo), "capa": Path(capa) if capa else None}
        return self._imagem(self._ac.imagem_do_corte(item), 270, 480)

    def abrir(self, caminho):
        try:
            os.startfile(str(caminho))
            return True
        except Exception as e:
            return {"erro": f"Não consegui abrir: {e}"}

    def copiar(self, texto):
        try:
            return copiar_para_area(str(texto or ""))
        except Exception:
            self._registrar()
            return False

    # --- fazer os cortes ----------------------------------------------------------
    def fazer_cortes(self, video, qtd, tipo="fala", jogo=None):
        self.salvar_inicio(tipo, jogo)
        if controle.rodando_agora() or self._preparando:
            return {"jaRodando": True}
        self._video = Path(video)
        self._desistir, self._problema, self._frase_ia = False, None, None
        self._preparando = True
        threading.Thread(target=self._preparar, args=(Path(video), int(qtd), tipo), daemon=True).start()
        return {"ok": True}

    def _preparar(self, video, qtd, tipo):
        def avisar(texto):
            self._frase_ia = texto
        try:
            problema = controle.preparar_lm_studio(self._cfg, avisar)
        except Exception as e:
            self._registrar()
            problema = f"Erro ao preparar a inteligência artificial: {e}"
        if self._desistir:
            self._preparando = False
            return
        if problema:
            self._problema = problema
            self._preparando = False
            return
        try:
            self._proc = controle.iniciar_cortes([video], self._ac.SCRIPT, qtd=qtd, tipo=tipo)
        except Exception as e:
            self._registrar()
            self._problema = f"Não consegui começar os cortes: {e}"
        self._preparando = False

    def andamento(self):
        """Onde o corte esta (a tela pergunta umas 2 vezes por segundo)."""
        tipo = self._ac.tipo_salvo(self._cfg)
        if self._preparando:
            return {"fase": "preparando", "frase": self._frase_ia, "tipo": tipo,
                    "video": self._video.name if self._video else ""}
        if self._problema:
            p, self._problema = self._problema, None
            return {"fase": "erro", "titulo": "A inteligência artificial está desligada", "texto": p,
                    "video": str(self._video) if self._video else None}
        st = controle.ler_status()
        proc = self._proc
        if proc is not None and st.get("execucao") != proc.execucao:
            if proc.poll() is None:  # o cortes.py acabou de abrir e ainda nao escreveu o status
                return {"fase": "rodando", "etapa": "conferindo", "passo": 0, "alvo": 2, "teto": 5,
                        "tipo": tipo, "info": "", "video": self._video.name if self._video else ""}
            return self._terminar({"estado": "sem_status", "codigo": proc.returncode})
        vivo = controle.pid_vivo(st.get("pid")) or (proc is not None and proc.poll() is None)
        if st.get("estado") != "rodando" or not vivo:
            return self._terminar(st)
        if not self._video and st.get("video"):
            self._video = cortes.PASTA_ENTRADA / st["video"]
        agora_pct, teto = self._ac.progresso(st)
        n, total = (st.get("video_num") or 1), (st.get("videos_total") or 1)
        partes = []
        if st.get("etapa") == "gerando" and st.get("cortes_total"):
            partes.append(f"Corte {st.get('corte') or 0} de {st['cortes_total']}")
        if total > 1:
            partes.append(f"Vídeo {n} de {total}")
        return {"fase": "rodando", "etapa": st.get("etapa") or "conferindo",
                "passo": self._ac.numero_da_etapa(st),
                "alvo": ((n - 1) * 100 + agora_pct) / total, "teto": ((n - 1) * 100 + teto) / total,
                "tipo": st.get("tipo") or tipo, "info": " · ".join(partes), "inicio": st.get("inicio"),
                "video": self._video.name if self._video else (st.get("video") or "")}

    def _terminar(self, st):
        self._proc = None
        estado = st.get("estado")
        res = st.get("resultados") or []
        prontos = [r for r in res if not r.get("erro") and r.get("pasta")]
        video = str(self._video) if self._video else None
        if estado in ("concluido", "erro") and prontos:
            falhas = len(res) - len(prontos)
            return {"fase": "pronto", "pasta": str(cortes.PASTA_SAIDA / prontos[-1]["pasta"]),
                    "aviso": f"{falhas} vídeo(s) deram erro." if falhas else None}
        if estado == "cancelado":
            return {"fase": "cancelado"}
        if estado == "erro":
            erro = (res[-1].get("erro") if res else None) or st.get("erro") or "Erro desconhecido."
            return {"fase": "erro", "texto": formatar.texto_erro(erro), "video": video}
        texto = "O programa de cortes fechou sem terminar."
        cauda = controle.cauda_log()
        if cauda:
            texto += "\n\nÚltimas linhas:\n" + cauda
        return {"fase": "erro", "texto": texto, "video": video}

    def parar_cortes(self):
        if self._preparando:
            self._desistir = True
            self._preparando = False
            return {"fase": "cancelado"}
        st = controle.ler_status()
        proc = self._proc
        pid = proc.pid if (proc is not None and proc.poll() is None) else st.get("pid")
        try:
            controle.cancelar_corte(pid)
        except Exception:
            self._registrar()
        self._proc = None
        return {"fase": "cancelado"}

    def erro_tela(self, texto):
        """Erro de JavaScript na tela: vai para o logs\\app_erros.log."""
        self._ac.registrar_erro(f"Erro na tela nova: {texto}")
        return True

    def ver_log(self):
        return self.abrir(controle.ARQ_LOG)

    # --- IA (pilula do topo) ------------------------------------------------------
    def status_ia(self):
        cfg = self._cfg
        proprio = controle.servidor_proprio()
        ligado = controle.lm_ligado(cfg, timeout=2)
        modelo, visao = None, True
        if proprio:
            arq = Path(proprio.get("arquivo", ""))
            modelo = self._nome_modelo(arq)
            visao = bool(controle.mmproj_de(arq))
        if ligado:
            estado = "pronta" if not proprio or controle.saude(controle.porta_lm(cfg)) == "ok" else "ligando"
        elif controle.pode_ligar_lm(cfg):
            estado = "desligada"
        else:
            estado = "sem-modelo"
        return {"estado": estado, "modelo": modelo, "temVisao": visao,
                "avisoZap": bool(self._ac.zap and self._ac.zap.avisos_ligados(cfg))}

    # --- site da loja: Postagens, Contas e Programar (so com o redes.py) -----------
    def _redes(self):
        if not self._ac.SITE:
            raise RuntimeError("Esta versão não tem a parte do site.")
        return self._ac.redes

    def _erro_site(self, e):
        """Erro do site em texto para a tela. tipo "senha": falta ligar o PC ao site."""
        redes = self._ac.redes
        if redes and isinstance(e, redes.SemSenha):
            return {"erro": "Para conectar contas e programar postagens, este PC precisa estar ligado ao "
                            "site da loja. É a mesma senha dos avisos no WhatsApp, e só precisa fazer uma vez.",
                    "tipo": "senha"}
        if redes and isinstance(e, redes.SenhaErrada):
            return {"erro": str(e), "tipo": "senha"}
        if not (redes and isinstance(e, redes.ErroRede)):
            self._registrar()
        return {"erro": str(e) or "Não deu para falar com o site.", "tipo": "outro"}

    def _site(self, funcao):
        """Roda uma chamada ao site; erro vira {"erro", "tipo"}."""
        try:
            r = funcao()
            return {"ok": True} if r is None else r
        except Exception as e:
            return self._erro_site(e)

    def _texto_agendador(self, seg):
        return self._ac.texto_agendador(seg)

    def _nichos(self, lista):
        redes = self._ac.redes
        return [dict(n, texto=redes.texto_horarios(n.get("horarios"))) for n in (lista or [])]

    def site_info(self):
        """Constantes para as telas (nomes das redes, cores, limites)."""
        redes = self._redes()
        return {"nomes": redes.NOMES, "redes": list(redes.REDES), "cores": redes.CORES_NICHO,
                "corRede": self._ac.COR_REDE, "dias": redes.DIAS,
                "intervalos": [{"nome": t, "seg": s} for t, s in self._ac.INTERVALOS],
                "privYoutube": [{"valor": k, "nome": v} for k, v in redes.PRIVACIDADE_YOUTUBE.items()],
                "privTiktok": redes.PRIVACIDADE, "maxLegenda": redes.MAX_LEGENDA,
                "maxTituloYoutube": redes.MAX_TITULO_YOUTUBE}

    def site_contas(self):
        redes = self._redes()

        def buscar():
            r = redes.contas(self._cfg)
            faltam = [redes.NOMES[x] for x in redes.REDES if not r.get(f"{x}_pronto")]
            return {"contas": r.get("contas") or [], "nichos": self._nichos(r.get("nichos")),
                    "prontas": [x for x in redes.REDES if r.get(f"{x}_pronto")],
                    "tiktokDireto": bool(r.get("tiktok_direto")), "faltam": faltam,
                    "agendador": self._texto_agendador(r.get("agendador_seg"))}
        return self._site(buscar)

    def site_avatar(self, conta):
        try:
            return self._imagem(self._ac.avatar(conta, 88), qualidade=88)
        except Exception:
            return None

    def site_postagens(self):
        redes = self._redes()

        def buscar():
            r = redes.postagens(self._cfg)
            try:
                c = redes.contas(self._cfg)
                nichos = self._nichos(c.get("nichos"))
                ids = {n["id"] for n in nichos}
                nicho_da_conta = {x["id"]: (x.get("nicho") if x.get("nicho") in ids else None) for x in c["contas"]}
            except redes.ErroRede:
                nichos, nicho_da_conta = [], {}
            agora = time.time()
            hoje = datetime.date.today()

            def preparar(p, futura):
                q = p["quando"]
                dia = datetime.date.fromtimestamp(q)
                falta = (dia - hoje).days
                if futura and q - agora > 0:
                    quando = datetime.datetime.fromtimestamp(q).strftime("%H:%M")
                    daqui = redes.daqui_a(q - agora)
                else:
                    quando, daqui = redes.data_hora(q), ""
                if not futura:
                    grupo = "Já saíram (últimos 30 dias)"
                elif falta < 0:
                    grupo = "Atrasadas (o site ainda vai postar)"
                else:
                    nome = {0: "Hoje", 1: "Amanhã"}.get(falta, "")
                    grupo = f"{nome} · {redes.DIAS[dia.weekday()]} {dia:%d/%m}" if nome else f"{redes.DIAS[dia.weekday()]} {dia:%d/%m}"
                destinos = []
                for d in p["destinos"]:
                    texto, cor = redes.ESTADOS.get(d["estado"], (d["estado"], "#64748B"))
                    destinos.append(dict(d, redeNome=redes.NOMES.get(d["rede"], d["rede"]), estadoTexto=texto,
                                         estadoCor=cor))
                esperando = any(d["estado"] == "agendado" for d in p["destinos"])
                return dict(p, destinos=destinos, futura=futura, quandoTexto=quando, daqui=daqui, grupo=grupo,
                            dataHora=redes.data_hora(q),
                            nichos=sorted({nicho_da_conta.get(d["conta"]) for d in p["destinos"]},
                                          key=lambda x: (x is None, x or 0)),
                            podePostar=esperando,
                            podeMudar=esperando and all(d["estado"] in ("agendado", "cancelado") for d in p["destinos"]))
            prox = [preparar(p, True) for p in r.get("proximas") or []]
            ant = [preparar(p, False) for p in r.get("anteriores") or []]
            self._postagens_pendentes = len(prox)
            return {"proximas": prox, "anteriores": ant, "nichos": nichos,
                    "agendador": self._texto_agendador(r.get("agendador_seg"))}
        return self._site(buscar)

    def site_capa_post(self, origem, grande=False):
        item = self._ac.item_da_origem(origem)
        if not item:
            return None
        try:
            return self._imagem(self._ac.imagem_do_corte(item), *((270, 480) if grande else (108, 192)))
        except Exception:
            return None

    def site_abrir_link(self, url):
        import webbrowser
        url = str(url or "")
        if url.startswith(("https://", "http://")):
            webbrowser.open(url)
        return True

    def site_abrir_painel(self, qual="senha"):
        redes = self._redes()
        return self.site_abrir_link(redes.ADMIN_SENHA if qual == "senha" else redes.ADMIN_REDES)

    def site_ligar(self, senha):
        redes = self._redes()
        senha = str(senha or "").strip()
        if not senha:
            return {"erro": "Cole a senha primeiro."}
        try:
            redes.conferir_senha(self._cfg, senha)
        except redes.SenhaErrada:
            return {"erro": "Essa senha não confere. Copie de novo no painel e cole aqui."}
        except Exception as e:
            return self._erro_site(e)
        controle.salvar_senha(senha)
        self._cfg = cortes.carregar_config()
        return {"ok": True}

    # contas e nichos
    def site_conectar(self, rede, nicho=None):
        redes = self._redes()

        def comecar():
            url, state = redes.conectar(self._cfg, rede, nicho or None)
            self.site_abrir_link(url)
            return {"url": url, "state": state}
        return self._site(comecar)

    def site_conexao(self, state):
        redes = self._redes()
        try:
            return redes.conexao(self._cfg, state)
        except Exception:
            return {"estado": "esperando"}  # a internet piscou: pergunta de novo

    def site_desconectar(self, conta_id):
        return self._site(lambda: self._redes().desconectar(self._cfg, conta_id))

    def site_mover(self, conta_id, nicho_id=None):
        return self._site(lambda: self._redes().nicho_da_conta(self._cfg, conta_id, nicho_id or None))

    def site_modo(self, conta_id, modo):
        return self._site(lambda: self._redes().mudar_modo(self._cfg, conta_id, modo))

    def site_nicho_salvar(self, nicho_id, nome, cor, horarios):
        return self._site(lambda: {"id": self._redes().salvar_nicho(self._cfg, nicho_id or None, nome, cor, horarios)})

    def site_nicho_apagar(self, nicho_id):
        return self._site(lambda: self._redes().apagar_nicho(self._cfg, nicho_id))

    def site_previsao_grade(self, horarios):
        redes = self._redes()
        if not (horarios or {}).get("horas"):
            return {"texto": "Sem horários: ao programar, você escolhe o dia e a hora de cada vez."}
        if not horarios.get("dias"):
            return {"texto": "Marque pelo menos um dia."}
        proximos = redes.proximos_horarios(horarios, 3)
        return {"texto": f"Posta {redes.texto_horarios(horarios)}.",
                "proximos": [redes.data_hora(t) for t in proximos]}

    # postagens
    def site_postar_agora(self, post_id):
        return self._site(lambda: self._redes().postar_agora(self._cfg, post_id) and None)

    def site_cancelar(self, post_id):
        return self._site(lambda: self._redes().cancelar(self._cfg, post_id))

    def site_tentar(self, destino_id):
        return self._site(lambda: self._redes().tentar_de_novo(self._cfg, destino_id) and None)

    def site_editar(self, post_id, quando, legenda):
        redes = self._redes()
        if quando < time.time() + 60:
            return {"erro": "Esse horário já passou. Escolha outro."}
        if len(legenda or "") > redes.MAX_LEGENDA:
            return {"erro": f"A legenda passa de {redes.MAX_LEGENDA} letras."}
        return self._site(lambda: redes.editar(self._cfg, post_id, quando, legenda))

    # programar (agendar)
    def site_cortes_recentes(self):
        """Os ultimos videos cortados, com os cortes de cada um (para "Nova postagem")."""
        credito = self._cfg["video"]["credito"].strip()
        lista = []
        for pasta in controle.resultados_recentes(15):
            itens = controle.ler_resultado(pasta, credito)
            if itens:
                lista.append({"pasta": str(pasta), "nome": controle.nome_original(pasta),
                              "itens": [{"numero": i["numero"], "titulo": i["titulo"], "nota": i.get("nota"),
                                         "arquivo": str(i["arquivo"]),
                                         "capa": str(i["capa"]) if i.get("capa") else None,
                                         "legenda": i.get("legenda") or ""} for i in itens]})
        return lista

    def site_preparar_agendar(self):
        """Contas, nichos e o que foi escolhido da ultima vez (a janela abre igual)."""
        redes = self._redes()

        def buscar():
            r = redes.contas(self._cfg)
            try:
                self._postagens_resp = redes.postagens(self._cfg)  # horarios que ja estao tomados
            except redes.ErroRede:
                self._postagens_resp = None
            return {"contas": r.get("contas") or [], "nichos": self._nichos(r.get("nichos")),
                    "ultima": self._ac.carregar_json(self._ac.ARQ_ULTIMA_POSTAGEM, {})}
        return self._site(buscar)

    def site_horarios(self, modo, n, inicio=None, passo=0, nicho=None, contas=None):
        """Um horario (epoch) para cada corte, conforme o "Quando" escolhido, e o texto da previsao."""
        redes = self._redes()
        n = max(1, int(n or 1))
        if modo == "nicho":
            if not nicho:
                return {"lista": [], "problema": "Escolha o nicho."}
            tomados = redes.ocupados(self._postagens_resp, contas or [])
            lista = redes.proximos_horarios(nicho.get("horarios"), n, tomados)
            if len(lista) < n:
                return {"lista": [], "problema": f"Só achei {len(lista)} horário(s) livre(s) do nicho nos próximos 90 dias."}
        else:
            comeco = time.time() if modo == "agora" else inicio
            if comeco is None:
                return {"lista": [], "problema": "Confira a hora digitada."}
            lista = [comeco + i * (passo or 0) for i in range(n)]
        if n == 1:
            texto = "Sai assim que terminar de enviar para o site." if modo == "agora" else f"Sai {redes.data_hora(lista[0])}."
        elif modo == "nicho" and n <= 5:
            texto = "Vão sair: " + ", ".join(redes.data_hora(x) for x in lista) + "."
        else:
            primeiro = "assim que enviar" if modo == "agora" else redes.data_hora(lista[0])
            texto = f"1º corte {primeiro}, último {redes.data_hora(lista[-1])}."
        return {"lista": lista, "texto": texto}

    def site_tiktok_info(self, ids):
        redes = self._redes()
        return self._site(lambda: {"infos": [redes.tiktok_info(self._cfg, i) for i in ids]})

    def site_agendar(self, pedido):
        """Manda os cortes para o site numa linha separada. O andamento chega na tela
        pelos avisos "envio" e "envio-fim"."""
        redes = self._redes()
        if self._enviando:
            return {"erro": "Já tem um envio em andamento."}
        itens = [dict(i, arquivo=Path(i["arquivo"]), capa=Path(i["capa"]) if i.get("capa") else None)
                 for i in pedido["itens"]]
        quandos, agora, legenda = pedido["quandos"], bool(pedido.get("agora")), pedido.get("legenda")
        destinos, maximo, limite_yt = pedido["destinos"], int(pedido.get("maxTiktok") or 0), 0
        if pedido.get("temYoutube"):
            limite_yt = redes.MAX_SHORT
        if legenda is not None and len(legenda) > redes.MAX_LEGENDA:
            return {"erro": f"A legenda passa de {redes.MAX_LEGENDA} letras."}
        self._ac.gravar_json(self._ac.ARQ_ULTIMA_POSTAGEM, pedido.get("lembrar") or {})
        self._enviando, self._cancelar_envio = True, False
        cfg, n = self._cfg, len(itens)

        def trabalho():
            feitos, erro = [], None
            try:
                for i, item in enumerate(itens):
                    if self._cancelar_envio:
                        raise redes.ErroRede("Envio cancelado.")
                    if maximo or limite_yt:
                        dur = cortes.info_video(item["arquivo"])["dur"]
                        if maximo and dur > maximo:
                            raise redes.ErroRede(f"O corte {item['numero']:02d} tem {dur:.0f} s, e essa conta do "
                                                 f"TikTok só aceita até {maximo} s.")
                        if limite_yt and dur > limite_yt:
                            raise redes.ErroRede(f"O corte {item['numero']:02d} tem {dur:.0f} s, e o YouTube "
                                                 "Shorts só aceita até 3 minutos.")
                    quando = max(quandos[i], time.time()) if agora else quandos[i]
                    leg = legenda if legenda is not None else (item.get("legenda") or item["titulo"])
                    redes.agendar(cfg, item, quando, leg, destinos,
                                  lambda f, i=i: self._evento("envio", {"i": i, "n": n, "fracao": f}, intervalo=0.2),
                                  lambda: self._cancelar_envio)
                    feitos.append(item["numero"])
            except Exception as e:
                if not isinstance(e, redes.ErroRede):
                    self._registrar()
                erro = str(e)
            cancelado = self._cancelar_envio
            self._enviando = False
            self._evento("envio-fim", {"feitos": len(feitos), "n": n, "erro": erro, "agora": agora,
                                       "cancelado": cancelado})
            self._empurrar()
        threading.Thread(target=trabalho, daemon=True).start()
        return {"ok": True}

    def site_cancelar_envio(self):
        self._cancelar_envio = True
        return True

    def _empurrar(self):
        """Empurrao no agendador do site logo depois de programar."""
        try:
            r = self._ac.redes.processar(self._cfg)
            if isinstance(r, dict):
                self._postagens_pendentes = r.get("pendentes")
        except Exception:
            pass

    def vigiar_postagens(self):

        """Com o app aberto, da um empurrao no agendador do site (como a janela classica)."""
        if not self._ac.SITE:
            return
        redes = self._ac.redes
        while True:
            try:
                if redes.ligado(self._cfg):
                    r = redes.processar(self._cfg)
                    if isinstance(r, dict):
                        self._postagens_pendentes = r.get("pendentes")
            except Exception:
                pass
            time.sleep(60 if self._postagens_pendentes else 300)

    # --- ajustes ----------------------------------------------------------------
    def ler_ajustes(self):
        cfg = self._cfg = cortes.carregar_config()
        q = str(cfg["video"].get("qualidade_download", "1080")).strip().lower()
        if q.startswith(("max", "máx")):
            qualidade = "max"
        else:
            try:
                qualidade = "720" if int("".join(c for c in q if c.isdigit()) or 1080) <= 720 else "1080"
            except ValueError:
                qualidade = "1080"
        return {"cor": cfg["video"]["cor_destaque"].strip().lower() or "amarelo",
                "credito": cfg["video"]["credito"].strip(),
                "qtd": int(cfg["geral"]["quantidade_cortes"] or 5),
                "qtds": sorted(set(self._ac.QTDS + [int(cfg["geral"]["quantidade_cortes"] or 5)])),
                "tema": cfg["ia"]["tema_do_canal"].strip(),
                "qualidade": qualidade,
                "cores": [{"id": n, "hex": "#%02X%02X%02X" % tuple(rgb)} for n, rgb in cortes.CORES_RGB.items()],
                "pastaModelos": str(controle.pasta_modelos(cfg)),
                "endereco": controle.url_lm(cfg),
                "motor": controle.versao_motor(),
                "versaoApp": controle.versao_instalada(),
                "site": self._ac.SITE}

    def salvar_ajustes(self, d):
        cortes.salvar_opcao("video", "cor_destaque", d.get("cor") or "amarelo")
        cortes.salvar_opcao("geral", "quantidade_cortes", int(d.get("qtd") or 5))
        cortes.salvar_opcao("video", "credito", d.get("credito") or "")
        cortes.salvar_opcao("ia", "tema_do_canal", d.get("tema") or "")
        cortes.salvar_opcao("video", "qualidade_download",
                            {"720": "720", "max": "maxima"}.get(d.get("qualidade"), "1080"))
        self._cfg = cortes.carregar_config()
        return True

    def _nome_modelo(self, arq):
        arq = Path(arq)
        for m in controle.MODELOS_PRONTOS:
            if arq.name.lower() == m["arquivo"].lower():
                return m["nome"]
        return arq.stem

    def _pasta_modelos(self):
        pasta = controle.pasta_modelos(self._cfg)
        if str(pasta).lower() == controle.PASTA_MODELOS_PADRAO.lower():
            try:
                pasta.mkdir(exist_ok=True)  # a pasta modelos\ do programa: cria na primeira vez
            except OSError:
                pass
        return pasta

    def situacao_ia(self):
        cfg = self._cfg
        pasta = self._pasta_modelos()
        arquivos = controle.listar_gguf(pasta)
        sit = controle.situacao_modelo_local(cfg)
        proprio, lms = sit["proprio"], sit["lmstudio"]
        modelos = []
        for item in arquivos:
            if proprio and controle._mesmo_arquivo(proprio.get("arquivo", ""), item["arquivo"]):
                situacao = "app"
            elif controle.modelo_do_arquivo(item["arquivo"], lms):
                situacao = "lmstudio"
            else:
                situacao = ""
            modelos.append({"arquivo": str(item["arquivo"]), "nome": self._nome_modelo(item["arquivo"]),
                            "nomeArquivo": item["nome"], "gb": gb(item["bytes"]),
                            "temVisao": bool(controle.mmproj_de(item["arquivo"])), "situacao": situacao})
        if not sit["motor"]:
            estado = "sem-motor"
        elif proprio:
            if sit.get("saude") != "ok":
                estado = "carregando"
            else:
                estado = "pronta" if sit.get("inteiro_na_placa") else "nao-coube"
        elif lms or sit["lmstudio_motores"]:
            estado = "lmstudio"
        elif sit["porta_ocupada"]:
            estado = "porta-ocupada"
        else:
            estado = "desligada"
        return {"estado": estado,
                "modelo": self._nome_modelo(proprio.get("arquivo", "")) if proprio else None,
                "apelido": proprio.get("apelido") if proprio else None,
                "ramModelo": gb(sit.get("ram_proprio")) if sit.get("ram_proprio") else None,
                "lmstudio": [c.get("identifier", "?") for c in lms],
                "modelos": modelos, "pasta": str(pasta), "pastaExiste": pasta.is_dir(),
                "motor": controle.versao_motor(), "endereco": controle.url_lm(cfg)}

    def memoria(self):
        placa = controle.memoria_da_placa()
        ram = controle.ram_do_pc()
        return {"placa": {"nome": placa[0] or "Placa de vídeo", "usadoGB": gb(placa[1]) if placa[1] is not None else None,
                          "totalGB": gb(placa[2])} if placa else None,
                "ram": {"livreGB": gb(ram[0]), "totalGB": gb(ram[1])} if ram else None}

    def catalogo(self):
        placa = controle.memoria_da_placa()
        total = placa[2] if placa else None
        reco = controle.modelo_recomendado(total)
        lista = []
        for m in controle.MODELOS_PRONTOS:
            tipo, texto = controle.compatibilidade(m, total)
            baixado = controle.modelo_pronto_baixado(self._cfg, m)
            parte = controle.pasta_do_modelo_pronto(self._cfg, m) / (m["arquivo"] + ".part")
            try:
                parcial = parte.stat().st_size if parte.exists() else 0
            except OSError:
                parcial = 0
            lista.append({"id": m["arquivo"], "nome": m["nome"], "empresa": empresa(m["nome"]) or empresa(m["repo"]),
                          "texto": m["texto"], "gb": m["gb"], "placaGB": m["placa_gb"], "grupo": m["grupo"],
                          "tipo": tipo, "situacao": texto, "visao": bool(m.get("visao")),
                          "pensa": bool(m.get("pensa")), "recomendado": m is reco,
                          "baixado": bool(baixado), "arquivo": str(baixado) if baixado else None,
                          "parcialGB": gb(parcial) if parcial and not baixado else 0})
        return {"placaGB": gb(total) if total else None, "modelos": lista}

    def baixar_modelo(self, id_):
        modelo = next((m for m in controle.MODELOS_PRONTOS if m["arquivo"] == id_), None)
        if modelo is None:
            return {"erro": "Modelo desconhecido."}
        if self._parar_modelo is not None:
            return {"erro": "Já tem um modelo baixando. Espere terminar (ou pause ele)."}
        parar = self._parar_modelo = threading.Event()

        def progresso(feito, total, nome):
            self._evento("download-modelo", {"id": id_, "feito": feito, "total": total, "nome": nome},
                         intervalo=0.4)
        try:
            arq = controle.baixar_modelo(self._cfg, modelo, progresso, parar)
        except controle.DownloadCancelado:
            return {"pausado": True}
        except cortes.ErroAmigavel as e:
            return {"erro": formatar.texto_erro(e)}
        except Exception as e:
            self._registrar()
            return {"erro": f"Não consegui baixar: {e}"}
        finally:
            self._parar_modelo = None
        return {"ok": True, "arquivo": str(arq)}

    def pausar_download_modelo(self):
        if self._parar_modelo is not None:
            self._parar_modelo.set()
        return True

    def carregar_modelo(self, arquivo, trocar=False):
        def avisar(texto):
            self._evento("ia-aviso", texto)
        try:
            r = controle.carregar_modelo_local(self._cfg, Path(arquivo), True if trocar else None, avisar)
        except Exception as e:
            self._registrar()
            return {"ok": False, "texto": f"Não consegui carregar: {e}"}
        self._cfg = cortes.carregar_config()
        return {"ok": bool(r.get("ok")), "texto": r.get("texto") or "", "outros": r.get("outros") or []}

    def descarregar_modelo(self):
        try:
            ok, texto = controle.descarregar_modelos_locais(self._cfg)
        except Exception as e:
            self._registrar()
            return {"ok": False, "texto": f"Não consegui descarregar: {e}"}
        return {"ok": ok, "texto": texto}

    def testar_modelo(self):
        sit = controle.situacao_modelo_local(self._cfg)
        proprio, lms = sit["proprio"], sit["lmstudio"]
        chave = proprio.get("apelido") if proprio else (lms[0].get("identifier") if lms else None)
        if not chave:
            return {"erro": "Carregue um modelo primeiro."}
        try:
            segundos, texto = controle.testar_modelo(self._cfg, chave)
        except Exception as e:
            return {"erro": f"O modelo não respondeu: {e}"}
        return {"segundos": round(segundos, 1), "resposta": texto}

    def baixar_motor(self):
        try:
            ok, texto = controle.baixar_motor()
        except Exception as e:
            self._registrar()
            ok, texto = False, str(e)
        return {"ok": ok, "texto": texto, "versao": controle.versao_motor()}

    def versao_baixador(self):
        try:
            return controle.versao_ytdlp() or ""
        except Exception:
            return ""

    def atualizar_baixador(self):
        try:
            ok, detalhe = controle.atualizar_ytdlp()
        except Exception as e:
            ok, detalhe = False, str(e)
        return {"ok": ok, "versao": detalhe if ok else "", "texto": "" if ok else "Não consegui atualizar (sem internet?)"}

    def escolher_pasta_modelos(self):
        import webview
        inicio = self._pasta_modelos()
        r = self._janela.create_file_dialog(webview.FileDialog.FOLDER,
                                            directory=str(inicio if inicio.is_dir() else Path.home()))
        if not r:
            return None
        pasta = Path(r[0] if isinstance(r, (list, tuple)) else r)
        padrao = Path(os.path.expandvars(controle.PASTA_MODELOS_PADRAO))
        # vazio = a pasta modelos\ do programa (o .ini trata o % de %USERPROFILE% como formula)
        valor = "" if str(pasta).rstrip("\\/").lower() == str(padrao).lower() else str(pasta)
        cortes.salvar_opcao("ia", "pasta_modelos", valor)
        self._cfg = cortes.carregar_config()
        return str(pasta)

    def abrir_pasta_modelos(self):
        pasta = self._pasta_modelos()
        if not pasta.is_dir():
            return {"erro": "Essa pasta não existe."}
        return self.abrir(pasta)

    def abrir_leia_me(self):
        return self.abrir(cortes.BASE / "LEIA-ME.txt")

    # --- atualizacao do app --------------------------------------------------------
    def procurar_atualizacao(self):
        try:
            info = controle.verificar_atualizacao()
        except Exception:
            info = None
        self._atualizacao = info
        if not info:
            return None
        return {"versao": info["versao"], "jeito": info["jeito"], "novidades": info.get("novidades") or []}

    def atualizar_agora(self):
        info = self._atualizacao
        if not info:
            return {"erro": "Nenhuma atualização encontrada."}
        if controle.rodando_agora() or (self._proc is not None and self._proc.poll() is None):
            return {"erro": "Espere os cortes terminarem para atualizar."}
        if info["jeito"] == "git":
            controle.abrir_atualizador(info)
            self._fechar_ja()
            return {"ok": True}

        def progresso(feito, total):
            self._evento("atualizacao", {"pct": round(100 * feito / total) if total else None}, intervalo=0.3)
        try:
            setup = controle.baixar_setup_novo(info, progresso)
        except Exception as e:
            return {"erro": str(e)}
        try:
            controle.abrir_atualizador(info, setup)
        except OSError as e:
            return {"erro": f"Não consegui abrir o instalador ({e})."}
        self._fechar_ja()
        return {"ok": True}

    # --- fechar ------------------------------------------------------------------
    def _fechar_ja(self):
        self._pode_fechar = True
        threading.Timer(0.3, lambda: self._janela.destroy()).start()

    def fechar_mesmo(self):
        """A pessoa confirmou na tela: fecha (e cancela o download, se tiver)."""
        self._pode_fechar = True
        if self._parar_download is not None:
            self._parar_download.set()
            threading.Timer(1.6, lambda: self._janela.destroy()).start()  # tempo de parar o yt-dlp
        else:
            threading.Timer(0.05, lambda: self._janela.destroy()).start()
        return True

    def _ao_fechar(self):
        """Evento "fechando" da janela. Devolve False para nao fechar e pergunta na tela."""
        if self._pode_fechar:
            return True
        motivo = None
        if self._parar_download is not None:
            motivo = "download"
        elif self._parar_modelo is not None:
            motivo = "modelo"
        elif self._preparando or (self._proc is not None and self._proc.poll() is None) or controle.rodando_agora():
            motivo = "cortes"
        if not motivo:
            return True
        threading.Thread(target=lambda: self._evento("pedir-fechar", motivo), daemon=True).start()
        return False

    def _solto(self, e):
        """Video arrastado para dentro da janela (o pywebview entrega o caminho completo)."""
        try:
            arquivos = (e.get("dataTransfer") or {}).get("files") or []
            caminhos = [f.get("pywebviewFullPath") for f in arquivos if f.get("pywebviewFullPath")]
            if caminhos:
                self._evento("video-solto", caminhos[0])
        except Exception:
            self._registrar()


def rodar(ac, video=None):
    """Abre a janela nova. Levanta excecao se o pywebview ou o WebView2 faltarem
    (o app_cortes.pyw entao abre a janela classica)."""
    import webview
    from webview.dom import DOMEventHandler

    ac.identidade_windows()
    api = Api(ac, video)
    janela = webview.create_window(
        ac.NOME, url=str(PASTA_TELA / "inicio.html"), js_api=api,
        width=980, height=760, min_size=(880, 680), background_color="#F5F8FD")
    api._janela = janela
    janela.events.closing += api._ao_fechar

    def ao_carregar():
        try:
            janela.dom.document.on("drop", DOMEventHandler(api._solto, True, True))
        except Exception:
            api._registrar()
        try:
            hwnd = janela.native.Handle.ToInt64()
            ac.fixar_na_barra(hwnd)
        except Exception:
            pass
    janela.events.loaded += ao_carregar

    if ac.zap and ac.zap.senha(api._cfg):
        # o vigia do WhatsApp liga junto com o app (se ja estiver ligado, nada muda)
        threading.Thread(target=controle.ligar_vigia, daemon=True).start()
    if ac.SITE:
        threading.Thread(target=api.vigiar_postagens, daemon=True).start()

    icone = ac.ICONE_ICO if ac.ICONE_ICO.exists() else None
    webview.start(gui="edgechromium", http_server=True, private_mode=True, icon=str(icone) if icone else None,
                  storage_path=str(cortes.DADOS / "logs" / "webview"))
