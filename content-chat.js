// Painel de consignação nos chats. Lê somente o que já é visível.
(function () {
  const CHAVE_INDICADORES_FACEBOOK = 'indicadoresChatsFacebook';
  const MAX_INDICADORES_FINALIZADOS = 500;
  const UM_DIA_MS = 24 * 60 * 60 * 1000;
  // Pendencias de reativacao nunca sao descartadas silenciosamente.
  function compactarIndicadoresFacebook(mapa) {
    const entradas = Object.entries(mapa || {});
    const pendentes = entradas.filter(([, estado]) => Boolean(estado?.reativacaoPreparadaEm));
    const finalizadas = entradas
      .filter(([, estado]) => !estado?.reativacaoPreparadaEm)
      .sort(([, a], [, b]) => String(b?.ultimaMensagemEnviadaEm || b?.reativadoEm || '')
        .localeCompare(String(a?.ultimaMensagemEnviadaEm || a?.reativadoEm || '')))
      .slice(0, MAX_INDICADORES_FINALIZADOS);
    return Object.fromEntries([...finalizadas, ...pendentes]);
  }
  const MENSAGEM_REATIVACAO_FACEBOOK_PADRAO = 'Olá! Tudo bem? Ainda tem interesse em conversar sobre o {{veiculo}}? Se quiser, posso te explicar como funciona a consignação na Cerol Car.';
  let estadosFacebook = {};
  let intervaloIndicadoresFacebook = null;
  let quadroAtualizacaoIndicadoresFacebook = null;
  function viva() { try { return !!chrome.runtime?.id; } catch (_) { return false; } }
  function texto(valor) { return (valor || '').replace(/\s+/g, ' ').trim(); }
  function ehChat() {
    if (location.hostname.endsWith('webmotors.com.br')) return /\/minha-conta\/chat/i.test(location.pathname);
    if (location.hostname.endsWith('olx.com.br')) return /\/chat(?:\/|$)/i.test(location.pathname) || location.hostname.startsWith('chat.');
    const ehFacebook = location.hostname.endsWith('facebook.com');
    const ehMessenger = location.hostname.endsWith('messenger.com');
    return (ehFacebook && (/\/messages(?:\/|$)/i.test(location.pathname) || /\/marketplace\/(?:inbox|you\/inbox)(?:\/|$)/i.test(location.pathname))) || ehMessenger;
  }
  function plataforma() {
    if (location.hostname.endsWith('olx.com.br')) return 'OLX';
    if (location.hostname.endsWith('facebook.com') || location.hostname.endsWith('messenger.com')) return 'Facebook Marketplace';
    return 'Webmotors';
  }
  function ehFacebook() { return plataforma() === 'Facebook Marketplace'; }
  function threadFacebook(url = location.href) {
    try {
      const caminho = new URL(url, location.origin).pathname;
      return caminho.match(/\/messages\/t\/([^/?#]+)/i)?.[1] || '';
    } catch (_) { return ''; }
  }
  function visivel(elemento) {
    if (!(elemento instanceof Element)) return false;
    const caixa = elemento.getBoundingClientRect(); const estilo = getComputedStyle(elemento);
    return caixa.width > 1 && caixa.height > 1 && estilo.display !== 'none' && estilo.visibility !== 'hidden';
  }
  function visivelDentroDaLista(elemento) {
    if (!visivel(elemento)) return false;
    const caixa = elemento.getBoundingClientRect();
    let topo = 0; let baixo = window.innerHeight; let esquerda = 0; let direita = window.innerWidth;
    // A lista do Messenger é recortada por contêineres internos. Um item que
    // ficou acima desse recorte não pode ganhar marcador no cabeçalho da tela.
    for (let pai = elemento.parentElement; pai && pai !== document.body; pai = pai.parentElement) {
      const estilo = getComputedStyle(pai); const recorta = /(?:auto|scroll|hidden|clip)/.test(`${estilo.overflow} ${estilo.overflowY}`);
      if (!recorta) continue;
      const limite = pai.getBoundingClientRect();
      topo = Math.max(topo, limite.top); baixo = Math.min(baixo, limite.bottom);
      esquerda = Math.max(esquerda, limite.left); direita = Math.min(direita, limite.right);
    }
    return caixa.bottom > topo + 1 && caixa.top < baixo - 1 && caixa.right > esquerda + 1 && caixa.left < direita - 1;
  }
  function linhaConversa(link) {
    return link.closest('[role="row"]') || link.closest('[role="gridcell"]') || link.parentElement?.parentElement?.parentElement || null;
  }
  function diasParadaNaLinha(linha) {
    const detalhes = [linha?.innerText, ...Array.from(linha?.querySelectorAll?.('[aria-label], [title]') || []).flatMap((elemento) => [elemento.getAttribute('aria-label'), elemento.getAttribute('title')])]
      .map(texto).filter(Boolean).join(' · ');
    const achadoDias = detalhes.match(/(?:^|\s)(\d+)\s*(?:d\b|dia(?:s)?\b)/i);
    if (achadoDias) return Number(achadoDias[1]);
    // O Messenger abrevia semanas como “1 sem”. Sem esta conversão, uma
    // conversa de uma semana era tratada como recente e recebia bolinha verde.
    const achadoSemanas = detalhes.match(/(?:^|\s)(\d+)\s*(?:sem\.?\b|semana(?:s)?\b)/i);
    return achadoSemanas ? Number(achadoSemanas[1]) * 7 : 0;
  }
  function mensagemDoTimeNaLinha(linha) {
    // O preview do Messenger usa “Você:” para mensagens enviadas pela conta.
    // Isso permite mostrar verde também para conversas já enviadas antes da
    // instalação, sem criar ou salvar um lead no banco.
    return /(?:^|\n|\s)(?:voc[eê]|you)\s*:/i.test(String(linha?.innerText || ''));
  }
  function formatarQuando(iso) {
    const data = new Date(iso || 0);
    return Number.isNaN(data.getTime()) ? '' : data.toLocaleDateString('pt-BR');
  }
  function limparIndicadoresFacebook() {
    document.querySelectorAll('.cerol-consignacao-indicador-chat').forEach((elemento) => elemento.remove());
  }
  function atualizarIndicadoresNoMovimento() {
    // Esperamos a lista terminar de aplicar o scroll antes de medir os avatares.
    // Isso evita aproveitar coordenadas do quadro anterior durante a animação.
    if (quadroAtualizacaoIndicadoresFacebook) return;
    quadroAtualizacaoIndicadoresFacebook = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        quadroAtualizacaoIndicadoresFacebook = null;
        desenharIndicadoresFacebook();
      });
    });
  }
  function desenharIndicadoresFacebook() {
    if (!ehFacebook()) return;
    limparIndicadoresFacebook();
    const agora = Date.now(); const vistos = new Set();
    document.querySelectorAll('a[href*="/messages/t/"]').forEach((link) => {
      const threadId = threadFacebook(link.href);
      if (!threadId || vistos.has(threadId) || !visivel(link)) return;
      vistos.add(threadId);
      const linha = linhaConversa(link); if (!linha || !visivelDentroDaLista(linha)) return;
      const estado = estadosFacebook[threadId] || {};
      const diasDaLista = diasParadaNaLinha(linha);
      const diasDesdeEnvio = estado.ultimaMensagemEnviadaEm ? Math.floor((agora - new Date(estado.ultimaMensagemEnviadaEm).getTime()) / UM_DIA_MS) : 0;
      const diasSemMensagem = Math.max(diasDaLista, Number.isFinite(diasDesdeEnvio) ? diasDesdeEnvio : 0);
      const jaEnviado = Boolean(estado.ultimaMensagemEnviadaEm || estado.reativadoEm || mensagemDoTimeNaLinha(linha));
      const reativado = Boolean(estado.reativadoEm);
      // A lista não informa com segurança se a mensagem antiga foi enviada
      // por nós ou pelo interessado. Para não esconder uma conversa parada,
      // toda conversa com 1+ dia recebe o vermelho com os dias visíveis.
      const precisaReativar = !reativado && diasSemMensagem >= 1;
      if (!jaEnviado && !precisaReativar) return;
      const avatar = Array.from(linha.querySelectorAll('img')).find((imagem) => visivelDentroDaLista(imagem) && imagem.getBoundingClientRect().width >= 20);
      if (!avatar) return;
      const caixa = avatar.getBoundingClientRect();
      const indicador = document.createElement('i'); indicador.className = 'cerol-consignacao-indicador-chat';
      indicador.style.left = `${Math.round(caixa.right - 12)}px`; indicador.style.top = `${Math.round(caixa.bottom - 12)}px`;
      if (reativado) {
        indicador.classList.add('cerol-consignacao-indicador-reativado');
        indicador.title = `Reativado em ${formatarQuando(estado.reativadoEm)}`;
      } else if (precisaReativar) {
        indicador.classList.add('cerol-consignacao-indicador-pendente'); indicador.textContent = `${diasSemMensagem}d`;
        indicador.title = `Reativação pendente: ${diasSemMensagem} dia(s) sem mensagem do time`;
      } else {
        indicador.classList.add('cerol-consignacao-indicador-enviado');
        indicador.title = estado.ultimaMensagemEnviadaEm ? `Mensagem enviada em ${formatarQuando(estado.ultimaMensagemEnviadaEm)}` : 'Mensagem do time identificada no Messenger';
      }
      indicador.setAttribute('aria-label', indicador.title); document.body.appendChild(indicador);
    });
  }
  async function carregarIndicadoresFacebook() {
    if (!ehFacebook()) return;
    const dados = await chrome.storage.local.get([CHAVE_INDICADORES_FACEBOOK]);
    estadosFacebook = compactarIndicadoresFacebook(dados[CHAVE_INDICADORES_FACEBOOK]);
    desenharIndicadoresFacebook();
    if (!intervaloIndicadoresFacebook) {
      // Atualiza somente os itens visíveis da lista. Não observamos toda a
      // árvore React, pois isso já causou lentidão no Messenger.
      intervaloIndicadoresFacebook = window.setInterval(() => {
        confirmarReativacaoPreparadaNoDom();
        desenharIndicadoresFacebook();
      }, 3000);
      // O evento em captura recebe também o scroll do painel interno da lista,
      // não apenas o scroll da página inteira.
      document.addEventListener('scroll', atualizarIndicadoresNoMovimento, { capture: true, passive: true });
      window.addEventListener('resize', atualizarIndicadoresNoMovimento, { passive: true });
    }
  }
  async function registrarMensagemFacebook() {
    const threadId = threadFacebook(); if (!threadId) return;
    const dados = await chrome.storage.local.get([CHAVE_INDICADORES_FACEBOOK]);
    const mapa = dados[CHAVE_INDICADORES_FACEBOOK] && typeof dados[CHAVE_INDICADORES_FACEBOOK] === 'object' ? dados[CHAVE_INDICADORES_FACEBOOK] : {};
    const anterior = mapa[threadId] || {}; const linhaAtual = Array.from(document.querySelectorAll('a[href*="/messages/t/"]')).find((link) => threadFacebook(link.href) === threadId);
    // O Messenger atualiza a prévia da conversa para "1 min" antes de limpar o
    // compositor. Preservamos, portanto, o estado anterior à reativação.
    const estavaParado = anterior.reativacaoEstavaPendente === true || diasParadaNaLinha(linhaConversa(linhaAtual)) >= 1 || (anterior.ultimaMensagemEnviadaEm && Date.now() - new Date(anterior.ultimaMensagemEnviadaEm).getTime() >= UM_DIA_MS);
    const agora = new Date().toISOString();
    mapa[threadId] = {
      ...anterior,
      ultimaMensagemEnviadaEm: agora,
      ...(estavaParado && !anterior.reativadoEm ? { reativadoEm: agora } : {}),
      reativacaoPreparadaEm: null,
      reativacaoMensagem: null,
      reativacaoEstavaPendente: false,
    };
    // Conservar pendencias de reativacao e limitar apenas historico finalizado.
    estadosFacebook = compactarIndicadoresFacebook(mapa);
    await chrome.storage.local.set({ [CHAVE_INDICADORES_FACEBOOK]: estadosFacebook });
    desenharIndicadoresFacebook();
  }
  async function marcarReativacaoPreparadaFacebook(mensagem) {
    const threadId = threadFacebook(); if (!threadId) return;
    const dados = await chrome.storage.local.get([CHAVE_INDICADORES_FACEBOOK]);
    const mapa = dados[CHAVE_INDICADORES_FACEBOOK] && typeof dados[CHAVE_INDICADORES_FACEBOOK] === 'object' ? dados[CHAVE_INDICADORES_FACEBOOK] : {};
    const anterior = mapa[threadId] || {};
    const linkAtual = Array.from(document.querySelectorAll('a[href*="/messages/t/"]')).find((link) => threadFacebook(link.href) === threadId);
    mapa[threadId] = {
      ...anterior,
      reativacaoPreparadaEm: new Date().toISOString(),
      reativacaoMensagem: texto(mensagem),
      reativacaoEstavaPendente: diasParadaNaLinha(linhaConversa(linkAtual)) >= 1 || anterior.reativacaoEstavaPendente === true,
    };
    estadosFacebook = compactarIndicadoresFacebook(mapa);
    await chrome.storage.local.set({ [CHAVE_INDICADORES_FACEBOOK]: estadosFacebook });
  }
  async function confirmarReativacaoEnviadaFacebook() {
    const threadId = threadFacebook(); if (!threadId) return;
    const dados = await chrome.storage.local.get([CHAVE_INDICADORES_FACEBOOK]);
    const mapa = dados[CHAVE_INDICADORES_FACEBOOK] && typeof dados[CHAVE_INDICADORES_FACEBOOK] === 'object' ? dados[CHAVE_INDICADORES_FACEBOOK] : {};
    const agora = new Date().toISOString();
    mapa[threadId] = {
      ...(mapa[threadId] || {}),
      ultimaMensagemEnviadaEm: agora,
      reativadoEm: agora,
      reativacaoPreparadaEm: null,
      reativacaoMensagem: null,
      reativacaoEstavaPendente: false,
    };
    estadosFacebook = compactarIndicadoresFacebook(mapa);
    await chrome.storage.local.set({ [CHAVE_INDICADORES_FACEBOOK]: estadosFacebook });
    desenharIndicadoresFacebook();
  }
  function confirmarReativacaoPreparadaNoDom() {
    if (!ehFacebook()) return;
    const threadId = threadFacebook(); const estado = estadosFacebook[threadId];
    if (!threadId || !estado?.reativacaoPreparadaEm || !estado?.reativacaoEstavaPendente) return;
    const mensagem = texto(estado.reativacaoMensagem || '');
    const compositorVazio = !textoCompositor(campoMensagemFacebook());
    // Preparar não é contado como envio: o texto precisa sumir do compositor e
    // aparecer no histórico da conversa.
    const apareceuNoHistorico = mensagem.length >= 12 && texto(document.body?.innerText || '').includes(mensagem.slice(0, 32));
    if (compositorVazio && apareceuNoHistorico) registrarMensagemFacebook();
  }
  function textoCompositor(elemento) { return texto(elemento?.innerText || elemento?.value || elemento?.textContent || ''); }
  function campoMensagemFacebook() {
    return Array.from(document.querySelectorAll('[contenteditable="true"][role="textbox"], [contenteditable="true"], textarea[aria-label*="mensagem" i], input[aria-label*="mensagem" i]'))
      .filter(visivel)
      .sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0] || null;
  }
  function definirMensagemFacebook(campo, valor) {
    campo.focus();
    if (campo.isContentEditable) {
      campo.textContent = valor;
      campo.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: valor }));
      return;
    }
    const proto = campo.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(campo, valor); else campo.value = valor;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function compositorDoEvento(evento) {
    return event.composedPath().find((elemento) => elemento instanceof Element && (elemento.matches?.('[contenteditable="true"], textarea, input') || elemento.closest?.('[contenteditable="true"], textarea, input')))?.closest?.('[contenteditable="true"], textarea, input') || null;
  }
  function agendarConfirmacaoEnvio(compositor, antes) {
    if (!compositor || !antes || !ehFacebook()) return;
    let tentativas = 0; const confirmar = () => {
      tentativas += 1;
      // Só registramos se o Messenger limpou o compositor depois da ação. Isso
      // evita contar clique em “Enviar” que falhou ou foi cancelado.
      if (!textoCompositor(compositor)) { registrarMensagemFacebook(); return; }
      if (tentativas < 6) window.setTimeout(confirmar, 250);
    };
    window.setTimeout(confirmar, 250);
  }
  function observarEnvioManualFacebook() {
    if (!ehFacebook()) return;
    document.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Enter' || evento.shiftKey || evento.ctrlKey || evento.altKey || evento.metaKey) return;
      const compositor = compositorDoEvento(evento); agendarConfirmacaoEnvio(compositor, textoCompositor(compositor));
    }, true);
    document.addEventListener('click', (evento) => {
      const caminho = evento.composedPath(); const botao = caminho.find((elemento) => elemento instanceof Element && elemento.closest?.('button'))?.closest?.('button');
      const rotulo = texto(botao?.getAttribute('aria-label') || botao?.getAttribute('title') || botao?.innerText || '');
      if (!botao || !/^(?:enviar|send)(?:\s+mensagem)?$/i.test(rotulo)) return;
      const compositor = Array.from(document.querySelectorAll('[contenteditable="true"], textarea, input')).filter(visivel).sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
      agendarConfirmacaoEnvio(compositor, textoCompositor(compositor));
    }, true);
    chrome.storage.onChanged.addListener((mudancas, area) => {
      if (area !== 'local' || !mudancas[CHAVE_INDICADORES_FACEBOOK]) return;
      estadosFacebook = compactarIndicadoresFacebook(mudancas[CHAVE_INDICADORES_FACEBOOK].newValue); desenharIndicadoresFacebook();
    });
  }
  function telefone() {
    const regex = /\(?\d{2}\)?[\s.-]?9?\d{4,5}[\s.-]?\d{4}/g;
    const candidatos = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let no; let indice = 0;
    while ((no = walker.nextNode())) {
      const pai = no.parentElement;
      if (!pai || pai.closest('#cerol-consignacao-painel')) continue;
      const estilo = getComputedStyle(pai); const caixa = pai.getBoundingClientRect();
      if (estilo.display === 'none' || estilo.visibility === 'hidden' || caixa.width < 1 || caixa.height < 1) continue;
      const valor = texto(no.nodeValue); let encontrado;
      while ((encontrado = regex.exec(valor))) {
        const numero = encontrado[0].replace(/\s+/g, ' ').trim();
        if (numero.replace(/\D/g, '').length < 10 || CerolConsignacao.telefoneEhDaEquipe(numero)) continue;
        const contexto = texto(pai.parentElement?.textContent || pai.textContent).slice(0, 500);
        // Não use telefone que a própria consignadora enviou na conversa, como
        // "meu número é...". O objetivo é somente o contato recebido do cliente.
        if (/\bmeu\s+(?:n[uú]mero|telefone)|\bme\s+chame\s+(?:no|nesse)\b/i.test(contexto)) continue;
        let prioridade = /pode falar|contato|telefone|celular|whats\s*app|whatsapp|zap/i.test(contexto) ? 10 : 0;
        // Conversas abertas e o painel de dados do lead ficam fora da lista à
        // esquerda; isso evita reutilizar telefone de outro card da lista.
        if (caixa.left > innerWidth * 0.20 && caixa.left < innerWidth * 0.68) prioridade += 4;
        if (caixa.left > innerWidth * 0.68) prioridade += 2;
        candidatos.push({ numero, prioridade, indice: indice += 1 });
      }
    }
    candidatos.sort((a, b) => b.prioridade - a.prioridade || b.indice - a.indice);
    return candidatos[0]?.numero || null;
  }
  function tituloDoChatFacebook() {
    const ignorar = /^(?:notifica[cç][oõ]es|notifications|marketplace|mark as pending|more options|cerol car.*)$/i;
    // O painel é injetado antes da primeira leitura, mas seus títulos não têm
    // ano e são excluídos do fallback abaixo. Mantemos innerText do Messenger,
    // pois é ele que preserva uma linha por item da conversa.
    const linhas = String(document.body?.innerText || '').split(/\r?\n/).map(texto).filter(Boolean);
    // O cabeçalho da conversa traz nome e veículo, normalmente com ano. Ele é
    // mais confiável que o primeiro h1 da página, que no Facebook pode ser
    // “Notificações”. Excluímos preços, datas e controles da interface.
    const linhaVeiculo = linhas.find((linha) =>
      /\b(?:19|20)\d{2}\b/.test(linha)
      && linha.length >= 12 && linha.length <= 220
      && !/^r\$\s*/i.test(linha)
      && !/^(?:\d{1,2}\s+de\s+\w+|\d{1,2}:\d{2})/i.test(linha)
      && !/^(?:mark as pending|more options|avaliar\s+)/i.test(linha)
    );
    // “Junior · 2022 Jeep Compass” vira somente “2022 Jeep Compass”.
    const veiculo = linhaVeiculo?.match(/\b((?:19|20)\d{2}\b.*)$/)?.[1];
    if (veiculo) return veiculo;
    const cabecalho = Array.from(document.querySelectorAll('h1, h2, h3'))
      .filter((elemento) => !elemento.closest('#cerol-consignacao-painel'))
      .map((elemento) => texto(elemento.textContent)).find((valor) => valor && !ignorar.test(valor));
    return cabecalho || 'Conversa do Facebook Marketplace';
  }
  function ler() {
    const parametros = new URLSearchParams(location.search);
    return {
      // A OLX usa chat-id (codificado na URL) em vez de list-id no chat atual.
      // Ele identifica a conversa e evita gravar um anuncio_id vazio no relatório.
      plataforma: plataforma(), id: parametros.get('id') || parametros.get('list-id') || parametros.get('chat-id') || `chat:${location.pathname}${location.search}`,
      url: location.href, titulo: ehFacebook() ? tituloDoChatFacebook() : texto(document.querySelector('h1, h2, h3')?.textContent || document.title), marca: '', modelo: '', telefone: telefone(),
    };
  }
  function configurarMover(painel, mover, fixar) {
    let fixado = false; let posicaoAlterada = false;
    chrome.storage.local.get(['painelPos'], ({ painelPos }) => {
      if (!painelPos?.fixado || posicaoAlterada) return;
      painel.style.left = `${painelPos.left}px`; painel.style.top = `${painelPos.top}px`; painel.style.right = 'auto';
      fixado = true; fixar.classList.add('ativo');
    });
    const salvar = () => { const caixa = painel.getBoundingClientRect(); chrome.storage.local.set({ painelPos: { left: caixa.left, top: caixa.top, fixado } }); };
    mover.addEventListener('pointerdown', (evento) => {
      evento.preventDefault(); evento.stopPropagation(); posicaoAlterada = true;
      const caixa = painel.getBoundingClientRect(); const dx = evento.clientX - caixa.left; const dy = evento.clientY - caixa.top;
      mover.setPointerCapture?.(evento.pointerId);
      const moverPainel = (e) => {
        if (e.pointerId !== evento.pointerId) return;
        painel.style.left = `${Math.max(0, Math.min(innerWidth - caixa.width, e.clientX - dx))}px`; painel.style.top = `${Math.max(0, Math.min(innerHeight - 40, e.clientY - dy))}px`; painel.style.right = 'auto';
      };
      const soltar = (e) => {
        if (e.pointerId !== evento.pointerId) return;
        mover.removeEventListener('pointermove', moverPainel); mover.removeEventListener('pointerup', soltar); mover.removeEventListener('pointercancel', soltar);
        if (mover.hasPointerCapture?.(evento.pointerId)) mover.releasePointerCapture(evento.pointerId); salvar();
      };
      mover.addEventListener('pointermove', moverPainel); mover.addEventListener('pointerup', soltar); mover.addEventListener('pointercancel', soltar);
    });
    fixar.addEventListener('click', (evento) => { evento.preventDefault(); evento.stopPropagation(); posicaoAlterada = true; fixado = !fixado; fixar.classList.toggle('ativo', fixado); salvar(); });
  }
  function montar() {
    if (!ehChat() || document.getElementById('cerol-consignacao-painel')) return false;
    const chatFacebook = ehFacebook();
    const acaoReativacao = chatFacebook ? '<button class="cerol-btn-reativar" type="button">Preparar reativação</button><button class="cerol-btn-confirmar-reativacao" type="button">Confirmar reativação enviada</button>' : '';
    const painel = document.createElement('div'); painel.id = 'cerol-consignacao-painel'; painel.dataset.cerolOrigem = 'chat';
    painel.innerHTML = `<div class="cerol-header"><h3>Cerol Car · Consignação · Chat ${plataforma()}</h3><div class="cerol-tools"><button class="cerol-btn-mover" type="button" title="Arraste para mover">${CEROL_ICONS.move}</button><button class="cerol-btn-fixar" type="button" title="Fixar posição">${CEROL_ICONS.pin}</button><button class="cerol-btn-recarregar" type="button" title="Reler mensagens e procurar telefone">↻</button></div></div><div class="cerol-resumo">Lendo mensagens do chat…</div>${acaoReativacao}<button class="cerol-btn-whatsapp" type="button" disabled>${CEROL_ICONS.whatsapp}<span>Abrir WhatsApp</span></button><div class="cerol-aviso"></div>`;
    // A OLX abre painéis laterais com uma camada que intercepta cliques no body.
    // Colocar o painel após o body na raiz do documento mantém os controles acima
    // dessa camada. Já o React do Facebook remove filhos extras do elemento <html>;
    // no Messenger o painel precisa ser irmão da raiz do aplicativo, dentro do body.
    const raizPainel = chatFacebook ? document.body : document.documentElement;
    raizPainel.appendChild(painel);
    painel.style.setProperty('z-index', '2147483647', 'important');
    painel.style.setProperty('pointer-events', 'auto', 'important');
    const resumo = painel.querySelector('.cerol-resumo'); const aviso = painel.querySelector('.cerol-aviso'); const whats = painel.querySelector('.cerol-btn-whatsapp'); let dados;
    configurarMover(painel, painel.querySelector('.cerol-btn-mover'), painel.querySelector('.cerol-btn-fixar'));
    const atualizar = (manual = false) => {
      dados = ler(); whats.disabled = !dados.telefone; resumo.textContent = dados.titulo || `Conversa ${dados.plataforma}`;
      aviso.textContent = dados.telefone ? `Telefone encontrado no chat: ${dados.telefone}` : 'Número não identificado. Quando a pessoa enviar, clique em ↻ para procurar novamente.';
      if (manual) CerolConsignacao.mostrarToast(dados.telefone ? 'Telefone atualizado.' : 'Nenhum telefone completo nesta conversa.', dados.telefone ? 'novo' : 'duplicado');
    };
    painel.querySelector('.cerol-btn-recarregar').addEventListener('click', () => atualizar(true));
    painel.querySelector('.cerol-btn-reativar')?.addEventListener('click', () => {
      const campo = campoMensagemFacebook();
      if (!campo) { CerolConsignacao.mostrarToast('Abra uma conversa antes de preparar a reativação.', 'duplicado'); return; }
      chrome.storage.local.get(['config'], ({ config }) => {
        const mensagem = CerolConsignacao.preencherTemplate(config?.mensagemReativacaoFacebook || MENSAGEM_REATIVACAO_FACEBOOK_PADRAO, {
          remetente: config?.nomeUsuario || '', veiculo: dados?.titulo || 'veículo',
        });
        definirMensagemFacebook(campo, mensagem);
        marcarReativacaoPreparadaFacebook(mensagem);
        CerolConsignacao.mostrarToast('Reativação preenchida — confira e envie manualmente.', 'novo');
      });
    });
    painel.querySelector('.cerol-btn-confirmar-reativacao')?.addEventListener('click', () => {
      confirmarReativacaoEnviadaFacebook();
      CerolConsignacao.mostrarToast('Reativação confirmada. A bolinha ficou roxa.', 'novo');
    });
    whats.addEventListener('click', () => { atualizar(); if (!dados.telefone) return; chrome.storage.local.get(['config'], ({ config }) => {
      CerolConsignacao.registrarAberturaWhatsApp(dados, config, 'telefone_no_chat');
      window.open(`https://wa.me/${CerolConsignacao.telefoneParaWhatsApp(dados.telefone)}?text=${encodeURIComponent('Olá! Tudo bem? Vi seu contato pelo chat. Podemos continuar por aqui?')}`, '_blank', 'noopener');
    }); });
    atualizar();
    // O próprio painel altera o DOM ao atualizar. Ignorar essas alterações evita
    // um ciclo contínuo de MutationObserver que pode deixar o chat lento.
    // O Messenger recebe muitas alterações internas mesmo sem nova mensagem.
    // No Facebook a leitura é manual (↻), para não voltar a travar a página. Só
    // observamos a raiz: se o Facebook recriar a tela e remover o painel, ele é
    // colocado de volta sem varrer nem observar as mensagens.
    if (chatFacebook) {
      new MutationObserver(() => {
        if (!painel.isConnected && document.body) document.body.appendChild(painel);
      }).observe(document.documentElement, { childList: true });
      return true;
    }
    let agendamento = null;
    new MutationObserver((mudancas) => {
      const mudouForaDoPainel = mudancas.some((mudanca) => {
        const alvo = mudanca.target instanceof Element ? mudanca.target : mudanca.target.parentElement;
        return !alvo?.closest('#cerol-consignacao-painel');
      });
      if (!mudouForaDoPainel || agendamento) return;
      agendamento = window.setTimeout(() => {
        agendamento = null;
        // Se a OLX acabou de abrir uma camada lateral, recoloca o painel como o
        // último elemento da raiz para preservar a prioridade de clique.
        if (painel.parentElement === document.documentElement) document.documentElement.appendChild(painel);
        atualizar();
      }, 300);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    return true;
  }
  if (ehFacebook()) { carregarIndicadoresFacebook(); observarEnvioManualFacebook(); }
  let tentativas = 0; const inicio = setInterval(() => { tentativas += 1; if (montar() || tentativas >= 40) clearInterval(inicio); }, 500);
})();
