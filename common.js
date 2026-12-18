// Utilitários compartilhados entre content-listing.js e content-search.js.
// Carregado antes dos dois no manifest.json.

const CerolConsignacao = {
  /**
   * Monta a URL de busca filtrada do Webmotors a partir de um critério
   * { marca, modelo, versao, estado, precoMin, precoMax, kmMin, kmMax, soParticular, tipoVeiculo }.
   * Formato validado: a UF vai no caminho (/carros/sc/audi/q3), o resto na query.
   */
  montarUrlBusca(criterio) {
    const c = criterio || {};
    const base = c.tipoVeiculo === 'motos' ? 'motos' : 'carros';
    const semAcento = (s) =>
      (s || '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const slug = (s) =>
      semAcento(s)
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

    const UF = {
      acre: 'ac', alagoas: 'al', amapa: 'ap', amazonas: 'am', bahia: 'ba', ceara: 'ce',
      'distrito federal': 'df', 'espirito santo': 'es', goias: 'go', maranhao: 'ma',
      'mato grosso': 'mt', 'mato grosso do sul': 'ms', 'minas gerais': 'mg', para: 'pa',
      paraiba: 'pb', parana: 'pr', pernambuco: 'pe', piaui: 'pi', 'rio de janeiro': 'rj',
      'rio grande do norte': 'rn', 'rio grande do sul': 'rs', rondonia: 'ro', roraima: 'rr',
      'santa catarina': 'sc', 'sao paulo': 'sp', sergipe: 'se', tocantins: 'to',
    };
    let uf = (c.estado || '').toString().trim();
    if (uf) uf = uf.length === 2 ? uf.toLowerCase() : UF[semAcento(uf)] || '';

    // Localização vai no caminho: UF sozinha ("sc") ou UF+cidade ("sc-florianopolis").
    // A cidade só é aplicada se houver UF (o Webmotors precisa do estado no caminho).
    let localizacao = '';
    if (uf) {
      const cidadeSlug = slug(c.cidade);
      localizacao = cidadeSlug ? `${uf}-${cidadeSlug}` : uf;
    }

    const segmentos = [];
    if (localizacao) segmentos.push(localizacao);
    const marcaSlug = slug(c.marca);
    const modeloSlug = slug(c.modelo);
    const versaoSlug = slug(c.versao);
    if (marcaSlug) {
      segmentos.push(marcaSlug);
      if (modeloSlug) {
        segmentos.push(modeloSlug);
        if (versaoSlug) segmentos.push(versaoSlug);
      }
    }
    const caminho = segmentos.length ? segmentos.join('/') : 'estoque';

    const query = [`tipoveiculo=${base}`];
    if (c.soParticular) query.push(`anunciante=${encodeURIComponent('Pessoa Física')}`);
    const precoMin = (c.precoMin || '').toString().replace(/\D/g, '');
    const precoMax = (c.precoMax || '').toString().replace(/\D/g, '');
    if (precoMin) query.push(`precode=${precoMin}`);
    if (precoMax) query.push(`precoate=${precoMax}`);
    const anoMin = (c.anoMin || '').toString().replace(/\D/g, '');
    const anoMax = (c.anoMax || '').toString().replace(/\D/g, '');
    if (anoMin) query.push(`anode=${anoMin}`);
    if (anoMax) query.push(`anoate=${anoMax}`);
    const kmMin = (c.kmMin || '').toString().replace(/\D/g, '');
    const kmMax = (c.kmMax || '').toString().replace(/\D/g, '');
    if (kmMin) query.push(`kmde=${kmMin}`);
    if (kmMax) query.push(`kmate=${kmMax}`);
    if (c.combustivel) query.push(`combustivel=${encodeURIComponent(c.combustivel)}`);
    query.push('page=1');

    return `https://www.webmotors.com.br/${base}/${caminho}?${query.join('&')}`;
  },

  /** Monta uma busca equivalente na OLX usando os filtros aceitos pela listagem. */
  montarUrlBuscaOlx(criterio) {
    const c = criterio || {};
    const semAcento = (s) =>
      (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const slug = (s) =>
      semAcento(s).trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    const UF = {
      acre: 'ac', alagoas: 'al', amapa: 'ap', amazonas: 'am', bahia: 'ba', ceara: 'ce',
      'distrito federal': 'df', 'espirito santo': 'es', goias: 'go', maranhao: 'ma',
      'mato grosso': 'mt', 'mato grosso do sul': 'ms', 'minas gerais': 'mg', para: 'pa',
      paraiba: 'pb', parana: 'pr', pernambuco: 'pe', piaui: 'pi', 'rio de janeiro': 'rj',
      'rio grande do norte': 'rn', 'rio grande do sul': 'rs', rondonia: 'ro', roraima: 'rr',
      'santa catarina': 'sc', 'sao paulo': 'sp', sergipe: 'se', tocantins: 'to',
    };
    let uf = (c.estado || '').toString().trim();
    if (uf) uf = uf.length === 2 ? uf.toLowerCase() : UF[semAcento(uf)] || '';

    const base = c.tipoVeiculo === 'motos'
      ? 'https://www.olx.com.br/autos-e-pecas/motos'
      : 'https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios';
    // Algumas marcas têm um slug histórico próprio na OLX, diferente do nome exibido.
    const MARCAS_OLX = {
      chevrolet: 'gm-chevrolet',
      gm: 'gm-chevrolet',
      volkswagen: 'vw-volkswagen',
      vw: 'vw-volkswagen',
      'kia motors': 'kia-motors',
      kia: 'kia-motors',
      'land rover': 'land-rover',
      'mercedes benz': 'mercedes-benz',
      mercedes: 'mercedes-benz',
      'caoa chery': 'chery',
    };
    const marcaNormalizada = semAcento(c.marca).trim();
    const marcaSlug = MARCAS_OLX[marcaNormalizada] || slug(c.marca);
    const segmentos = [marcaSlug, slug(c.modelo), slug(c.versao), slug(c.combustivel)].filter(Boolean);
    const anoMin = (c.anoMin || '').toString().replace(/\D/g, '');
    const anoMax = (c.anoMax || '').toString().replace(/\D/g, '');
    if (anoMin && anoMax && anoMin === anoMax) segmentos.push(anoMin);
    if (uf) segmentos.push(`estado-${uf}`);

    const query = [];
    const precoMin = (c.precoMin || '').toString().replace(/\D/g, '');
    const precoMax = (c.precoMax || '').toString().replace(/\D/g, '');
    if (precoMin) query.push(`ps=${precoMin}`);
    if (precoMax) query.push(`pe=${precoMax}`);
    const kmMin = (c.kmMin || '').toString().replace(/\D/g, '');
    const kmMax = (c.kmMax || '').toString().replace(/\D/g, '');
    if (kmMin) query.push(`ms=${kmMin}`);
    if (kmMax) query.push(`me=${kmMax}`);
    if (anoMin && (!anoMax || anoMin !== anoMax)) query.push(`rs=${anoMin}`);
    if (anoMax && (!anoMin || anoMin !== anoMax)) query.push(`re=${anoMax}`);
    if (c.soParticular) query.push('f=p');

    const caminho = segmentos.length ? `/${segmentos.join('/')}` : '';
    return `${base}${caminho}${query.length ? `?${query.join('&')}` : ''}`;
  },

  /**
   * Lê o DOM inteiro e devolve um array com o texto visível de cada nó de texto,
   * na ordem em que aparecem na página. Usamos isso porque o Webmotors não expõe
   * atributos estáveis (data-testid etc.) que a gente possa mirar com segurança —
   * então lemos rótulo -> valor do jeito que aparecem visualmente, igual uma pessoa leria.
   */
  lerLinhasDeTexto() {
    const linhas = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const tag = node.parentElement ? node.parentElement.tagName : '';
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return NodeFilter.FILTER_REJECT;
        const texto = node.nodeValue.replace(/\s+/g, ' ').trim();
        return texto ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });
    let node;
    while ((node = walker.nextNode())) {
      linhas.push(node.nodeValue.replace(/\s+/g, ' ').trim());
    }
    return linhas;
  },

  /** Acha um rótulo exato (ex: "Cidade") e devolve o texto da linha seguinte. */
  valorApos(linhas, rotulo, distancia = 1) {
    const idx = linhas.findIndex((l) => l === rotulo);
    if (idx === -1) return null;
    return linhas[idx + distancia] ?? null;
  },

  /** Extrai o primeiro id numérico longo (>= 5 dígitos) do fim de uma URL do Webmotors. */
  idDoAnuncio(url) {
    const match = url.match(/(\d{5,})(?:\D*)$/);
    return match ? match[1] : url;
  },

  /** Converte "R$ 98.800" -> 98800 (number) */
  parsePreco(texto) {
    if (!texto) return null;
    const digitos = texto.replace(/[^\d]/g, '');
    return digitos ? parseInt(digitos, 10) : null;
  },

  /** Converte "93.078" -> 93078 (number) */
  parseKm(texto) {
    if (!texto) return null;
    const digitos = texto.replace(/[^\d]/g, '');
    return digitos ? parseInt(digitos, 10) : null;
  },

  // Telefones internos da equipe de consignação. Eles podem aparecer em uma
  // mensagem ou descrição, mas nunca devem ser tratados como contato do cliente.
  telefoneEhDaEquipe(telefone) {
    const digitos = String(telefone || '').replace(/\D/g, '').replace(/^55/, '');
    return new Set([]).has(digitos);
  },

  /**
   * Procura o telefone do vendedor. Robusto a duas particularidades do Webmotors:
   * (a) o número vem partido em vários nós de texto — "(48)", "3226", "8000" separados,
   *     então concatenamos a janela inteira antes de aplicar o regex;
   * (b) quando a pessoa clica em "Ver telefone", às vezes o site cria um link tel: —
   *     esse é o sinal mais confiável, então tentamos ele primeiro.
   * Exige >= 10 dígitos, então o número mascarado (parcial, ~6 dígitos) não dá falso positivo.
   */
  encontrarTelefone(linhas, indiceInicial, janela = 25) {
    const regex = /\(?\d{2}\)?[\s-]?9?\d{4}[\s-]?\d{4}/;

    // (a) link tel: em qualquer lugar da página
    const telLink = document.querySelector('a[href^="tel:"]');
    if (telLink) {
      const num = telLink.getAttribute('href').replace(/^tel:/, '').trim();
      if (num.replace(/\D/g, '').length >= 10 && !this.telefoneEhDaEquipe(num)) return num;
    }

    // (b) texto concatenado da seção do vendedor (número quebrado em vários nós)
    if (indiceInicial !== -1) {
      const bloco = linhas.slice(indiceInicial, indiceInicial + janela).join(' ');
      const m = bloco.match(regex);
      if (m && m[0].replace(/\D/g, '').length >= 10 && !this.telefoneEhDaEquipe(m[0])) return m[0].replace(/\s+/g, ' ').trim();
    }
    return null;
  },

  /** Formata a mensagem-modelo de WhatsApp substituindo {{placeholders}}. */
  preencherTemplate(template, dados) {
    return template.replace(/{{\s*(\w+)\s*}}/g, (_, chave) => (dados[chave] ?? '').toString());
  },

  /** Só dígitos, com 55 na frente se ainda não tiver (formato esperado pelo wa.me). */
  telefoneParaWhatsApp(telefone) {
    if (!telefone) return null;
    if (this.telefoneEhDaEquipe(telefone)) return null;
    let digitos = telefone.replace(/\D/g, '');
    if (digitos.length <= 11) digitos = '55' + digitos;
    return digitos;
  },

  registrarAberturaWhatsApp(dados, config, origemClique = 'botao_extensao') {
    chrome.runtime.sendMessage({
      tipo: 'REGISTRAR_ABERTURA_WHATSAPP',
      payload: {
        ocorridoEm: new Date().toISOString(),
        colaborador: (config && config.nomeUsuario) || '',
        plataforma: dados?.plataforma || 'Webmotors',
        anuncioId: dados?.id || '',
        marca: dados?.marca || '',
        modelo: dados?.modelo || '',
        versao: dados?.versao || '',
        ano: dados?.anoModelo || dados?.anoFabricacao || '',
        telefone: dados?.telefone || '',
        urlAnuncio: dados?.url || location.href,
        origemClique,
      },
    }, (resposta) => {
      if (resposta?.status === 'precisa_vincular') {
        CerolConsignacao.mostrarToast('Conecte a extensão ao dashboard para registrar a atividade.', 'duplicado');
        console.warn('[Consignação] Evento não registrado: a extensão ainda não foi vinculada.');
      } else if (resposta?.status === 'pendente') {
        CerolConsignacao.mostrarToast('Registro em espera para sincronização.', 'duplicado');
      }
    });
  },

  mostrarToast(texto, tipo = 'novo') {
    let painel = document.getElementById('cerol-consignacao-painel');
    if (!painel) return;
    let statusEl = painel.querySelector('.cerol-status');
    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.className = 'cerol-status';
      painel.appendChild(statusEl);
    }
    statusEl.textContent = texto;
    statusEl.className = `cerol-status ${tipo}`;
  },
};
