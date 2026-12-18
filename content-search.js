// Roda em páginas de busca/estoque do Webmotors e da OLX.
// Destaca os cards compatíveis e calcula uma referência de mercado com os anúncios visíveis.
// Não faz requisições próprias: analisa somente o que já foi renderizado na página.

(function () {
  const PROCESSADO = 'data-cerol-processado';
  const OBSERVACOES = new Map();
  let criterioAtual = null;
  let timerAtualizacao = null;
  let observerBusca = null;
  let ultimaUrlProcessada = location.href;
  let avaliacaoManual = { ano: null, km: null, ativa: false };
  let painelMercadoAberto = false;

  function normalizarTexto(valor) {
    return (valor || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function textoCompletoDoElemento(el) {
    if (!el) return '';
    let texto = String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();

    // Só consulta atributos acessíveis quando a KM não veio no texto visível.
    // Isso evita puxar aria-labels de sliders/filtros que ficam fora do card.
    if (extrairKm(texto) === null) {
      const extrasKm = [];
      el.querySelectorAll?.('[aria-label], [title]').forEach((no) => {
        const valores = [no.getAttribute('aria-label'), no.getAttribute('title')].filter(Boolean);
        valores.forEach((valor) => {
          if (/(?:\bkm\b|quilometr)/i.test(valor)) extrasKm.push(valor);
        });
      });
      if (extrasKm.length) texto += ' ' + extrasKm.join(' ');
    }
    return texto.replace(/\s+/g, ' ').trim();
  }

  function precosPrincipais(texto) {
    const origem = String(texto || '');
    return [...origem.matchAll(/R\$\s?([\d.,]+)/g)]
      .filter((match) => {
        const depois = origem.slice(match.index + match[0].length, match.index + match[0].length + 18);
        return !/^\s*(?:\/\s*m[eê]s|por\s+m[eê]s)/i.test(depois);
      })
      .map((match) => CerolConsignacao.parsePreco(match[1]))
      .filter((valor) => Number.isFinite(valor) && valor >= 10000);
  }

  function acharContainerDoCard(anchor) {
    let el = anchor;
    let candidato = null;
    for (let i = 0; i < 10 && el; i++) {
      const texto = textoCompletoDoElemento(el);
      if (texto.length > 2400) {
        el = el.parentElement;
        continue;
      }

      const precos = precosPrincipais(texto);
      const distintos = [...new Set(precos)];
      const temAno = /\b(?:19|20)\d{2}(?:\s*\/\s*(?:19|20)\d{2})?\b/.test(texto);
      const temKm = extrairKm(texto) !== null;

      if (precos.length && temAno) candidato = el;
      // Um card real deve ter só um preço principal (toleramos repetição do mesmo valor).
      // Se há vários preços de veículos distintos, já subimos demais no DOM.
      if (temAno && temKm && distintos.length === 1) return el;
      if (distintos.length > 1) break;
      el = el.parentElement;
    }
    return candidato || anchor;
  }
  function extrairPreco(texto) {
    const valores = [...texto.matchAll(/R\$\s?([\d.,]+)/g)]
      .map((match) => CerolConsignacao.parsePreco(match[1]))
      .filter(Number.isFinite);
    return valores.length ? Math.max(...valores) : null;
  }

  function extrairKm(texto) {
    const limpo = String(texto || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    let match = limpo.match(/([\d.]+(?:,\d+)?)\s*(mil\s*)?(?:km|kms|quil[oô]metros?)\b/i);
    if (!match) {
      match = limpo.match(/quilometragem\s*[:\-]?\s*([\d.]+(?:,\d+)?)/i);
    }
    if (!match) return null;

    if (match[2]) {
      const milhares = Number(match[1].replace(/\./g, '').replace(',', '.'));
      return Number.isFinite(milhares) ? Math.round(milhares * 1000) : null;
    }
    const km = CerolConsignacao.parseKm(match[1]);
    return Number.isFinite(km) && km >= 0 && km <= 1000000 ? km : null;
  }

  function extrairAno(texto) {
    const anos = (texto.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);
    return anos.length ? Math.max(...anos) : null;
  }

  function limiteNumerico(valor) {
    const digitos = (valor || '').toString().replace(/\D/g, '');
    return digitos ? Number(digitos) : null;
  }

  function moeda(valor) {
    return Number.isFinite(valor)
      ? valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
      : '—';
  }
  function numero(valor) {
    return Number.isFinite(valor) ? Math.round(valor).toLocaleString('pt-BR') : '—';
  }

  function escaparAtributo(texto) {
    return String(texto || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function infoCampo(texto) {
    const seguro = escaparAtributo(texto);
    return '<span class="cerol-mercado-info" tabindex="0" role="img" aria-label="' +
      seguro + '" title="' + seguro + '" data-tooltip="' + seguro + '">i</span>';
  }

  function mediana(valores) {
    if (!valores.length) return null;
    const ordenados = [...valores].sort((a, b) => a - b);
    const meio = Math.floor(ordenados.length / 2);
    return ordenados.length % 2
      ? ordenados[meio]
      : (ordenados[meio - 1] + ordenados[meio]) / 2;
  }

  function quartil(valoresOrdenados, q) {
    if (!valoresOrdenados.length) return null;
    const pos = (valoresOrdenados.length - 1) * q;
    const base = Math.floor(pos);
    const resto = pos - base;
    return valoresOrdenados[base + 1] === undefined
      ? valoresOrdenados[base]
      : valoresOrdenados[base] + resto * (valoresOrdenados[base + 1] - valoresOrdenados[base]);
  }

  function removerOutliers(itens) {
    if (itens.length < 5) return itens;
    const precos = itens.map((item) => item.preco).sort((a, b) => a - b);
    const q1 = quartil(precos, 0.25);
    const q3 = quartil(precos, 0.75);
    const iqr = q3 - q1;
    const minimo = q1 - 1.5 * iqr;
    const maximo = q3 + 1.5 * iqr;
    return itens.filter((item) => item.preco >= minimo && item.preco <= maximo);
  }
  function bateComCriterio(textoCard, criterio) {
    const textoUpper = textoCard.toUpperCase();
    if (criterio.marca && !textoUpper.includes(criterio.marca.toUpperCase())) return false;
    if (criterio.modelo && !textoUpper.includes(criterio.modelo.toUpperCase())) return false;
    if (criterio.versao && !textoUpper.includes(criterio.versao.toUpperCase())) return false;
    const preco = extrairPreco(textoCard);
    if (criterio.precoMin && (preco === null || preco < Number(criterio.precoMin))) return false;
    if (criterio.precoMax && (preco === null || preco > Number(criterio.precoMax))) return false;
    const kmMin = limiteNumerico(criterio.kmMin);
    const kmMax = limiteNumerico(criterio.kmMax);
    if (kmMin !== null || kmMax !== null) {
      const km = extrairKm(textoCard);
      if (km === null) return false;
      if (kmMin !== null && km < kmMin) return false;
      if (kmMax !== null && km > kmMax) return false;
    }
    return true;
  }

  function destacar(card) {
    if (card.classList.contains('cerol-destaque-card')) return;
    card.classList.add('cerol-destaque-card');
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    const selo = document.createElement('div');
    selo.className = 'cerol-destaque-selo';
    selo.textContent = 'Bate com o perfil';
    card.appendChild(selo);
  }
  function seletorAnchors() {
    const ehOlx = location.hostname.endsWith('olx.com.br');
    return ehOlx
      ? 'a[href*="/d/"], a[href*="/autos-e-pecas/"]'
      : 'a[href*="/comprar/"]';
  }

  function anchorsValidos() {
    const ehOlx = location.hostname.endsWith('olx.com.br');
    if (ehOlx) {
      const unicos = new Map();
      Array.from(document.querySelectorAll(seletorAnchors()))
        .filter((anchor) => /(?:\/d\/|-id-\d{7,}|-\d{7,})(?:[/?#]|$)/i.test(anchor.href))
        .forEach((anchor) => {
          try {
            const url = new URL(anchor.href);
            const chave = url.origin + url.pathname.replace(/\/$/, '');
            if (!unicos.has(chave)) unicos.set(chave, anchor);
          } catch (_erro) {
            // ignora link inválido
          }
        });
      return [...unicos.values()];
    }

    const diretos = Array.from(document.querySelectorAll('a[href*="/comprar/"]'));
    if (diretos.length) {
      const unicos = new Map();
      diretos.forEach((anchor) => {
        try {
          const url = new URL(anchor.href);
          const chave = url.origin + url.pathname.replace(/\/$/, '');
          if (!unicos.has(chave)) unicos.set(chave, anchor);
        } catch (_erro) {
          // ignora link inválido
        }
      });
      return [...unicos.values()];
    }

    // Fallback para o layout novo da Webmotors: encontra links que vivem dentro
    // de um card isolado com um preço principal, ano/modelo e quilometragem.
    const unicos = new Map();
    Array.from(document.querySelectorAll('a[href]')).forEach((anchor) => {
      if (!anchor.href || !anchor.href.startsWith(location.origin)) return;
      const card = acharContainerDoCard(anchor);
      const texto = textoCompletoDoElemento(card);
      if (texto.length > 2400 ||
          precosPrincipais(texto).length === 0 ||
          !/\b(?:19|20)\d{2}\s*\/\s*(?:19|20)\d{2}\b/.test(texto) ||
          extrairKm(texto) === null) return;

      try {
        const url = new URL(anchor.href);
        const chave = url.origin + url.pathname.replace(/\/$/, '');
        if (!unicos.has(chave)) unicos.set(chave, anchor);
      } catch (_erro) {
        // ignora link inválido
      }
    });
    return [...unicos.values()];
  }

  function chaveDoAnuncio(anchor, card) {
    try {
      const url = new URL(anchor.href);
      if (url.origin === location.origin && url.pathname) {
        return url.origin + url.pathname.replace(/\/$/, '');
      }
    } catch (_erro) {
      // usa o id do card abaixo
    }

    if (!card.dataset.cerolMercadoId) {
      card.dataset.cerolMercadoId = 'cerol-card-' + Math.random().toString(36).slice(2);
    }
    return card.dataset.cerolMercadoId;
  }

  function capturarObservacao(anchor, card) {
    const texto = textoCompletoDoElemento(card);
    const textoNormalizado = normalizarTexto(texto);
    if (criterioAtual?.marca && !textoNormalizado.includes(normalizarTexto(criterioAtual.marca))) return;
    if (criterioAtual?.modelo && !textoNormalizado.includes(normalizarTexto(criterioAtual.modelo))) return;
    const preco = extrairPreco(texto);
    if (!preco || preco < 1000) return;
    const chave = chaveDoAnuncio(anchor, card);
    OBSERVACOES.set(chave, {
      chave,
      anchor,
      card,
      texto,
      preco,
      km: extrairKm(texto),
      ano: extrairAno(texto),
      versaoExata: Boolean(criterioAtual?.versao && normalizarTexto(texto).includes(normalizarTexto(criterioAtual.versao))),
    });
  }
  function criterioDaPagina(criterios) {
    if (!criterios?.length) return null;
    const atual = new URL(location.href);
    const ehOlx = location.hostname.endsWith('olx.com.br');

    for (const criterio of criterios) {
      try {
        const esperada = new URL(ehOlx
          ? CerolConsignacao.montarUrlBuscaOlx(criterio)
          : CerolConsignacao.montarUrlBusca(criterio));
        if (esperada.pathname.replace(/\/$/, '') === atual.pathname.replace(/\/$/, '')) return criterio;
      } catch (_erro) {
        // segue para a heurística abaixo
      }
    }

    const caminho = normalizarTexto(decodeURIComponent(atual.pathname)).replace(/-/g, ' ');
    const melhor = criterios
      .map((criterio) => {
        const marcaBate = !criterio.marca || caminho.includes(normalizarTexto(criterio.marca));
        const modeloBate = !criterio.modelo || caminho.includes(normalizarTexto(criterio.modelo));
        const versaoBate = !criterio.versao ||
          caminho.includes(normalizarTexto(criterio.versao).replace(/-/g, ' '));

        let score = 0;
        if (criterio.marca && marcaBate) score += 3;
        if (criterio.modelo && modeloBate) score += 5;
        if (criterio.versao && versaoBate) score += 4;
        return { criterio, score, marcaBate, modeloBate };
      })
      .sort((a, b) => b.score - a.score)[0];

    // Marca sozinha não identifica a busca. Ex.: um critério salvo para Polo
    // não pode bloquear a leitura de uma busca manual de Amarok da Volkswagen.
    // Só reutilizamos o critério quando marca e modelo também correspondem.
    return melhor && melhor.score > 0 && melhor.marcaBate && melhor.modeloBate
      ? melhor.criterio
      : null;
  }
  function alvoDoCriterio(itens) {
    const kmMin = limiteNumerico(criterioAtual?.kmMin);
    const kmMax = limiteNumerico(criterioAtual?.kmMax);
    const kms = itens.map((item) => item.km).filter(Number.isFinite);
    let kmAlvo = null;
    if (kmMin !== null && kmMax !== null) kmAlvo = (kmMin + kmMax) / 2;
    else if (kmMin !== null) kmAlvo = kmMin;
    else if (kmMax !== null) kmAlvo = kmMax;
    else kmAlvo = mediana(kms);

    const anoMin = limiteNumerico(criterioAtual?.anoMin);
    const anoMax = limiteNumerico(criterioAtual?.anoMax);
    const anos = itens.map((item) => item.ano).filter(Number.isFinite);
    let anoAlvo = null;
    if (anoMin !== null && anoMax !== null) anoAlvo = Math.round((anoMin + anoMax) / 2);
    else anoAlvo = anoMin ?? anoMax ?? mediana(anos);

    return { kmAlvo, anoAlvo };
  }

  function pesoDoItem(item, alvo) {
    let peso = 1;
    if (criterioAtual?.versao) peso *= item.versaoExata ? 1 : 0.55;

    if (Number.isFinite(alvo.anoAlvo) && Number.isFinite(item.ano)) {
      const difAno = Math.abs(item.ano - alvo.anoAlvo);
      peso *= difAno === 0 ? 1 : difAno === 1 ? 0.84 : difAno === 2 ? 0.68 : 0.5;
    }

    if (Number.isFinite(alvo.kmAlvo) && Number.isFinite(item.km)) {
      const escala = Math.max(20000, alvo.kmAlvo * 0.28);
      peso *= Math.max(0.25, Math.exp(-Math.abs(item.km - alvo.kmAlvo) / escala));
    } else if (Number.isFinite(alvo.kmAlvo)) {
      peso *= 0.58;
    }
    return peso;
  }

  function calcularFaixasKm(itens) {
    const comKm = itens
      .filter((item) => Number.isFinite(item.km) && Number.isFinite(item.preco))
      .sort((a, b) => a.km - b.km);
    if (comKm.length < 8) return null;

    const mediaGrupo = (grupo) => {
      const limpos = removerOutliers(grupo);
      if (limpos.length < 3) return null;
      return {
        quantidade: limpos.length,
        media: limpos.reduce((soma, item) => soma + item.preco, 0) / limpos.length,
        itens: limpos,
      };
    };

    const erro = (grupo, media) =>
      grupo.reduce((soma, item) => soma + Math.pow(item.preco - media, 2), 0);

    const geral = mediaGrupo(comKm);
    if (!geral) return null;
    const erroBase = erro(geral.itens, geral.media);
    if (!Number.isFinite(erroBase) || erroBase <= 0) return null;

    const minimoPorLado = Math.max(3, Math.ceil(comKm.length * 0.2));
    let melhor = null;

    for (let i = minimoPorLado; i <= comKm.length - minimoPorLado; i += 1) {
      const anterior = comKm[i - 1];
      const proximo = comKm[i];
      if (!proximo || anterior.km === proximo.km) continue;

      const baixa = mediaGrupo(comKm.slice(0, i));
      const alta = mediaGrupo(comKm.slice(i));
      if (!baixa || !alta) continue;

      const erroDividido = erro(baixa.itens, baixa.media) + erro(alta.itens, alta.media);
      const ganho = 1 - (erroDividido / erroBase);
      const diferencaPercentual = Math.abs(baixa.media - alta.media) / geral.media;
      const score = ganho * (0.7 + Math.min(0.3, diferencaPercentual));

      if (!melhor || score > melhor.score) {
        const meio = (anterior.km + proximo.km) / 2;
        let corte = Math.round(meio / 1000) * 1000;
        if (corte <= anterior.km || corte >= proximo.km) corte = Math.round(meio);

        melhor = {
          corte,
          baixa: { quantidade: baixa.quantidade, media: baixa.media },
          alta: { quantidade: alta.quantidade, media: alta.media },
          ganho,
          diferencaPercentual,
          score,
        };
      }
    }

    if (!melhor) return null;
    melhor.forca = melhor.ganho >= 0.2 && melhor.diferencaPercentual >= 0.05
      ? 'Forte'
      : melhor.ganho >= 0.1 && melhor.diferencaPercentual >= 0.03
        ? 'Moderada'
        : 'Fraca';
    return melhor;
  }
  function calcularMercado() {
    const todos = [...OBSERVACOES.values()].filter((item) => item.card?.isConnected && Number.isFinite(item.preco));
    if (todos.length < 3) return { todos, validos: todos, pronto: false };

    const validos = removerOutliers(todos);
    const alvo = alvoDoCriterio(validos);
    const soma = todos.reduce((acc, item) => acc + item.preco, 0);
    const mediaBruta = soma / todos.length;
    const medianaPreco = mediana(validos.map((item) => item.preco));

    let somaPesos = 0;
    let somaPonderada = 0;
    validos.forEach((item) => {
      const peso = pesoDoItem(item, alvo);
      somaPesos += peso;
      somaPonderada += item.preco * peso;
    });
    const mercadoAjustado = somaPesos > 0 ? somaPonderada / somaPesos : medianaPreco;
    const kmsValidos = validos.map((item) => item.km).filter(Number.isFinite);
    const coberturaKm = validos.length ? kmsValidos.length / validos.length : 0;
    const faixasKm = calcularFaixasKm(validos);

    let confianca = 'Baixa';
    if (validos.length >= 12 && coberturaKm >= 0.65) confianca = 'Alta';
    else if (validos.length >= 6 && coberturaKm >= 0.4) confianca = 'Média';

    return {
      todos, validos, pronto: true, mediaBruta, medianaPreco, mercadoAjustado,
      kmMediana: mediana(kmsValidos), kmsLidos: kmsValidos.length,
      coberturaKm, faixasKm, alvo, confianca,
      removidos: todos.length - validos.length,
    };
  }

  function calcularValorDoCarro(validos, anoAlvo, kmAlvo) {
    const itens = validos.filter((item) => Number.isFinite(item.preco));
    if (itens.length < 3) return null;

    let somaPesos = 0;
    let somaPonderada = 0;
    let somaQuadradosPesos = 0;
    let comparaveisFortes = 0;

    itens.forEach((item) => {
      let peso = 1;

      if (criterioAtual?.versao) peso *= item.versaoExata ? 1 : 0.5;

      if (Number.isFinite(item.ano)) {
        const difAno = Math.abs(item.ano - anoAlvo);
        peso *= difAno === 0 ? 1 : difAno === 1 ? 0.72 : difAno === 2 ? 0.42 : 0.18;
      } else {
        peso *= 0.3;
      }

      if (Number.isFinite(item.km)) {
        const escalaKm = Math.max(10000, kmAlvo * 0.3);
        peso *= Math.max(0.08, Math.exp(-Math.abs(item.km - kmAlvo) / escalaKm));
      } else {
        peso *= 0.22;
      }

      if (peso >= 0.35) comparaveisFortes += 1;
      somaPesos += peso;
      somaQuadradosPesos += peso * peso;
      somaPonderada += item.preco * peso;
    });

    if (somaPesos <= 0) return null;

    const valorEstimado = somaPonderada / somaPesos;
    const amostraEfetiva = somaPesos * somaPesos / somaQuadradosPesos;
    const anos = itens.map((item) => item.ano).filter(Number.isFinite);
    const kms = itens.map((item) => item.km).filter(Number.isFinite);
    const foraAno = anos.length && (anoAlvo < Math.min(...anos) || anoAlvo > Math.max(...anos));
    const foraKm = kms.length && (kmAlvo < Math.min(...kms) || kmAlvo > Math.max(...kms));
    const extrapolando = Boolean(foraAno || foraKm);

    let confianca = 'Baixa';
    if (!extrapolando && amostraEfetiva >= 8 && comparaveisFortes >= 5) confianca = 'Alta';
    else if (!extrapolando && amostraEfetiva >= 4 && comparaveisFortes >= 3) confianca = 'Média';

    return {
      valorEstimado,
      valorRecomendado: Math.round(valorEstimado / 1000) * 1000,
      amostraEfetiva,
      comparaveisFortes,
      confianca,
      extrapolando,
    };
  }

  function atualizarResultadoAvaliador(painel, analise) {
    const resultado = painel.querySelector('.cerol-avaliador-resultado');
    if (!resultado) return;

    if (!avaliacaoManual.ativa) {
      resultado.innerHTML = '<span>Informe ano e KM para estimar o valor do seu carro.</span>';
      resultado.className = 'cerol-avaliador-resultado';
      return;
    }

    if (!analise?.pronto) {
      resultado.innerHTML = '<span>Ainda não há anúncios suficientes para calcular.</span>';
      resultado.className = 'cerol-avaliador-resultado aviso';
      return;
    }

    const calculo = calcularValorDoCarro(
      analise.validos,
      avaliacaoManual.ano,
      avaliacaoManual.km
    );

    if (!calculo) {
      resultado.innerHTML = '<span>Não foi possível formar uma amostra comparável.</span>';
      resultado.className = 'cerol-avaliador-resultado aviso';
      return;
    }

    resultado.className = 'cerol-avaliador-resultado calculado';
    resultado.innerHTML = [
      '<span>Valor recomendado de anúncio</span>',
      '<strong>' + moeda(calculo.valorRecomendado) + '</strong>',
      '<small>Estimativa: ' + moeda(calculo.valorEstimado) +
        ' · confiança ' + calculo.confianca.toLowerCase() + '</small>',
      '<small>' + calculo.comparaveisFortes + ' comparável(is) próximos em ano/KM' +
        (calculo.extrapolando ? ' · fora da faixa principal da amostra' : '') + '</small>',
    ].join('');
  }

  function montarAvaliador(painel) {
    if (painel.querySelector('.cerol-avaliador')) return;

    const avaliador = document.createElement('section');
    avaliador.className = 'cerol-avaliador';
    avaliador.innerHTML = [
      '<div class="cerol-avaliador-titulo"><span>Avaliar meu carro</span>' +
        infoCampo('Preencha o ano e a quilometragem do carro que você quer anunciar. A extensão compara com os anúncios desta busca e estima um valor de anúncio específico para ele.') +
      '</div>',
      '<div class="cerol-avaliador-campos">',
      '<label>Ano<input class="cerol-avaliador-ano" inputmode="numeric" maxlength="4" placeholder="Ex.: 2025"></label>',
      '<label>Quilometragem<input class="cerol-avaliador-km" inputmode="numeric" placeholder="Ex.: 8.500"></label>',
      '</div>',
      '<button type="button" class="cerol-avaliador-btn">Calcular valor</button>',
      '<div class="cerol-avaliador-resultado"><span>Informe ano e KM para estimar o valor do seu carro.</span></div>',
    ].join('');

    const conteudo = painel.querySelector('.cerol-mercado-conteudo');
    painel.insertBefore(avaliador, conteudo);

    const inputAno = avaliador.querySelector('.cerol-avaliador-ano');
    const inputKm = avaliador.querySelector('.cerol-avaliador-km');
    const botao = avaliador.querySelector('.cerol-avaliador-btn');

    const calcular = () => {
      const ano = limiteNumerico(inputAno.value);
      const km = limiteNumerico(inputKm.value);
      const anoAtual = new Date().getFullYear();

      if (!ano || ano < 1950 || ano > anoAtual + 1 || km === null || km < 0 || km > 1000000) {
        const resultado = avaliador.querySelector('.cerol-avaliador-resultado');
        resultado.className = 'cerol-avaliador-resultado aviso';
        resultado.innerHTML = '<span>Preencha um ano e uma quilometragem válidos.</span>';
        return;
      }

      avaliacaoManual = { ano, km, ativa: true };
      atualizarResultadoAvaliador(painel, calcularMercado());
    };

    botao.addEventListener('click', calcular);
    [inputAno, inputKm].forEach((input) => {
      input.addEventListener('keydown', (evento) => {
        if (evento.key === 'Enter') calcular();
      });
    });
  }

  function alternarPainelMercado(aberto = !painelMercadoAberto) {
    painelMercadoAberto = aberto;
    const painel = document.getElementById('cerol-mercado-painel');
    const fab = document.getElementById('cerol-mercado-fab');

    if (painel) painel.classList.toggle('cerol-mercado-aberto', aberto);
    if (fab) {
      fab.classList.toggle('ativo', aberto);
      fab.setAttribute('aria-expanded', String(aberto));
      fab.setAttribute('title', aberto ? 'Fechar análise de mercado' : 'Abrir análise de mercado');
    }
  }

  function montarAtalhoFlutuante() {
    let fab = document.getElementById('cerol-mercado-fab');
    if (fab) return fab;

    fab = document.createElement('button');
    fab.id = 'cerol-mercado-fab';
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Abrir análise de mercado');
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('title', 'Abrir análise de mercado');
    fab.innerHTML = [
      '<svg viewBox="0 0 24 24" aria-hidden="true">',
      '<path d="M4 19V10M10 19V5M16 19v-7M22 19H2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      '</svg>',
    ].join('');
    document.body.appendChild(fab);

    const limitar = (x, y) => {
      const largura = 52;
      const margem = 8;
      return {
        x: Math.max(margem, Math.min(window.innerWidth - largura - margem, x)),
        y: Math.max(margem, Math.min(window.innerHeight - largura - margem, y)),
      };
    };

    const aplicarPosicao = (x, y) => {
      const pos = limitar(x, y);
      fab.style.left = pos.x + 'px';
      fab.style.top = pos.y + 'px';
      fab.style.right = 'auto';
      fab.style.bottom = 'auto';
      return pos;
    };

    chrome.storage.local.get(['cerolMercadoFabPos'], ({ cerolMercadoFabPos }) => {
      if (cerolMercadoFabPos &&
          Number.isFinite(cerolMercadoFabPos.x) &&
          Number.isFinite(cerolMercadoFabPos.y)) {
        aplicarPosicao(cerolMercadoFabPos.x, cerolMercadoFabPos.y);
      }
    });

    let arraste = null;
    fab.addEventListener('pointerdown', (evento) => {
      if (evento.button !== 0) return;
      const rect = fab.getBoundingClientRect();
      arraste = {
        inicioX: evento.clientX,
        inicioY: evento.clientY,
        origemX: rect.left,
        origemY: rect.top,
        moveu: false,
      };
      fab.setPointerCapture?.(evento.pointerId);
    });

    fab.addEventListener('pointermove', (evento) => {
      if (!arraste) return;
      const dx = evento.clientX - arraste.inicioX;
      const dy = evento.clientY - arraste.inicioY;
      if (Math.abs(dx) + Math.abs(dy) > 5) arraste.moveu = true;
      if (!arraste.moveu) return;
      evento.preventDefault();
      aplicarPosicao(arraste.origemX + dx, arraste.origemY + dy);
    });

    fab.addEventListener('pointerup', (evento) => {
      if (!arraste) return;
      const moveu = arraste.moveu;
      arraste = null;

      if (moveu) {
        const rect = fab.getBoundingClientRect();
        const pos = limitar(rect.left, rect.top);
        chrome.storage.local.set({ cerolMercadoFabPos: pos });
        fab.dataset.arrastou = '1';
        setTimeout(() => delete fab.dataset.arrastou, 0);
      }
      fab.releasePointerCapture?.(evento.pointerId);
    });

    fab.addEventListener('click', () => {
      if (fab.dataset.arrastou === '1') return;
      alternarPainelMercado();
    });

    window.addEventListener('resize', () => {
      const rect = fab.getBoundingClientRect();
      if (fab.style.left) aplicarPosicao(rect.left, rect.top);
    });

    return fab;
  }

  function garantirPainel() {
    let painel = document.getElementById('cerol-mercado-painel');
    if (painel) {
      montarAvaliador(painel);
      montarAtalhoFlutuante();
      return painel;
    }

    painel = document.createElement('aside');
    painel.id = 'cerol-mercado-painel';
    painel.innerHTML = [
      '<div class="cerol-mercado-cabecalho">',
      '<div class="cerol-mercado-marca"><img src="' + chrome.runtime.getURL('icons/logo-cerol-branca.svg') + '" alt="Cerol"><span>Mercado</span></div>',
      '<button type="button" class="cerol-mercado-fechar" aria-label="Fechar painel">×</button>',
      '</div>',
      '<div class="cerol-mercado-conteudo">Lendo anúncios…</div>',
    ].join('');
    document.body.appendChild(painel);

    painel.querySelector('.cerol-mercado-fechar')?.addEventListener('click', () => {
      alternarPainelMercado(false);
    });

    montarAvaliador(painel);
    montarAtalhoFlutuante();
    alternarPainelMercado(false);
    return painel;
  }

  function classificarCards(analise) {
    document.querySelectorAll('.cerol-mercado-selo').forEach((el) => el.remove());
    if (!analise.pronto || !analise.mercadoAjustado) return;
    const referencia = analise.mercadoAjustado;

    const cardsMarcados = new Set();
    analise.todos.forEach((item) => {
      if (!item.card?.isConnected || cardsMarcados.has(item.card)) return;
      cardsMarcados.add(item.card);

      const diferenca = (item.preco - referencia) / referencia;
      let rotulo = 'Na média';
      let classe = 'medio';
      if (diferenca <= -0.07) { rotulo = 'Abaixo do mercado'; classe = 'abaixo'; }
      else if (diferenca >= 0.07) { rotulo = 'Acima do mercado'; classe = 'acima'; }

      item.card.querySelectorAll(':scope > .cerol-mercado-selo').forEach((el) => el.remove());
      if (getComputedStyle(item.card).position === 'static') item.card.style.position = 'relative';
      const selo = document.createElement('div');
      selo.className = 'cerol-mercado-selo ' + classe;
      selo.textContent = rotulo;
      item.card.appendChild(selo);
    });
  }
  function renderizarMercado() {
    if (observerBusca) observerBusca.disconnect();
    const painel = garantirPainel();
    const conteudo = painel.querySelector('.cerol-mercado-conteudo');
    const analise = calcularMercado();

    if (!analise.pronto) {
      conteudo.innerHTML = '<strong>' + analise.todos.length + ' anúncios lidos</strong><span>Carregue pelo menos 3 anúncios válidos para calcular o mercado.</span>';
      atualizarResultadoAvaliador(painel, analise);
      if (observerBusca) observerBusca.observe(document.body, { childList: true, subtree: true });
      return;
    }

    const nome = [criterioAtual?.marca, criterioAtual?.modelo, criterioAtual?.versao].filter(Boolean).join(' ');
    const alvoKm = analise.alvo.kmAlvo;
    conteudo.innerHTML = [
      nome ? '<div class="cerol-mercado-carro">' + nome + '</div>' : '',
      '<div class="cerol-mercado-principal"><div class="cerol-mercado-label">Mercado ajustado ' +
        infoCampo('Estimativa principal. Remove preços muito fora da curva e dá mais peso a carros com ano, versão e quilometragem semelhantes.') +
        '</div><strong>' + moeda(analise.mercadoAjustado) + '</strong></div>',
      '<div class="cerol-mercado-grid">',
      '<div class="cerol-mercado-card"><div class="cerol-mercado-label">Média bruta ' +
        infoCampo('Soma o preço de todos os anúncios encontrados e divide pela quantidade. Pode ser distorcida por anúncios muito caros ou baratos.') +
        '</div><strong>' + moeda(analise.mediaBruta) + '</strong></div>',
      '<div class="cerol-mercado-card"><div class="cerol-mercado-label">Mediana ' +
        infoCampo('Preço central da amostra após ordenar os anúncios. É menos sensível a valores extremos do que a média.') +
        '</div><strong>' + moeda(analise.medianaPreco) + '</strong></div>',
      '<div class="cerol-mercado-card"><div class="cerol-mercado-label">Anúncios ' +
        infoCampo('Quantidade de anúncios válidos usados no cálculo depois da remoção dos preços fora da curva.') +
        '</div><strong>' + analise.validos.length + '</strong></div>',
      '<div class="cerol-mercado-card"><div class="cerol-mercado-label">Confiança ' +
        infoCampo('Indica a qualidade da amostra. Considera principalmente a quantidade de comparáveis e quantos tiveram a quilometragem reconhecida.') +
        '</div><strong>' + analise.confianca + '</strong></div>',
      '</div>',
      analise.faixasKm ? [
        '<div class="cerol-mercado-faixas-titulo"><span>Mercado por quilometragem</span>' +
          infoCampo('A extensão ordena os anúncios por KM, testa vários pontos de corte e escolhe automaticamente aquele que melhor separa dois níveis de preço. Não existe um limite fixo de quilometragem.') +
        '</div>',
        '<div class="cerol-mercado-faixas">',
        '<div class="cerol-mercado-faixa"><span>Até ' + numero(analise.faixasKm.corte) + ' km</span><strong>' +
          moeda(analise.faixasKm.baixa.media) + '</strong><small>' + analise.faixasKm.baixa.quantidade + ' anúncio(s)</small></div>',
        '<div class="cerol-mercado-faixa"><span>Acima de ' + numero(analise.faixasKm.corte) + ' km</span><strong>' +
          moeda(analise.faixasKm.alta.media) + '</strong><small>' + analise.faixasKm.alta.quantidade + ' anúncio(s)</small></div>',
        '</div>',
        '<div class="cerol-mercado-quebra">Ponto de quebra detectado automaticamente · separação ' +
          analise.faixasKm.forca.toLowerCase() + '</div>',
      ].join('') : '',
      '<div class="cerol-mercado-meta"><span>KM alvo ' +
        infoCampo('Quilometragem usada como referência para ponderar os preços. Vem da faixa configurada; sem faixa, usa a mediana das KMs encontradas.') +
        ': <strong>' + numero(alvoKm) + '</strong></span><span>KM mediana ' +
        infoCampo('Quilometragem central dos anúncios válidos. Metade da amostra está abaixo e metade acima deste valor.') +
        ': <strong>' + numero(analise.kmMediana) + '</strong></span></div>',
      '<div class="cerol-mercado-nota cerol-mercado-nota-info">KM lida ' +
        infoCampo('Mostra em quantos anúncios válidos a extensão conseguiu identificar a quilometragem. Quanto maior a cobertura, melhor a análise por KM.') +
        ': ' + analise.kmsLidos + '/' + analise.validos.length + ' anúncios usados.</div>',
      analise.removidos ? '<div class="cerol-mercado-nota">' + analise.removidos + ' anúncio(s) fora da curva ignorado(s) no cálculo ajustado.</div>' : '',
      '<div class="cerol-mercado-nota">O valor ajustado dá mais peso a ano, versão e quilometragem semelhantes.</div>',
    ].join('');

    atualizarResultadoAvaliador(painel, analise);
    classificarCards(analise);
    if (observerBusca) observerBusca.observe(document.body, { childList: true, subtree: true });
  }
  function agendarAtualizacaoMercado() {
    clearTimeout(timerAtualizacao);
    timerAtualizacao = setTimeout(renderizarMercado, 220);
  }

  function processarCards(criterios) {
    if (location.href !== ultimaUrlProcessada) {
      ultimaUrlProcessada = location.href;
      criterioAtual = criterioDaPagina(criterios);
      OBSERVACOES.clear();
      document.querySelectorAll('.cerol-mercado-selo').forEach((el) => el.remove());
    }

    const anchors = anchorsValidos();
    anchors.forEach((anchor) => {
      const card = acharContainerDoCard(anchor);
      const texto = textoCompletoDoElemento(card);
      capturarObservacao(anchor, card);

      if (!anchor.hasAttribute(PROCESSADO)) {
        anchor.setAttribute(PROCESSADO, '1');
        const combina = criterios.some((c) => bateComCriterio(texto, c));
        if (combina) destacar(card);
      }
    });
    agendarAtualizacaoMercado();
  }

  function ehPaginaDeBusca() {
    if (!location.hostname.endsWith('olx.com.br')) return true;
    if (location.hostname === 'chat.olx.com.br') return false;
    return !/(?:\/d\/|-id-\d{7,}|-\d{7,}\/?$)/i.test(location.pathname);
  }

  function iniciar() {
    if (!ehPaginaDeBusca()) return;
    chrome.storage.local.get(['config'], ({ config }) => {
      const criterios = (config && config.criterios) || [];
      criterioAtual = criterioDaPagina(criterios);
      processarCards(criterios);

      observerBusca = new MutationObserver(() => processarCards(criterios));
      observerBusca.observe(document.body, { childList: true, subtree: true });
    });
  }

  iniciar();
})();
