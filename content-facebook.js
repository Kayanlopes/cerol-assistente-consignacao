// Suporte assistido a anúncios individuais do Facebook Marketplace.
// Lê somente dados visíveis, salva localmente e prepara a mensagem sem enviá-la.

(function () {
  const PAINEL_ID = 'cerol-consignacao-painel';
  const TEMPLATE_PADRAO =
    'Olá! Tudo bem? Vi seu {{marca}} {{modelo}} {{ano}} anunciado no Facebook Marketplace. Ele ainda está disponível?';

  function normalizar(texto) {
    return (texto || '').replace(/\s+/g, ' ').trim();
  }

  function ehAnuncio() {
    return /\/marketplace\/item\/\d+/i.test(location.pathname);
  }

  function raizDoAnuncio() {
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
    return dialogs.find((dialog) =>
      /marketplace|classificado/i.test(normalizar(dialog.getAttribute('aria-label')))
    ) || dialogs.find((dialog) => dialog.querySelector('h1')) || document.body;
  }

  function lerLinhas(raiz) {
    const linhas = [];
    const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.parentElement?.closest(`#${PAINEL_ID}`)) return NodeFilter.FILTER_REJECT;
        const tag = node.parentElement?.tagName || '';
        if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(tag)) return NodeFilter.FILTER_REJECT;
        return normalizar(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });
    let node;
    while ((node = walker.nextNode())) linhas.push(normalizar(node.nodeValue));
    return linhas;
  }

  function separarMarcaModelo(titulo) {
    const semAno = normalizar(titulo).replace(/^\s*(?:19|20)\d{2}\s+/, '');
    const marcasCompostas = [
      'Alfa Romeo', 'Aston Martin', 'Caoa Chery', 'Great Wall', 'Land Rover',
      'Mercedes-Benz', 'Mercedes Benz', 'Mini Cooper', 'Rolls-Royce',
    ];
    const composta = marcasCompostas.find((marca) =>
      semAno.toLowerCase().startsWith(marca.toLowerCase() + ' ')
    );
    if (composta) {
      return { marca: composta, modelo: normalizar(semAno.slice(composta.length)) };
    }
    const partes = semAno.split(/\s+/);
    return { marca: partes.shift() || '', modelo: partes.join(' ') };
  }

  function extrairDados() {
    const raiz = raizDoAnuncio();
    const linhas = lerLinhas(raiz);
    const titulo = normalizar(raiz.querySelector('h1')?.textContent || document.title.split('|')[0]);
    const { marca, modelo } = separarMarcaModelo(titulo);
    const ano = (titulo.match(/\b(?:19|20)\d{2}\b/) || [])[0] || null;
    const precoTexto = linhas.find((linha) => /^R\$\s*[\d.]+(?:,\d{2})?$/.test(linha));
    const kmTexto = linhas.find((linha) => /\b[\d.]+\s*km(?:\s+rodados)?\b/i.test(linha));
    const localTexto = linhas.find((linha) => /^[^·]{2,},\s*[A-Z]{2}(?:\s*·.*)?$/.test(linha));
    const localLimpo = normalizar((localTexto || '').split('·')[0]);
    const localPartes = localLimpo.match(/^(.+),\s*([A-Z]{2})$/);
    const linksVendedor = Array.from(raiz.querySelectorAll('a[href*="/marketplace/profile/"]'));
    const vendedorNome = linksVendedor
      .map((link) => normalizar(link.textContent))
      .find((texto) => texto && !/detalhes do vendedor/i.test(texto)) || null;
    const descricaoTitulo = linhas.findIndex((linha) => /descrição do vendedor/i.test(linha));
    const descricao = descricaoTitulo >= 0 ? linhas[descricaoTitulo + 1] || null : null;
    const id = (location.pathname.match(/\/marketplace\/item\/(\d+)/i) || [])[1] || location.href;

    return {
      plataforma: 'Facebook Marketplace',
      id,
      url: location.href,
      titulo,
      marca,
      modelo,
      anoFabricacao: ano,
      anoModelo: ano,
      km: CerolConsignacao.parseKm(kmTexto),
      preco: CerolConsignacao.parsePreco(precoTexto),
      cidade: localPartes ? localPartes[1] : null,
      estado: localPartes ? localPartes[2] : null,
      vendedorNome,
      vendedorTipo: null,
      telefone: null,
      descricao,
    };
  }

  function mensagemPara(dados, config) {
    return CerolConsignacao.preencherTemplate(
      config?.mensagemMarketplace || TEMPLATE_PADRAO,
      {
        remetente: config?.nomeUsuario || '',
        marca: dados.marca,
        modelo: dados.modelo,
        ano: dados.anoModelo || dados.anoFabricacao || '',
      }
    );
  }

  function campoDeMensagem() {
    const seletores = [
      '[role="textbox"][aria-label*="mensagem ao vendedor" i]',
      'textarea[aria-label*="mensagem ao vendedor" i]',
      'input[aria-label*="mensagem ao vendedor" i]',
    ];
    return document.querySelector(seletores.join(','));
  }

  function definirValor(campo, valor) {
    if (campo.isContentEditable) {
      campo.focus();
      campo.textContent = valor;
      campo.dispatchEvent(new InputEvent('input', {
        bubbles: true,
        inputType: 'insertText',
        data: valor,
      }));
      return;
    }
    const proto = campo.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(campo, valor);
    else campo.value = valor;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    campo.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function configurarMover(painel, mover, fixar) {
    let fixado = false;
    chrome.storage.local.get(['painelPos'], ({ painelPos }) => {
      if (!painelPos?.fixado) return;
      painel.style.left = `${painelPos.left}px`;
      painel.style.top = `${painelPos.top}px`;
      painel.style.right = 'auto';
      fixado = true;
      fixar.classList.add('ativo');
    });
    const salvarPosicao = () => {
      const rect = painel.getBoundingClientRect();
      chrome.storage.local.set({ painelPos: { left: rect.left, top: rect.top, fixado } });
    };
    mover.addEventListener('pointerdown', (evento) => {
      evento.preventDefault();
      const rect = painel.getBoundingClientRect();
      const dx = evento.clientX - rect.left;
      const dy = evento.clientY - rect.top;
      const aoMover = (e) => {
        painel.style.left = `${Math.max(0, Math.min(innerWidth - rect.width, e.clientX - dx))}px`;
        painel.style.top = `${Math.max(0, Math.min(innerHeight - 40, e.clientY - dy))}px`;
        painel.style.right = 'auto';
      };
      const aoSoltar = () => {
        document.removeEventListener('pointermove', aoMover);
        document.removeEventListener('pointerup', aoSoltar);
        if (fixado) salvarPosicao();
      };
      document.addEventListener('pointermove', aoMover);
      document.addEventListener('pointerup', aoSoltar);
    });
    fixar.addEventListener('click', () => {
      fixado = !fixado;
      fixar.classList.toggle('ativo', fixado);
      salvarPosicao();
    });
  }

  function montarPainel() {
    if (!ehAnuncio()) {
      document.querySelector(`#${PAINEL_ID}[data-cerol-origem="marketplace-anuncio"]`)?.remove();
      return;
    }
    if (document.getElementById(PAINEL_ID) || !document.querySelector('h1')) return;

    const painel = document.createElement('div');
    painel.id = PAINEL_ID;
    painel.dataset.cerolOrigem = 'marketplace-anuncio';
    painel.innerHTML = `
      <div class="cerol-header">
        <h3>Cerol Car · Consignação · Marketplace</h3>
        <div class="cerol-tools">
          <button class="cerol-btn-mover" type="button" title="Arraste para mover">${CEROL_ICONS.move}</button>
          <button class="cerol-btn-fixar" type="button" title="Fixar posição">${CEROL_ICONS.pin}</button>
        </div>
      </div>
      <div class="cerol-resumo">Lendo os dados do anúncio…</div>
      <button class="cerol-btn-salvar" type="button">${CEROL_ICONS.bookmark}<span>Salvar para consignação</span></button>
      <button class="cerol-btn-formulario" type="button">${CEROL_ICONS.userPen}<span>Preparar mensagem no chat</span></button>
      <div class="cerol-aviso">A extensão apenas preenche; confira e envie manualmente.</div>`;
    document.body.appendChild(painel);

    const resumo = painel.querySelector('.cerol-resumo');
    const atualizar = () => {
      const dados = extrairDados();
      resumo.textContent = `${dados.marca} ${dados.modelo} · ${dados.anoModelo || '?'} · ${dados.km !== null ? dados.km.toLocaleString('pt-BR') + ' km' : 'KM não informado'}`;
      return dados;
    };
    let dadosAtuais = atualizar();
    configurarMover(painel, painel.querySelector('.cerol-btn-mover'), painel.querySelector('.cerol-btn-fixar'));

    painel.querySelector('.cerol-btn-salvar').addEventListener('click', () => {
      dadosAtuais = atualizar();
      chrome.storage.local.get(['config'], ({ config }) => {
        chrome.runtime.sendMessage({
          tipo: 'SALVAR_ANUNCIO',
          payload: {
            ...dadosAtuais,
            capturadoPor: config?.nomeUsuario || '',
            capturadoEm: new Date().toISOString(),
          },
        }, (resposta) => {
          CerolConsignacao.mostrarToast(
            resposta?.status === 'salvo' ? 'Salvo! ✓'
              : resposta?.status === 'salvo_local' ? 'Salvo localmente; sincronização pendente.'
              : resposta?.status === 'duplicado_equipe' ? 'Este anúncio já é acompanhado pela equipe.'
              : resposta?.status === 'duplicado' ? 'Esse anúncio já estava salvo.'
              : resposta?.message || 'Não foi possível salvar. Verifique o armazenamento.',
            ['salvo','salvo_local'].includes(resposta?.status) ? 'novo' : 'duplicado'
          );
        });
      });
    });

    painel.querySelector('.cerol-btn-formulario').addEventListener('click', () => {
      dadosAtuais = atualizar();
      const campo = campoDeMensagem();
      if (!campo) {
        CerolConsignacao.mostrarToast('Abra a área de mensagem do anúncio e tente novamente.', 'duplicado');
        return;
      }
      chrome.storage.local.get(['config'], ({ config }) => {
        definirValor(campo, mensagemPara(dadosAtuais, config));
        campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
        CerolConsignacao.mostrarToast('Mensagem preenchida — confira antes de enviar.', 'novo');
      });
    });
  }

  let ultimaUrl = location.href;
  const observar = new MutationObserver(() => {
    if (location.href !== ultimaUrl) {
      ultimaUrl = location.href;
      document.getElementById(PAINEL_ID)?.remove();
    }
    montarPainel();
  });
  observar.observe(document.documentElement, { childList: true, subtree: true });
  montarPainel();
})();
