// Roda em páginas de anúncio individual do Webmotors (https://www.webmotors.com.br/comprar/...).
// Lê os dados já visíveis na tela (nunca faz requisição própria) e injeta o painel de captura.

(function () {
  // Impede que o Webmotors mantenha dados e mensagem padrão no formulário antes
  // de a usuária solicitar explicitamente o preenchimento pela extensão.
  let preenchimentoSolicitado = false;

  // Após recarregar a extensão, scripts em abas antigas perdem o contexto e qualquer
  // chamada a chrome.* lança "Extension context invalidated". Checamos antes de usar.
  function extensaoViva() {
    try {
      return !!(chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  }

  function extrairDados() {
    const linhas = CerolConsignacao.lerLinhasDeTexto();

    const cidadeEstado = CerolConsignacao.valorApos(linhas, 'Cidade') || '';
    const [cidade, estado] = cidadeEstado.split(' - ').map((s) => (s || '').trim());

    const anoTexto = CerolConsignacao.valorApos(linhas, 'Ano') || '';
    const [anoFabricacao, anoModelo] = anoTexto.split('/').map((s) => (s || '').trim());

    const kmTexto = CerolConsignacao.valorApos(linhas, 'KM');
    const precoTexto = CerolConsignacao.valorApos(linhas, 'Valor anunciado');

    // Título: normalmente as duas primeiras linhas do document.title, ex. "AUDI Q3 1.4 TFSI... | Webmotors"
    const tituloBruto = document.title.split('|')[0].trim();
    const partesTitulo = tituloBruto.split(' ');
    const marca = partesTitulo[0] || '';
    const modelo = partesTitulo[1] || '';

    // Seção "Sobre o vendedor": nome vem na linha seguinte, cidade/estado do vendedor na próxima.
    const idxVendedor = linhas.findIndex((l) => l === 'Sobre o vendedor');
    let vendedorNome = null;
    let vendedorTipo = null;
    let telefone = null;
    if (idxVendedor !== -1) {
      vendedorNome = linhas[idxVendedor + 1] || null;
      const janelaVendedor = linhas.slice(idxVendedor, idxVendedor + 20).join(' | ');
      vendedorTipo = /Loja (aberta|fechada)/i.test(janelaVendedor) ? 'PJ' : null;
    }
    telefone = CerolConsignacao.encontrarTelefone(linhas, idxVendedor, 25);

    return {
      plataforma: 'Webmotors',
      id: CerolConsignacao.idDoAnuncio(location.href),
      url: location.href,
      titulo: tituloBruto,
      marca,
      modelo,
      anoFabricacao: anoFabricacao || null,
      anoModelo: anoModelo || null,
      km: CerolConsignacao.parseKm(kmTexto),
      preco: CerolConsignacao.parsePreco(precoTexto),
      cidade: cidade || null,
      estado: estado || null,
      vendedorNome,
      vendedorTipo, // 'PJ' quando detectamos, null quando não deu pra confirmar (provável PF)
      telefone,
    };
  }

  /**
   * Liga o botão de mover (arrastar o painel) e o de fixar (memorizar a posição
   * entre anúncios). A posição fica em chrome.storage.local sob 'painelPos'.
   */
  function configurarMoverEFixar(painel, btnMover, btnFixar) {
    let fixado = false;

    // aplica posição salva ao abrir, se estiver fixada
    if (extensaoViva()) {
      chrome.storage.local.get(['painelPos'], ({ painelPos }) => {
        if (painelPos && painelPos.fixado) {
          aplicarPosicao(painel, painelPos.left, painelPos.top);
          fixado = true;
          btnFixar.classList.add('ativo');
        }
      });
    }

    // arrastar pelo botão de mover
    btnMover.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const rect = painel.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;

      function mover(ev) {
        const left = Math.max(0, Math.min(window.innerWidth - rect.width, ev.clientX - offsetX));
        const top = Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - offsetY));
        aplicarPosicao(painel, left, top);
      }
      function soltar() {
        document.removeEventListener('pointermove', mover);
        document.removeEventListener('pointerup', soltar);
        if (fixado) salvarPosicao(painel, true);
      }
      document.addEventListener('pointermove', mover);
      document.addEventListener('pointerup', soltar);
    });

    // fixar / desafixar
    btnFixar.addEventListener('click', () => {
      fixado = !fixado;
      btnFixar.classList.toggle('ativo', fixado);
      btnFixar.title = fixado ? 'Posição fixada — clique para soltar' : 'Fixar o painel nesta posição';
      salvarPosicao(painel, fixado);
    });
  }

  function aplicarPosicao(painel, left, top) {
    painel.style.left = `${left}px`;
    painel.style.top = `${top}px`;
    painel.style.right = 'auto';
    painel.style.bottom = 'auto';
  }

  function salvarPosicao(painel, fixado) {
    if (!extensaoViva()) return;
    const rect = painel.getBoundingClientRect();
    chrome.storage.local.set({ painelPos: { left: rect.left, top: rect.top, fixado } });
  }

  function montarPainel() {
    if (document.getElementById('cerol-consignacao-painel')) return;

    const painel = document.createElement('div');
    painel.id = 'cerol-consignacao-painel';
    painel.innerHTML = `
      <div class="cerol-header">
        <h3>Cerol Car · Consignação</h3>
        <div class="cerol-tools">
          <button class="cerol-btn-mover" type="button" title="Arraste para mover o painel">${CEROL_ICONS.move}</button>
          <button class="cerol-btn-fixar" type="button" title="Fixar o painel nesta posição">${CEROL_ICONS.pin}</button>
        </div>
      </div>
      <div class="cerol-resumo">Confira os dados antes de salvar.</div>
      <button class="cerol-btn-telefone" type="button">${CEROL_ICONS.phone}<span>Ir pro telefone</span></button>
      <button class="cerol-btn-salvar" type="button">${CEROL_ICONS.bookmark}<span>Salvar para consignação</span></button>
      <button class="cerol-btn-whatsapp" type="button" disabled>${CEROL_ICONS.whatsapp}<span>Enviar WhatsApp</span></button>
      <button class="cerol-btn-formulario" type="button">${CEROL_ICONS.userPen}<span>Preencher contato do anúncio</span></button>
      <div class="cerol-aviso"></div>
    `;
    document.body.appendChild(painel);

    const resumoEl = painel.querySelector('.cerol-resumo');
    const btnMover = painel.querySelector('.cerol-btn-mover');
    const btnFixar = painel.querySelector('.cerol-btn-fixar');
    const btnTelefone = painel.querySelector('.cerol-btn-telefone');
    const btnSalvar = painel.querySelector('.cerol-btn-salvar');
    const btnWhats = painel.querySelector('.cerol-btn-whatsapp');
    const btnFormulario = painel.querySelector('.cerol-btn-formulario');
    const avisoEl = painel.querySelector('.cerol-aviso');

    configurarMoverEFixar(painel, btnMover, btnFixar);

    btnTelefone.addEventListener('click', () => rolarParaVendedor());

    btnFormulario.addEventListener('click', () => {
      preenchimentoSolicitado = true;
      ultimosDados = atualizarResumo();
      if (!extensaoViva()) return CerolConsignacao.mostrarToast('Recarregue a página (F5) e tente de novo.', 'duplicado');
      chrome.storage.local.get(['config'], ({ config }) => preencherFormulario(ultimosDados, config));
    });

    function atualizarResumo() {
      const dados = extrairDados();
      resumoEl.textContent = `${dados.marca} ${dados.modelo} · ${dados.anoModelo || '?'} · ${
        dados.vendedorTipo === 'PJ' ? 'Loja' : 'Particular (?)'
      }`;
      if (dados.telefone) {
        btnWhats.disabled = false;
        avisoEl.textContent = `Telefone encontrado: ${dados.telefone}`;
      } else {
        btnWhats.disabled = true;
        avisoEl.textContent =
          'Sem telefone capturado ainda. Se for anúncio de loja, clique em "Ver telefone" na página e depois em Salvar de novo.';
      }
      return dados;
    }

    let ultimosDados = atualizarResumo();

    // O formulário é hidratado pelo React e pode ganhar os valores padrão alguns
    // instantes depois do carregamento. Limpamos durante a estabilização da página,
    // mas paramos definitivamente assim que o botão da extensão for usado.
    limparFormularioInicial();
    let tentativasLimpeza = 0;
    const timerLimpeza = setInterval(() => {
      tentativasLimpeza += 1;
      if (preenchimentoSolicitado || !extensaoViva() || tentativasLimpeza > 20) {
        clearInterval(timerLimpeza);
        return;
      }
      limparFormularioInicial();
    }, 750);

    // Depois que a consignadora clica em "Ver telefone" na página, o número aparece no DOM.
    // Reverificamos a cada 1,5s por ~30s pra ativar o botão de WhatsApp sozinho quando isso acontecer.
    let tentativasTel = 0;
    const timerTel = setInterval(() => {
      tentativasTel += 1;
      if (!extensaoViva()) return clearInterval(timerTel);
      ultimosDados = atualizarResumo();
      if (ultimosDados.telefone || tentativasTel > 20) clearInterval(timerTel);
    }, 1500);

    btnSalvar.addEventListener('click', () => {
      ultimosDados = atualizarResumo();
      if (!extensaoViva()) return CerolConsignacao.mostrarToast('Recarregue a página (F5) e tente de novo.', 'duplicado');
      chrome.storage.local.get(['config'], ({ config }) => {
        const capturadoPor = (config && config.nomeUsuario) || '';
        const payload = {
          ...ultimosDados,
          capturadoPor,
          capturadoEm: new Date().toISOString(),
        };
        chrome.runtime.sendMessage({ tipo: 'SALVAR_ANUNCIO', payload }, (resposta) => {
          if (!resposta) {
            CerolConsignacao.mostrarToast('Erro ao salvar — tente de novo.', 'duplicado');
            return;
          }
          if (resposta.status === 'salvo') {
            CerolConsignacao.mostrarToast('Salvo! ✓', 'novo');
          } else if (resposta.status === 'salvo_local') {
            CerolConsignacao.mostrarToast('Salvo localmente; sincronização pendente.', 'novo');
          } else if (resposta.status === 'duplicado_equipe') {
            CerolConsignacao.mostrarToast('Este anúncio já é acompanhado pela equipe.', 'duplicado');
          } else if (resposta.status === 'duplicado') {
            CerolConsignacao.mostrarToast('Esse anúncio já estava salvo.', 'duplicado');
          } else {
            CerolConsignacao.mostrarToast('Não foi possível salvar. Verifique o armazenamento.', 'duplicado');
          }
        });
      });
    });

    btnWhats.addEventListener('click', () => {
      ultimosDados = atualizarResumo();
      if (!ultimosDados.telefone) return;
      if (!extensaoViva()) return CerolConsignacao.mostrarToast('Recarregue a página (F5) e tente de novo.', 'duplicado');
      chrome.storage.local.get(['config'], ({ config }) => {
        const template =
          (config && config.mensagemTemplate) ||
          'Olá! Tudo bem? Vi seu anúncio do {{marca}} {{modelo}} {{ano}} e gostaria de conversar sobre consignação.';
        const mensagem = CerolConsignacao.preencherTemplate(template, {
          remetente: (config && config.nomeUsuario) || '',
          marca: ultimosDados.marca,
          modelo: ultimosDados.modelo,
          ano: ultimosDados.anoModelo || ultimosDados.anoFabricacao || '',
        });
        const numero = CerolConsignacao.telefoneParaWhatsApp(ultimosDados.telefone);
        const link = `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
        CerolConsignacao.registrarAberturaWhatsApp(ultimosDados, config, 'botao_webmotors');
        window.open(link, '_blank', 'noopener');
      });
    });
  }

  /**
   * Rola a página automaticamente até a seção do vendedor / botão "Ver telefone",
   * pra a consignadora já cair no ponto de revelar o telefone assim que abre o anúncio.
   */
  function rolarParaVendedor() {
    const alvo = acharElementoPorTexto('Ver telefone') || acharElementoPorTexto('Sobre o vendedor');
    if (alvo) {
      alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /**
   * Define o valor de um input/textarea de forma que o React reconheça a mudança.
   * (só setar .value não dispara o onChange do React — é preciso usar o setter nativo
   * e disparar o evento 'input' manualmente.)
   */
  function setValorReact(el, valor) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /** Limpa somente os campos de contato do anúncio; não envia nem altera o perfil da conta. */
  function limparFormularioInicial() {
    if (preenchimentoSolicitado) return;
    const mensagem = document.querySelector('textarea[name="message"]');
    const formularioContato = mensagem && mensagem.closest('form');
    if (!formularioContato) return;
    const seletores = [
      'input[name="fullName"]',
      'input[name="email"]',
      'input[name="numberPhone"]',
      'textarea[name="message"]',
    ];
    seletores.forEach((seletor) => {
      const campo = formularioContato.querySelector(seletor);
      if (campo && campo.value) setValorReact(campo, '');
    });
  }

  /**
   * Preenche o formulário "Fale com o vendedor" do anúncio com os dados de contato da loja
   * e a mensagem de consignação. NÃO envia — só preenche e rola até o formulário pra revisão.
   */
  function preencherFormulario(dados, config) {
    // O anúncio também possui um formulário de financiamento com campos de nome,
    // e-mail e telefone. Começamos pelo textarea exclusivo do contato ao vendedor
    // e limitamos todas as buscas ao mesmo <form> para nunca atingir o simulador.
    const msgArea = document.querySelector('textarea[name="message"]');
    const escopo = msgArea && msgArea.closest('form');
    if (!escopo) {
      CerolConsignacao.mostrarToast('Não achei o formulário de contato nesta página.', 'duplicado');
      return;
    }
    const nomeInput = escopo.querySelector('input[name="fullName"]');
    const emailInput = escopo.querySelector('input[name="email"]');
    const telInput = escopo.querySelector('input[name="numberPhone"]');

    const mensagem = CerolConsignacao.preencherTemplate(
      (config && config.mensagemFormulario) ||
        'Olá! Tenho interesse no seu {{marca}} {{modelo}} {{ano}} e trabalho com consignação. Podemos conversar?',
      {
        remetente: (config && config.nomeUsuario) || '',
        marca: dados.marca,
        modelo: dados.modelo,
        ano: dados.anoModelo || dados.anoFabricacao || '',
        telefoneContato: (config && config.telefoneContato) || '',
      }
    );

    if (nomeInput && config && config.nomeUsuario) setValorReact(nomeInput, config.nomeUsuario);
    if (emailInput && config && config.emailContato) setValorReact(emailInput, config.emailContato);
    if (telInput && config && config.telefoneContato) setValorReact(telInput, config.telefoneContato);
    if (msgArea) setValorReact(msgArea, mensagem);

    msgArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
    CerolConsignacao.mostrarToast('Formulário preenchido — confira e envie você mesma.', 'novo');
  }

  /** Acha o elemento mais específico (folha) cujo texto visível é exatamente `alvo`. */
  function acharElementoPorTexto(alvo) {
    const candidatos = Array.from(document.querySelectorAll('button, a, span, div, h2, h3, p'));
    // percorre de trás pra frente pra pegar o nó mais interno (o botão, não o container)
    for (let i = candidatos.length - 1; i >= 0; i--) {
      const el = candidatos[i];
      if ((el.textContent || '').replace(/\s+/g, ' ').trim() === alvo) return el;
    }
    return null;
  }

  // A página é uma SPA — o conteúdo pode terminar de renderizar um pouco depois do document_idle.
  // Tentamos montar o painel algumas vezes até achar o título preenchido.
  let tentativas = 0;
  const intervalo = setInterval(() => {
    tentativas += 1;
    if (document.title && document.title.length > 5) {
      montarPainel();
      clearInterval(intervalo);
    } else if (tentativas > 20) {
      clearInterval(intervalo);
    }
  }, 300);
})();
