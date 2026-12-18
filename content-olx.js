// Suporte a anúncios individuais da OLX. Lê apenas dados já presentes na página
// e nunca envia mensagens ou formulários automaticamente.

(function () {
  function extensaoViva() {
    try {
      return !!(chrome.runtime && chrome.runtime.id);
    } catch (_erro) {
      return false;
    }
  }

  function normalizar(texto) {
    return (texto || '').replace(/\s+/g, ' ').trim();
  }

  function jsonLdDoAnuncio() {
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (const script of scripts) {
      try {
        const raiz = JSON.parse(script.textContent);
        const itens = Array.isArray(raiz) ? raiz : raiz['@graph'] || [raiz];
        const produto = itens.find((item) =>
          item && ['Product', 'Vehicle', 'Car'].includes(item['@type'])
        );
        if (produto) return produto;
      } catch (_erro) {
        // Alguns scripts da página não são JSON-LD válido; seguimos para o próximo.
      }
    }
    return {};
  }

  function valorPorRotulo(linhas, rotulos) {
    const alvos = rotulos.map((r) => r.toLowerCase());
    for (let i = 0; i < linhas.length - 1; i++) {
      if (alvos.includes(linhas[i].toLowerCase())) return linhas[i + 1];
    }
    return null;
  }

  function separarMarcaModelo(titulo, marcaEstruturada) {
    const limpo = normalizar(titulo).replace(/\s*[-|]\s*OLX.*$/i, '');
    const marca = normalizar(
      typeof marcaEstruturada === 'object' ? marcaEstruturada.name : marcaEstruturada
    );
    if (marca && limpo.toLowerCase().startsWith(marca.toLowerCase())) {
      return { marca, modelo: normalizar(limpo.slice(marca.length)).split(/\s+/)[0] || '' };
    }
    const partes = limpo.split(/\s+/);
    return { marca: partes[0] || '', modelo: partes[1] || '' };
  }

  function idOlx(url) {
    const porCaminho = url.match(/(?:-id-|-)(\d{7,})(?:\?|$)/i);
    const porQuery = url.match(/[?&](?:id|ad_id)=(\d+)/i);
    return (porCaminho && porCaminho[1]) || (porQuery && porQuery[1]) || CerolConsignacao.idDoAnuncio(url);
  }

  function extrairLocalizacao(linhas, produto) {
    const endereco = produto && produto.offers && produto.offers.availableAtOrFrom;
    const address = endereco && endereco.address ? endereco.address : produto.address || {};
    let cidade = address.addressLocality || null;
    let estado = address.addressRegion || null;
    if (!cidade) {
      const texto = valorPorRotulo(linhas, ['Localização', 'Localização do veículo']);
      if (texto) {
        const partes = texto.split(/\s*[-,]\s*/);
        cidade = partes[0] || null;
        estado = partes[1] || null;
      }
    }
    return { cidade, estado };
  }

  function encontrarTelefoneOlx(linhas, indiceVendedor) {
    const telefoneDaSecao = CerolConsignacao.encontrarTelefone(linhas, indiceVendedor, 35);
    if (telefoneDaSecao) return telefoneDaSecao;

    // Muitos particulares colocam o telefone na própria descrição do anúncio.
    // Só aceitamos número ao lado de uma indicação explícita de contato para não
    // confundir preço, ano, código do anúncio ou quilometragem com telefone.
    const texto = linhas.join(' ');
    const encontrado = texto.match(
      /(?:contato|telefone|celular|whats\s*app|whatsapp|zap)\D{0,30}(\(?\d{2}\)?[\s-]?9?\d{4,5}[\s-]?\d{4})/i
    );
    if (!encontrado) return null;
    const telefone = encontrado[1].replace(/\s+/g, ' ').trim();
    return telefone.replace(/\D/g, '').length >= 10 && !CerolConsignacao.telefoneEhDaEquipe(telefone) ? telefone : null;
  }

  function acharAreaContatoOlx() {
    const acao = acharElementoPorTexto([/(?:ver|mostrar)\s*(?:telefone|n[uú]mero)/i]);
    if (acao) return acao;

    const contextoTelefone = /(?:contato|telefone|celular|whats\s*app|whatsapp|zap)\D{0,30}\(?\d{2}\)?[\s-]?9?\d{4,5}[\s-]?\d{4}/i;
    const elementoComNumero = Array.from(document.querySelectorAll('p, span, div, li')).find((elemento) => {
      if (!estaVisivel(elemento) || elemento.closest('#cerol-consignacao-painel')) return false;
      // Procuramos o menor elemento que contenha o texto, para o scroll cair no
      // número visível e não no topo da página.
      return elemento.children.length === 0 && contextoTelefone.test(normalizar(elemento.textContent));
    });
    if (elementoComNumero) return elementoComNumero;

    return acharElementoPorTexto([/sobre o vendedor/i, /^chat$/i, /enviar mensagem/i, /falar com/i]);
  }

  function ehPaginaDeAnuncio() {
    if (document.querySelector('meta[property="og:type"][content="product"]')) return true;
    // A OLX usa mais de um formato: /d/... e slugs terminando diretamente no ID,
    // por exemplo /bmw-x6-...-2018-1516810440.
    return /(?:\/d\/|\-id\-\d{7,}|-\d{7,}\/?$)/i.test(location.pathname);
  }

  function ehPaginaDeChat() {
    return location.hostname === 'chat.olx.com.br' && /[?&]list-id=\d+/i.test(location.search);
  }

  function tituloDoChat(linhas) {
    // No chat, o título do veículo aparece no cabeçalho e normalmente termina no ano.
    return linhas.find((linha) =>
      /\b(?:19|20)\d{2}\b/.test(linha) &&
      !/^(hoje|ontem|segunda|terça|quarta|quinta|sexta|sábado|domingo)/i.test(linha) &&
      !/^R\$/i.test(linha) &&
      linha.length >= 8 && linha.length <= 180
    ) || '';
  }

  function extrairDados() {
    const linhas = CerolConsignacao.lerLinhasDeTexto();
    const produto = jsonLdDoAnuncio();
    const noChat = ehPaginaDeChat();
    const titulo = normalizar(
      produto.name || (noChat ? tituloDoChat(linhas) : document.querySelector('h1')?.textContent) || document.title.split('|')[0]
    );
    const { marca, modelo } = separarMarcaModelo(titulo, produto.brand);
    const offers = Array.isArray(produto.offers) ? produto.offers[0] : produto.offers || {};
    const precoTexto = offers.price || valorPorRotulo(linhas, ['Preço', 'Valor']) ||
      (noChat ? linhas.find((linha) => /^R\$\s*[\d.]+/.test(linha)) : null);
    const anoTexto = valorPorRotulo(linhas, ['Ano', 'Ano/modelo', 'Ano de fabricação']);
    const kmTexto = valorPorRotulo(linhas, ['Quilometragem', 'KM']);
    const { cidade, estado } = extrairLocalizacao(linhas, produto);
    const idxVendedor = linhas.findIndex((l) => /^(sobre o vendedor|vendedor)$/i.test(l));
    const telefone = encontrarTelefoneOlx(linhas, idxVendedor);
    const vendedorNome = valorPorRotulo(linhas, ['Sobre o vendedor', 'Vendedor']);
    const blocoVendedor = idxVendedor === -1
      ? [vendedorNome || '', ...linhas].join(' ')
      : [vendedorNome || '', ...linhas.slice(idxVendedor, idxVendedor + 35)].join(' ');
    const vendedorTipo = /loja profissional|perfil profissional|empresa|\bltda\.?\b|multimarcas|revenda|concession[aá]ria/i.test(blocoVendedor)
      ? 'PJ'
      : null;
    const anos = (anoTexto || '').match(/\b(19|20)\d{2}\b/g) || [];

    return {
      plataforma: 'OLX',
      id: noChat ? new URLSearchParams(location.search).get('list-id') : idOlx(location.href),
      url: location.href,
      titulo,
      marca,
      modelo,
      anoFabricacao: anos[0] || null,
      anoModelo: anos[1] || anos[0] || null,
      km: CerolConsignacao.parseKm(kmTexto),
      preco: CerolConsignacao.parsePreco(precoTexto && String(precoTexto)),
      cidade,
      estado,
      vendedorNome,
      vendedorTipo,
      telefone,
    };
  }

  function acharElementoPorTexto(expressoes) {
    const elementos = Array.from(document.querySelectorAll('button, a, [role="button"]'));
    return elementos.find((el) => expressoes.some((re) => re.test(normalizar(el.textContent))));
  }

  function acharBotaoWhatsappNativo() {
    const elementos = Array.from(document.querySelectorAll('button, a, [role="button"]'));
    const botaoChat = elementos.find((el) => {
      if (el.closest('#cerol-consignacao-painel') || !estaVisivel(el)) return false;
      return /^chat$/i.test(normalizar([el.textContent, el.getAttribute('aria-label')].filter(Boolean).join(' ')));
    });
    if (!botaoChat) return null;

    const areaDoContato = botaoChat.parentElement?.parentElement || botaoChat.parentElement;
    return elementos.find((el) => {
      if (el.closest('#cerol-consignacao-painel')) return false;
      if (!estaVisivel(el)) return false;
      const texto = [
        el.textContent,
        el.getAttribute('aria-label'),
        el.getAttribute('title'),
      ].filter(Boolean).join(' ');
      const href = el.getAttribute('href') || '';
      const ehWhatsapp = /^(?:falar pelo\s+)?whats\s*app$/i.test(normalizar(texto)) ||
        /(?:wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)/i.test(href);
      if (!ehWhatsapp) return false;

      // Só vale o atalho oficial exibido junto do Chat. Menções no texto do
      // anúncio, no perfil ou em links da descrição não devem ativar o botão.
      return Boolean(areaDoContato && areaDoContato.contains(el));
    }) || null;
  }

  function estaVisivel(elemento) {
    const estilo = window.getComputedStyle(elemento);
    const caixa = elemento.getBoundingClientRect();
    return estilo.display !== 'none' && estilo.visibility !== 'hidden' && caixa.width > 0 && caixa.height > 0;
  }

  function setValorReact(el, valor) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, valor);
    else el.value = valor;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function mensagemPara(dados, config) {
    const padrao = 'Olá! Tudo bem? Vi seu {{marca}} {{modelo}} {{ano}} anunciado na OLX. Ele ainda está disponível?';
    const anterior = 'Olá! Tudo bem? Aqui é {{remetente}}, da Cerol Car.\n\n' +
      'Vi seu anúncio do {{marca}} {{modelo}} {{ano}} e queria saber se você já considerou vender o veículo por consignação. ' +
      'A gente cuida da divulgação, do atendimento e da negociação, sem custo para você.\n\n' +
      'Posso te explicar rapidinho como funciona?';
    const intermediario = 'Olá! Tudo bem? Aqui é {{remetente}}, da Cerol Car.\n\n' +
      'Vi seu {{marca}} {{modelo}} {{ano}} anunciado na OLX. Trabalhamos com consignação e cuidamos da divulgação, ' +
      'do atendimento e da negociação do veículo.\n\n' +
      'Você teria interesse em entender como funciona?';
    const comercial = 'Olá! Tudo bem? Aqui é {{remetente}}, da Cerol Car.\n\n' +
      'Vi seu {{marca}} {{modelo}} {{ano}} anunciado na OLX e acredito que ele possa ter um bom perfil para trabalharmos ' +
      'em consignação. Nesse modelo, nossa equipe cuida da divulgação, do atendimento aos interessados e da negociação do veículo.\n\n' +
      'Posso te explicar como funcionaria para o seu carro?';
    const configurado = config && config.mensagemOlx;
    const template = !configurado || [anterior, intermediario, comercial].includes(configurado) ? padrao : configurado;
    return CerolConsignacao.preencherTemplate(template, {
      remetente: (config && config.nomeUsuario) || '',
      marca: dados.marca,
      modelo: dados.modelo,
      ano: dados.anoModelo || dados.anoFabricacao || '',
    });
  }

  function prepararContato(dados, config) {
    const mensagem = mensagemPara(dados, config);
    const campo = document.querySelector(
      'textarea[placeholder*="Responder" i], input[placeholder*="Responder" i], ' +
      'textarea[placeholder*="mensagem" i], input[placeholder*="mensagem" i], ' +
      '[contenteditable="true"][role="textbox"], textarea'
    );
    if (campo) {
      if (campo.isContentEditable) {
        campo.textContent = mensagem;
        campo.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: mensagem }));
      } else {
        setValorReact(campo, mensagem);
      }
      campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
      CerolConsignacao.mostrarToast('Mensagem preenchida — confira antes de enviar.', 'novo');
      return;
    }

    const botao = acharElementoPorTexto([/chat/i, /enviar mensagem/i, /falar com/i]);
    if (botao) {
      botao.scrollIntoView({ behavior: 'smooth', block: 'center' });
      CerolConsignacao.mostrarToast('Abra o chat e clique novamente para preencher a mensagem.', 'duplicado');
    } else {
      CerolConsignacao.mostrarToast('Não achei o campo de contato nesta página.', 'duplicado');
    }
  }

  function configurarMover(painel, mover, fixar) {
    let fixado = false;
    chrome.storage.local.get(['painelPos'], ({ painelPos }) => {
      if (!painelPos || !painelPos.fixado) return;
      painel.style.left = `${painelPos.left}px`;
      painel.style.top = `${painelPos.top}px`;
      painel.style.right = 'auto';
      fixado = true;
      fixar.classList.add('ativo');
    });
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
    const salvarPosicao = () => {
      const rect = painel.getBoundingClientRect();
      chrome.storage.local.set({ painelPos: { left: rect.left, top: rect.top, fixado } });
    };
    fixar.addEventListener('click', () => {
      fixado = !fixado;
      fixar.classList.toggle('ativo', fixado);
      salvarPosicao();
    });
  }

  function montarPainel() {
    const noChat = ehPaginaDeChat();
    if ((!ehPaginaDeAnuncio() && !noChat) || document.getElementById('cerol-consignacao-painel')) return;
    const painel = document.createElement('div');
    painel.id = 'cerol-consignacao-painel';
    painel.innerHTML = `
      <div class="cerol-header">
        <h3>Cerol Car · Consignação · ${noChat ? 'Chat OLX' : 'OLX'}</h3>
        <div class="cerol-tools">
          <button class="cerol-btn-mover" type="button" title="Arraste para mover">${CEROL_ICONS.move}</button>
          <button class="cerol-btn-fixar" type="button" title="Fixar posição">${CEROL_ICONS.pin}</button>
        </div>
      </div>
      <div class="cerol-resumo">Lendo os dados do anúncio…</div>
      <button class="cerol-btn-telefone" type="button">${CEROL_ICONS.phone}<span>Ir para o contato</span></button>
      <button class="cerol-btn-salvar" type="button">${CEROL_ICONS.bookmark}<span>Salvar para consignação</span></button>
      <button class="cerol-btn-formulario" type="button">${CEROL_ICONS.userPen}<span>Preparar mensagem no chat</span></button>
      <button class="cerol-btn-whatsapp" type="button" disabled>${CEROL_ICONS.whatsapp}<span>Abrir WhatsApp</span></button>
      <div class="cerol-aviso"></div>`;
    document.body.appendChild(painel);

    const resumo = painel.querySelector('.cerol-resumo');
    const aviso = painel.querySelector('.cerol-aviso');
    const btnWhats = painel.querySelector('.cerol-btn-whatsapp');
    const btnContato = painel.querySelector('.cerol-btn-telefone');
    configurarMover(painel, painel.querySelector('.cerol-btn-mover'), painel.querySelector('.cerol-btn-fixar'));

    const atualizar = () => {
      const dados = extrairDados();
      const whatsappNativo = acharBotaoWhatsappNativo();
      resumo.textContent = `${dados.marca} ${dados.modelo} · ${dados.anoModelo || '?'} · ${dados.vendedorTipo === 'PJ' ? 'Loja' : 'Particular (?)'}`;
      btnWhats.disabled = !dados.telefone && !whatsappNativo;
      aviso.textContent = dados.telefone
        ? `Telefone encontrado: ${dados.telefone}`
        : whatsappNativo
          ? 'WhatsApp disponível pelo botão oficial da OLX.'
          : 'A OLX normalmente protege o telefone; use o chat para fazer o contato.';
      return dados;
    };
    let dadosAtuais = atualizar();

    if (noChat) {
      btnContato.style.display = 'none';
      btnWhats.style.display = 'none';
      painel.querySelector('.cerol-btn-formulario span').textContent = 'Preencher mensagem no chat';
    }

    btnContato.addEventListener('click', () => {
      const alvo = acharAreaContatoOlx();
      if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else CerolConsignacao.mostrarToast('Não achei o contato nesta página.', 'duplicado');
    });

    // Na OLX, o telefone informado na descrição só entra no DOM depois do clique
    // em "Ver número". Releia o anúncio após esse clique para liberar o botão
    // da extensão assim que houver um número completo, mesmo que a página esteja
    // aberta há mais de 30 segundos.
    document.addEventListener('click', (evento) => {
      const alvo = evento.target instanceof Element
        ? evento.target.closest('button, a, [role="button"]')
        : null;
      if (!alvo || alvo.closest('#cerol-consignacao-painel')) return;
      const texto = normalizar([
        alvo.textContent,
        alvo.getAttribute('aria-label'),
        alvo.getAttribute('title'),
      ].filter(Boolean).join(' '));
      if (!/(?:ver|mostrar)\s*(?:telefone|n[uú]mero)/i.test(texto)) return;

      [250, 750, 1500, 3000].forEach((espera) => {
        window.setTimeout(() => {
          if (extensaoViva()) dadosAtuais = atualizar();
        }, espera);
      });
    }, true);
    painel.querySelector('.cerol-btn-formulario').addEventListener('click', () => {
      dadosAtuais = atualizar();
      chrome.storage.local.get(['config'], ({ config }) => prepararContato(dadosAtuais, config));
    });
    painel.querySelector('.cerol-btn-salvar').addEventListener('click', () => {
      dadosAtuais = atualizar();
      if (!extensaoViva()) return CerolConsignacao.mostrarToast('Recarregue a página e tente de novo.', 'duplicado');
      chrome.storage.local.get(['config'], ({ config }) => {
        chrome.runtime.sendMessage({
          tipo: 'SALVAR_ANUNCIO',
          payload: {
            ...dadosAtuais,
            capturadoPor: (config && config.nomeUsuario) || '',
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
    btnWhats.addEventListener('click', () => {
      dadosAtuais = atualizar();
      if (!dadosAtuais.telefone) {
        const whatsappNativo = acharBotaoWhatsappNativo();
        if (!whatsappNativo) return;
        chrome.storage.local.get(['config'], ({ config }) =>
          CerolConsignacao.registrarAberturaWhatsApp(dadosAtuais, config, 'botao_oficial_olx')
        );
        whatsappNativo.click();
        return;
      }
      chrome.storage.local.get(['config'], ({ config }) => {
        const numero = CerolConsignacao.telefoneParaWhatsApp(dadosAtuais.telefone);
        CerolConsignacao.registrarAberturaWhatsApp(dadosAtuais, config, 'botao_olx');
        window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensagemPara(dadosAtuais, config))}`, '_blank', 'noopener');
      });
    });

    let tentativas = 0;
    const timer = setInterval(() => {
      tentativas += 1;
      atualizar();
      if (tentativas >= 20) clearInterval(timer);
    }, 1500);
  }

  let tentativas = 0;
  const inicio = setInterval(() => {
    tentativas += 1;
    montarPainel();
    if (document.getElementById('cerol-consignacao-painel') || tentativas >= 20) clearInterval(inicio);
  }, 500);
})();
