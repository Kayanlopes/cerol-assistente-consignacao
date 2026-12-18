const STATUS_OPCOES = ['', 'Contatado', 'Sem resposta', 'Respondeu', 'Negociando', 'Consignado', 'Descartado'];
const STATUS_API = { '': 'novo', 'Contatado': 'contatado', 'Sem resposta': 'sem_resposta',
  'Respondeu': 'respondeu', 'Negociando': 'negociando', 'Consignado': 'consignado', 'Descartado': 'descartado' };
const STATUS_EXTENSAO = Object.fromEntries(Object.entries(STATUS_API).map(([nome, valor]) => [valor, nome]));
let registrosEquipe = [];
let sincronizacaoEquipe = 'aguardando';

async function buscarEquipe() {
  try {
    const resposta = await chrome.runtime.sendMessage({ tipo: 'CONSULTAR_ANUNCIOS_EQUIPE' });
    if (resposta?.status === 'ok') {
      registrosEquipe = resposta.registros || [];
      sincronizacaoEquipe = 'ok';
    } else sincronizacaoEquipe = resposta?.message || 'Lista compartilhada indisponível';
  } catch (erro) { sincronizacaoEquipe = erro?.message || 'Sem conexão'; }
  await render();
}
function mapearProspecao(dados) {
  return {
    id: dados.anuncio_id, plataforma: dados.plataforma, url: dados.url_anuncio,
    marca: dados.marca, modelo: dados.modelo, anoModelo: dados.ano,
    vendedorNome: dados.proprietario_nome, telefone: dados.telefone,
    preco: dados.preco === null ? null : Number(dados.preco),
    statusContato: STATUS_EXTENSAO[dados.status] || '',
    capturadoEm: dados.criado_em, remoto: true,
  };
}


const TEMPLATE_WHATS_PADRAO =
  'Olá! Tudo bem? Aqui é a {{remetente}} da Cerol Car 🚗\n\n' +
  'Vi seu anúncio do {{marca}} {{modelo}} {{ano}} e queria saber se você teria interesse em consignar o carro ' +
  'com a gente — cuidamos de toda a divulgação e negociação, sem custo pra você vender.\n\n' +
  'Posso te passar mais detalhes?';

function telefoneParaWhatsApp(telefone) {
  if (!telefone) return null;
  let d = telefone.replace(/\D/g, '');
  if (d.length <= 11) d = '55' + d;
  return d;
}

function preencherTemplate(template, dados) {
  return template.replace(/{{\s*(\w+)\s*}}/g, (_, chave) => (dados[chave] ?? '').toString());
}

async function excluirAnuncio(id, plataforma) {
  const { anuncios = [] } = await chrome.storage.local.get(['anuncios']);
  await chrome.storage.local.set({
    anuncios: anuncios.filter(
      (a) => !(a.id === id && (a.plataforma || 'Webmotors') === (plataforma || 'Webmotors'))
    ),
  });
}

function formatarMoeda(valor) {
  if (valor === null || valor === undefined) return '—';
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

function formatarKm(valor) {
  if (valor === null || valor === undefined) return '—';
  return valor.toLocaleString('pt-BR') + ' km';
}

function ehHoje(isoString) {
  if (!isoString) return false;
  const data = new Date(isoString);
  const hoje = new Date();
  return (
    data.getFullYear() === hoje.getFullYear() &&
    data.getMonth() === hoje.getMonth() &&
    data.getDate() === hoje.getDate()
  );
}

function criarSelectStatus(item) {
  const select = document.createElement('select');
  STATUS_OPCOES.forEach((opcao) => {
    const option = document.createElement('option');
    option.value = opcao;
    option.textContent = opcao || '(vazio)';
    if (item.statusContato === opcao) option.selected = true;
    select.appendChild(option);
  });
  select.addEventListener('change', async () => {
    const anterior = item.statusContato || '';
    const novoStatus = select.value;
    const { anuncios = [] } = await chrome.storage.local.get(['anuncios']);
    const alvo = anuncios.find((a) => a.id === item.id && (a.plataforma || 'Webmotors') === (item.plataforma || 'Webmotors'));
    if (item.remoto || alvo?.sincronizadoEm) {
      const resposta = await chrome.runtime.sendMessage({ tipo: 'ATUALIZAR_STATUS_CONSIGNACAO',
        payload: { id: item.id, plataforma: item.plataforma || 'Webmotors', status: STATUS_API[novoStatus] } });
      if (resposta?.status !== 'ok') {
        select.value = anterior;
        alert('Status não sincronizado: ' + (resposta?.message || 'falha na conexão'));
        return;
      }
      const remoto = registrosEquipe.find((a) => a.anuncio_id === item.id && a.plataforma === item.plataforma);
      if (remoto) remoto.status = STATUS_API[novoStatus];
    }
    if (alvo) {
      alvo.statusContato = novoStatus;
      await chrome.storage.local.set({ anuncios });
    }
  });
  return select;
}

function linhaDaTabela(item, config) {
  const tr = document.createElement('tr');

  const celulas = [
    item.marca || '—',
    item.modelo || '—',
    item.anoModelo || item.anoFabricacao || '—',
    formatarKm(item.km),
    formatarMoeda(item.preco),
    [item.cidade, item.estado].filter(Boolean).join(' - ') || '—',
    item.vendedorNome || '—',
    item.vendedorTipo === 'PJ' ? 'Loja' : 'Particular (?)',
  ];

  celulas.forEach((texto) => {
    const td = document.createElement('td');
    td.textContent = texto;
    tr.appendChild(td);
  });

  // Telefone + ícone de WhatsApp (só aparece quando há telefone)
  const tdTel = document.createElement('td');
  if (item.telefone) {
    const span = document.createElement('span');
    span.textContent = item.telefone + ' ';
    tdTel.appendChild(span);

    const whats = document.createElement('a');
    const numero = telefoneParaWhatsApp(item.telefone);
    const mensagem = preencherTemplate((config && config.mensagemTemplate) || TEMPLATE_WHATS_PADRAO, {
      remetente: (config && config.nomeUsuario) || '',
      marca: item.marca,
      modelo: item.modelo,
      ano: item.anoModelo || item.anoFabricacao || '',
    });
    whats.href = `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
    whats.target = '_blank';
    whats.rel = 'noopener';
    whats.className = 'whats-icone';
    whats.title = 'Abrir no WhatsApp';
    whats.innerHTML = window.CEROL_ICONS.whatsapp;
    whats.addEventListener('click', () => {
      CerolConsignacao.registrarAberturaWhatsApp(item, config, 'icone_lista');
    });
    tdTel.appendChild(whats);
  } else {
    tdTel.textContent = '—';
  }
  tr.appendChild(tdTel);

  const tdStatus = document.createElement('td');
  tdStatus.appendChild(criarSelectStatus(item));
  tr.appendChild(tdStatus);

  const tdAcoes = document.createElement('td');
  const link = document.createElement('a');
  link.href = item.url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Abrir';
  tdAcoes.appendChild(link);

  const btnExcluir = document.createElement('button');
  btnExcluir.className = 'btn-excluir';
  btnExcluir.title = 'Excluir da lista';
  btnExcluir.innerHTML = window.CEROL_ICONS.trash;
  btnExcluir.addEventListener('click', () => {
    const rotulo = `${item.marca} ${item.modelo} ${item.anoModelo || ''}`.trim();
    if (confirm(`Excluir "${rotulo}" da lista?`)) excluirAnuncio(item.id, item.plataforma);
  });
  tdAcoes.appendChild(btnExcluir);
  tr.appendChild(tdAcoes);

  return tr;
}

function paraCsv(anuncios) {
  const cabecalho = [
    'ID do anúncio',
    'Plataforma',
    'Data captura',
    'Capturado por',
    'Marca',
    'Modelo',
    'Ano fabricação',
    'Ano modelo',
    'KM',
    'Preço anunciado',
    'Cidade',
    'Estado',
    'Vendedor',
    'Tipo vendedor',
    'Telefone',
    'URL do anúncio',
    'Status contato',
  ];
  const linhas = anuncios.map((item) =>
    [
      item.id,
      item.plataforma || 'Webmotors',
      item.capturadoEm,
      item.capturadoPor,
      item.marca,
      item.modelo,
      item.anoFabricacao,
      item.anoModelo,
      item.km,
      item.preco,
      item.cidade,
      item.estado,
      item.vendedorNome,
      item.vendedorTipo,
      item.telefone,
      item.url,
      item.statusContato,
    ]
      .map((campo) => `"${(campo ?? '').toString().replace(/"/g, '""')}"`)
      .join(',')
  );
  return [cabecalho.join(','), ...linhas].join('\r\n');
}

function baixarArquivo(conteudo, tipo, nome) {
  const blob = new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function validarBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    throw new Error('O arquivo não contém um backup válido.');
  }
  if (!Array.isArray(backup.anuncios)) {
    throw new Error('A lista de anúncios não foi encontrada no backup.');
  }
  if (
    backup.config !== undefined &&
    (backup.config === null || typeof backup.config !== 'object' || Array.isArray(backup.config))
  ) {
    throw new Error('As configurações do backup são inválidas.');
  }
  return { anuncios: backup.anuncios, config: backup.config || {} };
}

function lerFiltros() {
  return {
    busca: document.getElementById('filtro-busca').value.trim().toLowerCase(),
    status: document.getElementById('filtro-status').value,
    tipo: document.getElementById('filtro-tipo').value,
    comTelefone: document.getElementById('filtro-com-telefone').checked,
  };
}

function passaNoFiltro(item, filtros) {
  if (filtros.busca) {
    const alvo = [item.marca, item.modelo, item.vendedorNome, item.cidade, item.estado]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!alvo.includes(filtros.busca)) return false;
  }
  if (filtros.status !== '__todos' && (item.statusContato || '') !== filtros.status) return false;
  if (filtros.tipo !== '__todos') {
    const tipo = item.vendedorTipo === 'PJ' ? 'PJ' : 'PF';
    if (tipo !== filtros.tipo) return false;
  }
  if (filtros.comTelefone && !item.telefone) return false;
  return true;
}

function rotuloBusca(criterio) {
  const local = [criterio.cidade, criterio.estado].filter(Boolean).join('/');
  const partes = [criterio.marca, criterio.modelo, criterio.versao, local].filter(Boolean);
  return partes.join(' ') || 'Busca';
}

function renderBuscasRapidas(config) {
  const container = document.getElementById('buscas-rapidas');
  container.innerHTML = '';
  const criterios = (config && config.criterios) || [];
  if (criterios.length === 0) {
    container.style.display = 'none';
    return;
  }
  container.style.display = 'flex';
  const rotulo = document.createElement('span');
  rotulo.className = 'rotulo';
  rotulo.textContent = 'Abrir busca:';
  container.appendChild(rotulo);

  criterios.forEach((c) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '🔍 ' + rotuloBusca(c);
    btn.title = 'Abrir este critério na Webmotors e na OLX';
    btn.addEventListener('click', () => {
      chrome.tabs.create({ url: CerolConsignacao.montarUrlBusca(c), active: true });
      chrome.tabs.create({ url: CerolConsignacao.montarUrlBuscaOlx(c), active: false });
    });
    container.appendChild(btn);
  });
}

async function render() {
  const { anuncios: anunciosLocais = [], config } = await chrome.storage.local.get(['anuncios', 'config']);
  const compartilhados = registrosEquipe.map(mapearProspecao);
  const chave = (a) => (a.plataforma || 'Webmotors') + '::' + a.id;
  const chavesCompartilhadas = new Set(compartilhados.map(chave));
  const anuncios = [...compartilhados, ...anunciosLocais.filter((a) => !chavesCompartilhadas.has(chave(a)))];
  renderBuscasRapidas(config);
  if (sincronizacaoEquipe !== 'ok') {
    document.getElementById('contador').title = 'Lista local. ' + sincronizacaoEquipe;
  } else document.getElementById('contador').title = 'Exibindo a lista compartilhada da equipe + itens locais pendentes.';
  const ordenados = [...anuncios].sort((a, b) => (b.capturadoEm || '').localeCompare(a.capturadoEm || ''));

  const filtros = lerFiltros();
  const filtrados = ordenados.filter((item) => passaNoFiltro(item, filtros));

  const hojeCount = ordenados.filter((a) => ehHoje(a.capturadoEm)).length;
  const temFiltro = filtrados.length !== ordenados.length;
  document.getElementById('contador').textContent = temFiltro
    ? `${filtrados.length} de ${ordenados.length} · ${hojeCount} salvos hoje`
    : `${hojeCount} salvos hoje · ${ordenados.length} no total`;

  const tabela = document.getElementById('tabela');
  const vazio = document.getElementById('vazio');
  const tbody = document.getElementById('tbody');
  tbody.innerHTML = '';

  if (ordenados.length === 0) {
    tabela.style.display = 'none';
    vazio.style.display = 'block';
    vazio.textContent =
      'Nenhum anúncio salvo ainda. Navegue pelo Webmotors e use o botão "Salvar para consignação".';
    return;
  }

  if (filtrados.length === 0) {
    tabela.style.display = 'none';
    vazio.style.display = 'block';
    vazio.textContent = 'Nenhum anúncio bate com os filtros aplicados.';
    return;
  }

  tabela.style.display = 'table';
  vazio.style.display = 'none';
  filtrados.forEach((item) => tbody.appendChild(linhaDaTabela(item, config)));
}

document.getElementById('btn-abrir-aba').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('lista.html') });
});

document.getElementById('btn-gestauto').addEventListener('click', () => {
  chrome.tabs.create({
    url: chrome.runtime.getURL('gestauto.html'),
    active: true,
  });
});

document.getElementById('btn-opcoes').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

document.getElementById('btn-exportar').addEventListener('click', async () => {
  const { anuncios = [] } = await chrome.storage.local.get(['anuncios']);
  const csv = paraCsv(anuncios);
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cerol-consignacao-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

document.getElementById('btn-exportar-backup').addEventListener('click', async () => {
  const { anuncios = [], config = {} } = await chrome.storage.local.get(['anuncios', 'config']);
  const backup = {
    formato: 'cerol-consignacao-backup',
    versaoFormato: 1,
    exportadoEm: new Date().toISOString(),
    versaoExtensao: chrome.runtime.getManifest().version,
    anuncios,
    config,
  };
  baixarArquivo(
    JSON.stringify(backup, null, 2),
    'application/json;charset=utf-8;',
    `cerol-consignacao-backup-${new Date().toISOString().slice(0, 10)}.json`
  );
});

const arquivoBackup = document.getElementById('arquivo-backup');
document.getElementById('btn-importar-backup').addEventListener('click', () => arquivoBackup.click());
arquivoBackup.addEventListener('change', async () => {
  const arquivo = arquivoBackup.files && arquivoBackup.files[0];
  if (!arquivo) return;

  try {
    const backup = validarBackup(JSON.parse(await arquivo.text()));
    const { anuncios: atuais = [] } = await chrome.storage.local.get(['anuncios']);
    const mensagem =
      `O backup contém ${backup.anuncios.length} anúncio(s). ` +
      `A lista atual contém ${atuais.length}.\n\n` +
      'Ao continuar, a lista e as configurações atuais serão substituídas pelo backup. Deseja importar?';
    if (!confirm(mensagem)) return;

    await chrome.storage.local.set({ anuncios: backup.anuncios, config: backup.config });
    await render();
    alert(`Backup importado com sucesso: ${backup.anuncios.length} anúncio(s).`);
  } catch (erro) {
    alert(`Não foi possível importar o backup. ${erro.message || erro}`);
  } finally {
    arquivoBackup.value = '';
  }
});

document.getElementById('filtro-busca').addEventListener('input', render);
document.getElementById('filtro-status').addEventListener('change', render);
document.getElementById('filtro-tipo').addEventListener('change', render);
document.getElementById('filtro-com-telefone').addEventListener('change', render);
document.getElementById('btn-limpar-filtros').addEventListener('click', () => {
  document.getElementById('filtro-busca').value = '';
  document.getElementById('filtro-status').value = '__todos';
  document.getElementById('filtro-tipo').value = '__todos';
  document.getElementById('filtro-com-telefone').checked = false;
  render();
});

render();
buscarEquipe();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.anuncios || changes.config)) render();
});
