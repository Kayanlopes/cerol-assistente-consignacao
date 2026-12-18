const TEMPLATE_PADRAO =
  'Olá! Tudo bem? Aqui é a {{remetente}} da Cerol Car 🚗\n\n' +
  'Vi seu anúncio do {{marca}} {{modelo}} {{ano}} e queria saber se você teria interesse em consignar o carro ' +
  'com a gente — cuidamos de toda a divulgação e negociação, sem custo pra você vender.\n\n' +
  'Posso te passar mais detalhes?';

const TEMPLATE_FORMULARIO_PADRAO =
  'Olá! Sou a {{remetente}} da Cerol Car. Tenho interesse no seu {{marca}} {{modelo}} {{ano}} e trabalho com ' +
  'consignação — cuidamos da divulgação e da venda pra você, sem custo. Podemos conversar? ' +
  'Meu WhatsApp: {{telefoneContato}}';

const TEMPLATE_OLX_PADRAO =
  'Olá! Tudo bem? Vi seu {{marca}} {{modelo}} {{ano}} anunciado na OLX. Ele ainda está disponível?';

const TEMPLATE_MARKETPLACE_PADRAO =
  'Olá! Tudo bem? Vi seu {{marca}} {{modelo}} {{ano}} anunciado no Facebook Marketplace. Ele ainda está disponível?';

const TEMPLATE_REATIVACAO_FACEBOOK_PADRAO =
  'Olá! Tudo bem? Ainda tem interesse em conversar sobre o {{veiculo}}? Se quiser, posso te explicar como funciona a consignação na Cerol Car.';

const TEMPLATE_OLX_ANTERIOR =
  'Olá! Tudo bem? Aqui é {{remetente}}, da Cerol Car.\n\n' +
  'Vi seu anúncio do {{marca}} {{modelo}} {{ano}} e queria saber se você já considerou vender o veículo por consignação. ' +
  'A gente cuida da divulgação, do atendimento e da negociação, sem custo para você.\n\n' +
  'Posso te explicar rapidinho como funciona?';

const TEMPLATE_OLX_INTERMEDIARIO =
  'Olá! Tudo bem? Aqui é {{remetente}}, da Cerol Car.\n\n' +
  'Vi seu {{marca}} {{modelo}} {{ano}} anunciado na OLX. Trabalhamos com consignação e cuidamos da divulgação, ' +
  'do atendimento e da negociação do veículo.\n\n' +
  'Você teria interesse em entender como funciona?';

const TEMPLATE_OLX_COMERCIAL =
  'Olá! Tudo bem? Aqui é {{remetente}}, da Cerol Car.\n\n' +
  'Vi seu {{marca}} {{modelo}} {{ano}} anunciado na OLX e acredito que ele possa ter um bom perfil para trabalharmos ' +
  'em consignação. Nesse modelo, nossa equipe cuida da divulgação, do atendimento aos interessados e da negociação do veículo.\n\n' +
  'Posso te explicar como funcionaria para o seu carro?';

const COMBUSTIVEIS = ['', 'Gasolina', 'Álcool', 'Flex', 'Diesel', 'Híbrido', 'Elétrico', 'GNV'];

function opcoesSelect(valores, atual, rotuloVazio) {
  return valores
    .map((v) => {
      const rotulo = v === '' ? rotuloVazio : v;
      const sel = v === (atual || '') ? ' selected' : '';
      return `<option value="${v}"${sel}>${rotulo}</option>`;
    })
    .join('');
}

function cardCriterio(criterio = {}) {
  const card = document.createElement('div');
  card.className = 'criterio-card';
  const motos = criterio.tipoVeiculo === 'motos';
  card.innerHTML = `
    <div class="criterio-grid">
      <div class="campo"><label>Marca</label><input type="text" class="c-marca" value="${criterio.marca ?? ''}" placeholder="AUDI" /></div>
      <div class="campo"><label>Modelo</label><input type="text" class="c-modelo" value="${criterio.modelo ?? ''}" placeholder="Q3" /></div>
      <div class="campo"><label>Versão</label><input type="text" class="c-versao" value="${criterio.versao ?? ''}" placeholder="Performance Black" /></div>
      <div class="campo"><label>Combustível</label><select class="c-combustivel">${opcoesSelect(COMBUSTIVEIS, criterio.combustivel, 'Qualquer')}</select></div>
      <div class="campo"><label>Estado/UF</label><input type="text" class="c-estado" value="${criterio.estado ?? ''}" placeholder="SC" /></div>
      <div class="campo"><label>Cidade</label><input type="text" class="c-cidade" value="${criterio.cidade ?? ''}" placeholder="Florianópolis" /></div>
      <div class="campo"><label>Tipo</label>
        <select class="c-tipo">
          <option value="carros"${motos ? '' : ' selected'}>Carro</option>
          <option value="motos"${motos ? ' selected' : ''}>Moto</option>
        </select>
      </div>
      <div class="campo"><label>Ano mín.</label><input type="text" class="c-ano-min" value="${criterio.anoMin ?? ''}" placeholder="2018" /></div>
      <div class="campo"><label>Ano máx.</label><input type="text" class="c-ano-max" value="${criterio.anoMax ?? ''}" placeholder="2024" /></div>
      <div class="campo campo-check"><input type="checkbox" class="c-particular" id="pf-${Math.random().toString(36).slice(2)}"${criterio.soParticular === false ? '' : ' checked'} /><label>Só particular</label></div>
      <div class="campo"><label>Preço mín.</label><input type="text" class="c-preco-min" value="${criterio.precoMin ?? ''}" placeholder="80000" /></div>
      <div class="campo"><label>Preço máx.</label><input type="text" class="c-preco-max" value="${criterio.precoMax ?? ''}" placeholder="180000" /></div>
      <div class="campo"><label>Quilometragem mín.</label><input type="text" inputmode="numeric" class="c-km-min" value="${criterio.kmMin ?? ''}" placeholder="0" /></div>
      <div class="campo"><label>Quilometragem máx.</label><input type="text" inputmode="numeric" class="c-km-max" value="${criterio.kmMax ?? ''}" placeholder="80000" /></div>
    </div>
    <div class="acoes-criterio">
      <button type="button" class="abrir abrir-webmotors">🔍 Webmotors</button>
      <button type="button" class="abrir abrir-olx">🔍 OLX</button>
      <button type="button" class="remover">Remover</button>
    </div>
  `;
  const checkPf = card.querySelector('.c-particular');
  const labelPf = checkPf.nextElementSibling;
  labelPf.setAttribute('for', checkPf.id);

  card.querySelector('.remover').addEventListener('click', () => card.remove());
  card.querySelector('.abrir-webmotors').addEventListener('click', () => {
    const url = CerolConsignacao.montarUrlBusca(lerCriterioDoCard(card));
    window.open(url, '_blank', 'noopener');
  });
  card.querySelector('.abrir-olx').addEventListener('click', () => {
    const url = CerolConsignacao.montarUrlBuscaOlx(lerCriterioDoCard(card));
    window.open(url, '_blank', 'noopener');
  });
  return card;
}

function lerCriterioDoCard(card) {
  return {
    marca: card.querySelector('.c-marca').value.trim(),
    modelo: card.querySelector('.c-modelo').value.trim(),
    versao: card.querySelector('.c-versao').value.trim(),
    estado: card.querySelector('.c-estado').value.trim(),
    cidade: card.querySelector('.c-cidade').value.trim(),
    anoMin: card.querySelector('.c-ano-min').value.trim(),
    anoMax: card.querySelector('.c-ano-max').value.trim(),
    precoMin: card.querySelector('.c-preco-min').value.trim(),
    precoMax: card.querySelector('.c-preco-max').value.trim(),
    kmMin: card.querySelector('.c-km-min').value.trim(),
    kmMax: card.querySelector('.c-km-max').value.trim(),
    combustivel: card.querySelector('.c-combustivel').value,
    tipoVeiculo: card.querySelector('.c-tipo').value,
    soParticular: card.querySelector('.c-particular').checked,
  };
}

function lerCriteriosDaTela() {
  return Array.from(document.querySelectorAll('#lista-criterios .criterio-card'))
    .map(lerCriterioDoCard)
    .filter((c) => c.marca || c.modelo || c.versao || c.estado || c.kmMin || c.kmMax);
}

async function carregar() {
  const { config } = await chrome.storage.local.get(['config']);
  const cfg = config || {};

  document.getElementById('nome-usuario').value = cfg.nomeUsuario || '';
  const { integracaoConsignacao } = await chrome.storage.local.get(['integracaoConsignacao']);
  const conectado = Boolean(integracaoConsignacao?.usuarioId && integracaoConsignacao.ambiente === 'producao');
  document.getElementById('desvincular-central').disabled = !integracaoConsignacao?.usuarioId;
  document.getElementById('nome-usuario').readOnly = conectado;
  const estadoCentral = document.getElementById('estado-central');
  estadoCentral.dataset.status = conectado ? 'processando' : 'desconectado';
  estadoCentral.textContent = conectado
    ? 'Verificando sua conexão com a Central…'
    : integracaoConsignacao?.usuarioId
      ? 'Conexão antiga de homologação. Desconecte e vincule uma chave de Produção.'
      : 'Não conectado. Conecte sua conta para sincronizar os anúncios e registros.';

  document.getElementById('email-contato').value = cfg.emailContato || '';
  document.getElementById('telefone-contato').value = cfg.telefoneContato || '';
  document.getElementById('mensagem-template').value = cfg.mensagemTemplate || TEMPLATE_PADRAO;
  document.getElementById('mensagem-olx').value =
    !cfg.mensagemOlx || [TEMPLATE_OLX_ANTERIOR, TEMPLATE_OLX_INTERMEDIARIO, TEMPLATE_OLX_COMERCIAL].includes(cfg.mensagemOlx)
      ? TEMPLATE_OLX_PADRAO
      : cfg.mensagemOlx;
  document.getElementById('mensagem-marketplace').value = cfg.mensagemMarketplace || TEMPLATE_MARKETPLACE_PADRAO;
  document.getElementById('mensagem-reativacao-facebook').value = cfg.mensagemReativacaoFacebook || TEMPLATE_REATIVACAO_FACEBOOK_PADRAO;
  document.getElementById('mensagem-formulario').value = cfg.mensagemFormulario || TEMPLATE_FORMULARIO_PADRAO;

  const lista = document.getElementById('lista-criterios');
  lista.innerHTML = '';
  const criterios = cfg.criterios && cfg.criterios.length ? cfg.criterios : [{}];
  criterios.forEach((c) => lista.appendChild(cardCriterio(c)));

  if (conectado) {
    try {
      const resposta = await chrome.runtime.sendMessage({ tipo: 'VERIFICAR_IDENTIDADE' });
      if (resposta?.status !== 'conectado') throw new Error(resposta?.message || 'Vínculo não confirmado pelo painel.');
      estadoCentral.dataset.status = 'conectado';
      estadoCentral.textContent = 'Conectado como ' + resposta.nome + ' · chave válida até ' +
        new Date(resposta.expiraEm).toLocaleDateString('pt-BR') +
        '. Comunicação confirmada com o painel.';
    } catch (erro) {
      estadoCentral.dataset.status = 'erro';
      estadoCentral.textContent = erro?.message || 'Não foi possível verificar sua conexão.';
    }
  }
}

document.getElementById('btn-voltar').addEventListener('click', () => {
  location.href = 'lista.html';
});

document.getElementById('btn-add-criterio').addEventListener('click', () => {
  document.getElementById('lista-criterios').appendChild(cardCriterio());
});

document.getElementById('btn-salvar').addEventListener('click', async () => {
  const config = {
    nomeUsuario: document.getElementById('nome-usuario').value.trim(),
    emailContato: document.getElementById('email-contato').value.trim(),
    telefoneContato: document.getElementById('telefone-contato').value.trim(),
    mensagemTemplate: document.getElementById('mensagem-template').value.trim() || TEMPLATE_PADRAO,
    mensagemOlx: document.getElementById('mensagem-olx').value.trim() || TEMPLATE_OLX_PADRAO,
    mensagemMarketplace: document.getElementById('mensagem-marketplace').value.trim() || TEMPLATE_MARKETPLACE_PADRAO,
    mensagemReativacaoFacebook: document.getElementById('mensagem-reativacao-facebook').value.trim() || TEMPLATE_REATIVACAO_FACEBOOK_PADRAO,
    mensagemFormulario: document.getElementById('mensagem-formulario').value.trim() || TEMPLATE_FORMULARIO_PADRAO,
    criterios: lerCriteriosDaTela(),
  };
  const { integracaoConsignacao } = await chrome.storage.local.get(['integracaoConsignacao']);
  if (integracaoConsignacao?.usuarioId) config.nomeUsuario = integracaoConsignacao.nome;
  await chrome.storage.local.set({ config });
  const statusEl = document.getElementById('status-salvo');
  statusEl.textContent = 'Salvo ✓';
  setTimeout(() => (statusEl.textContent = ''), 2000);
});

carregar();

document.getElementById('mostrar-chave-central').addEventListener('click', () => {
  const campo = document.getElementById('chave-central');
  const botao = document.getElementById('mostrar-chave-central');
  const mostrar = campo.type === 'password';
  campo.type = mostrar ? 'text' : 'password';
  botao.textContent = mostrar ? 'Ocultar' : 'Mostrar';
  botao.setAttribute('aria-label', mostrar ? 'Ocultar chave' : 'Mostrar chave');
  botao.setAttribute('aria-pressed', String(mostrar));
});

document.getElementById('vincular-central').addEventListener('click', async () => {
  const botao = document.getElementById('vincular-central');
  const estado = document.getElementById('estado-central');
  const token = document.getElementById('chave-central').value.trim();
  botao.disabled = true;
  estado.dataset.status = 'processando';
  estado.textContent = 'Verificando sua chave com o painel…';
  try {
    const resposta = await chrome.runtime.sendMessage({ tipo: 'VINCULAR_IDENTIDADE',
      payload: { token, ambiente: 'producao' } });
    if (resposta?.status !== 'conectado') throw new Error(resposta?.message || 'Conexão recusada');
    document.getElementById('chave-central').value = '';
    await carregar();
  } catch (erro) {
    estado.dataset.status = 'erro';
    estado.textContent = erro?.message || 'Não foi possível conectar.';
  } finally {
    botao.disabled = false;
  }
});

document.getElementById('desvincular-central').addEventListener('click', async () => {
  const resposta = await chrome.runtime.sendMessage({ tipo: 'DESVINCULAR_IDENTIDADE' });
  if (resposta?.status === 'ok') await carregar();
});
