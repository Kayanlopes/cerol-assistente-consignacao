// Service worker (Manifest V3). Centraliza a escrita no chrome.storage.local pra evitar
// condição de corrida se uma consignadora tiver mais de uma aba de anúncio aberta.

const ALARME_ATUALIZACAO_LOCAL = 'cerol-verificar-atualizacao-local';
const ALARME_REENVIAR_REGISTROS = 'cerol-reenviar-registros-consignacao';
const INTERVALO_ATUALIZACAO_MINUTOS = 5;
const TEMPO_ESTABILIZACAO_MS = 2 * 60 * 1000;
const INTERVALO_REENVIO_REGISTROS_MINUTOS = 15;
const MAX_REENVIOS_POR_CICLO = 25;
const TIMEOUT_WEBHOOK_MS = 12000;
let reenvioEmAndamento = false;
let alteracoesPendentes = Promise.resolve();

// Serializar gravacoes evita sobrescrita entre cliques e alarmes do service worker.
function atualizarRegistrosPendentes(mutacao) {
  const operacao = alteracoesPendentes.then(async () => {
    const { registrosWhatsAppPendentes = [] } =
      await chrome.storage.local.get(['registrosWhatsAppPendentes']);
    const novos = mutacao(registrosWhatsAppPendentes);
    await chrome.storage.local.set({ registrosWhatsAppPendentes: novos });
    if (novos.length >= 250 && (novos.length === 250 || novos.length % 100 === 0)) {
      console.warn('[Consignacao] Eventos pendentes acumulados:', novos.length,
        'Nenhum evento sera removido antes de confirmar o webhook.');
    }
    return novos;
  });
  alteracoesPendentes = operacao.catch(() => undefined);
  return operacao;
}
const CENTRAL_CONSIGNACAO_URL = 'https://dashboard.kayancassariego.com.br';
async function chamarCentral(acao, dados = {}, conexaoInformada = null) {
  const { integracaoConsignacao } = await chrome.storage.local.get(['integracaoConsignacao']);
  const conexao = conexaoInformada || integracaoConsignacao;
  if (conexao?.ambiente && conexao.ambiente !== 'producao') {
    throw new Error('Conexão antiga de homologação. Desconecte e vincule novamente em Produção.');
  }
  if (!/^cccg_[a-f0-9]{64}$/.test(conexao?.token || '')) {
    throw new Error('Conecte a extensão à sua conta do dashboard.');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_WEBHOOK_MS);
  try {
    const res = await fetch(CENTRAL_CONSIGNACAO_URL + '/api/consignacao', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + conexao.token },
      body: JSON.stringify({ acao, dados }),
      signal: controller.signal,
    });
    const resultado = await res.json();
    if (!res.ok || !resultado.ok) {
      throw new Error(resultado.message || 'A central de consignação recusou a solicitação.');
    }
    return resultado.data;
  } finally {
    clearTimeout(timeout);
  }
}

async function vincularConsignadora({ token, ambiente = 'producao' }) {
  if (ambiente !== 'producao')
    return { status: 'erro', message: 'Esta extensão conecta apenas ao ambiente de Produção.' };
  if (!/^cccg_[a-f0-9]{64}$/.test(String(token || '')))
    return { status: 'erro', message: 'Chave inválida. Copie uma chave gerada no dashboard.' };
  const proposta = { token, ambiente: 'producao' };
  const identidade = await chamarCentral('identidade', {}, proposta);
  if (!identidade?.usuarioId || !identidade?.clienteId || !identidade?.nome)
    return { status: 'erro', message: 'Não foi possível verificar a identidade.' };
  const conexao = { ...proposta, usuarioId: identidade.usuarioId,
    clienteId: identidade.clienteId, nome: identidade.nome, expiraEm: identidade.expiraEm };
  const { config = {} } = await chrome.storage.local.get(['config']);
  await chrome.storage.local.set({ integracaoConsignacao: conexao,
    config: { ...config, nomeUsuario: identidade.nome } });
  reenviarRegistrosPendentes();
  reenviarAnunciosPendentes();
  return { status: 'conectado', nome: identidade.nome, expiraEm: identidade.expiraEm };
}

async function verificarConexaoConsignacao() {
  const { integracaoConsignacao } = await chrome.storage.local.get(['integracaoConsignacao']);
  if (!integracaoConsignacao?.usuarioId) {
    return { status: 'nao_conectado', message: 'Conecte a extensão à sua conta.' };
  }
  try {
    const identidade = await chamarCentral('identidade');
    if (identidade.usuarioId !== integracaoConsignacao.usuarioId ||
        identidade.clienteId !== integracaoConsignacao.clienteId) {
      throw new Error('A identidade atual não corresponde à chave. Desconecte e vincule novamente.');
    }
    const atualizada = { ...integracaoConsignacao, nome: identidade.nome, expiraEm: identidade.expiraEm };
    await chrome.storage.local.set({ integracaoConsignacao: atualizada });
    return { status: 'conectado', nome: identidade.nome, expiraEm: identidade.expiraEm };
  } catch (erro) {
    return { status: 'erro', message: erro?.message || 'Não foi possível verificar o vínculo.' };
  }
}

async function consultarAnunciosEquipe() {
  try {
    const registros = await chamarCentral('lista');
    return { status: 'ok', registros };
  } catch (erro) {
    return { status: 'erro', message: erro?.message || String(erro) };
  }
}

async function atualizarStatusAnuncio(payload) {
  try {
    const status = await chamarCentral('atualizar', payload);
    return { status: 'ok', data: status };
  } catch (erro) {
    return { status: 'erro', message: erro?.message || String(erro) };
  }
}


function compararVersoes(a, b) {
  const partesA = String(a || '').split('.').map((parte) => Number(parte) || 0);
  const partesB = String(b || '').split('.').map((parte) => Number(parte) || 0);
  const tamanho = Math.max(partesA.length, partesB.length);
  for (let i = 0; i < tamanho; i += 1) {
    const diferenca = (partesA[i] || 0) - (partesB[i] || 0);
    if (diferenca !== 0) return diferenca;
  }
  return 0;
}

async function lerJsonDaPasta(nomeArquivo) {
  const url = `${chrome.runtime.getURL(nomeArquivo)}?semCache=${Date.now()}`;
  const resposta = await fetch(url, { cache: 'no-store' });
  if (!resposta.ok) throw new Error(`Não foi possível ler ${nomeArquivo}`);
  return resposta.json();
}

async function limparCandidataAtualizacao() {
  await chrome.storage.local.remove('atualizacaoLocalCandidata');
}

async function verificarAtualizacaoLocal() {
  try {
    const versaoCarregada = chrome.runtime.getManifest().version;
    const [release, manifestoNoDisco] = await Promise.all([
      lerJsonDaPasta('release.json'),
      lerJsonDaPasta('manifest.json'),
    ]);
    const versaoDisponivel = String(release?.version || '');

    if (!versaoDisponivel || compararVersoes(versaoDisponivel, versaoCarregada) <= 0) {
      await limparCandidataAtualizacao();
      return;
    }

    // O release.json deve ser sincronizado por último. Ainda assim, exigimos que o
    // manifest no disco já tenha a mesma versão antes de considerar o pacote pronto.
    if (String(manifestoNoDisco?.version || '') !== versaoDisponivel) return;

    const { atualizacaoLocalCandidata } = await chrome.storage.local.get('atualizacaoLocalCandidata');
    if (atualizacaoLocalCandidata?.version !== versaoDisponivel) {
      await chrome.storage.local.set({
        atualizacaoLocalCandidata: {
          version: versaoDisponivel,
          detectadaEm: Date.now(),
        },
      });
      return;
    }

    // Espera outra passagem para reduzir o risco de recarregar durante a sincronização.
    if (Date.now() - atualizacaoLocalCandidata.detectadaEm < TEMPO_ESTABILIZACAO_MS) return;
    chrome.runtime.reload();
  } catch (erro) {
    console.warn('Atualização local ainda não disponível:', erro?.message || erro);
  }
}

async function garantirAlarmeAtualizacao() {
  await chrome.alarms.create(ALARME_ATUALIZACAO_LOCAL, {
    delayInMinutes: 1,
    periodInMinutes: INTERVALO_ATUALIZACAO_MINUTOS,
  });
}

async function garantirAlarmeRegistros() {
  await chrome.alarms.create(ALARME_REENVIAR_REGISTROS, {
    delayInMinutes: 2,
    periodInMinutes: INTERVALO_REENVIO_REGISTROS_MINUTOS,
  });
}

chrome.runtime.onInstalled.addListener(() => {
  garantirAlarmeAtualizacao();
  garantirAlarmeRegistros();
  reenviarRegistrosPendentes();
});

chrome.runtime.onStartup.addListener(() => {
  garantirAlarmeAtualizacao();
  garantirAlarmeRegistros();
  verificarAtualizacaoLocal();
  reenviarRegistrosPendentes();
});

chrome.alarms.onAlarm.addListener((alarme) => {
  if (alarme.name === ALARME_ATUALIZACAO_LOCAL) verificarAtualizacaoLocal();
  if (alarme.name === ALARME_REENVIAR_REGISTROS) {
    reenviarRegistrosPendentes();
    reenviarAnunciosPendentes();
  }
});

garantirAlarmeAtualizacao();
garantirAlarmeRegistros();

chrome.runtime.onMessage.addListener((mensagem, _remetente, responder) => {
  if (mensagem.tipo === 'SALVAR_ANUNCIO') {
    salvarAnuncio(mensagem.payload).then(responder).catch((erro) => {
      console.error('Falha ao salvar anuncio na extensao:', erro);
      responder({ status: 'erro', message: 'Nao foi possivel salvar. Verifique o armazenamento e tente novamente.' });
    });
    return true; // mantém o canal aberto pra resposta assíncrona
  }
  if (mensagem.tipo === 'VINCULAR_IDENTIDADE') {
    vincularConsignadora(mensagem.payload).then(responder)
      .catch((erro) => responder({ status: 'erro', message: erro?.message || String(erro) }));
    return true;
  }
  if (mensagem.tipo === 'VERIFICAR_IDENTIDADE') {
    verificarConexaoConsignacao().then(responder)
      .catch((erro) => responder({ status: 'erro', message: erro?.message || 'Falha ao verificar conexão.' }));
    return true;
  }
  if (mensagem.tipo === 'DESVINCULAR_IDENTIDADE') {
    chrome.storage.local.remove('integracaoConsignacao').then(() => responder({ status: 'ok' }));
    return true;
  }
  if (mensagem.tipo === 'CONSULTAR_ANUNCIOS_EQUIPE') {
    consultarAnunciosEquipe().then(responder);
    return true;
  }
  if (mensagem.tipo === 'ATUALIZAR_STATUS_CONSIGNACAO') {
    atualizarStatusAnuncio(mensagem.payload).then(responder);
    return true;
  }
  if (mensagem.tipo === 'REGISTRAR_ABERTURA_WHATSAPP') {
    registrarAberturaWhatsApp(mensagem.payload).then(responder).catch((erro) => {
      console.error('Falha ao persistir registro de WhatsApp:', erro);
      responder({ status: 'erro', message: 'Registro nao armazenado. Tente novamente.' });
    });
    return true;
  }
  return false;
});

function criarIdEvento() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `consignacao-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function prepararRegistro(payload) {
  return {
    idEvento: payload?.idEvento || criarIdEvento(),
    ocorridoEm: payload?.ocorridoEm || new Date().toISOString(),
    colaborador: String(payload?.colaborador || '').trim(),
    plataforma: String(payload?.plataforma || 'Desconhecida').trim(),
    anuncioId: String(payload?.anuncioId || '').trim(),
    marca: String(payload?.marca || '').trim(),
    modelo: String(payload?.modelo || '').trim(),
    versao: String(payload?.versao || '').trim(),
    ano: String(payload?.ano || '').trim(),
    telefone: String(payload?.telefone || '').trim(),
    urlAnuncio: String(payload?.urlAnuncio || '').trim(),
    origemClique: String(payload?.origemClique || 'botao_extensao').trim(),
  };
}

async function enviarRegistro(registro) {
  const { integracaoConsignacao } = await chrome.storage.local.get(['integracaoConsignacao']);
  // Nunca reatribuir eventos anteriores à conexão ou de outra pessoa/computador.
  if (!registro.usuarioOrigem || !integracaoConsignacao ||
      registro.usuarioOrigem !== integracaoConsignacao.usuarioId ||
      registro.clienteOrigem !== integracaoConsignacao.clienteId) {
    throw new Error('Evento sem identidade de origem verificada; mantido para conferência.');
  }
  await chamarCentral('registrar', registro);
}

async function registrarAberturaWhatsApp(payload) {
  const { integracaoConsignacao } = await chrome.storage.local.get(['integracaoConsignacao']);
  if (!integracaoConsignacao?.usuarioId)
    return { status: 'precisa_vincular', message: 'Conecte a extensão no menu Configurações.' };
  const registro = {
    ...prepararRegistro(payload), colaborador: integracaoConsignacao.nome,
    usuarioOrigem: integracaoConsignacao.usuarioId, clienteOrigem: integracaoConsignacao.clienteId,
  };
  await atualizarRegistrosPendentes((registros) =>
    registros.some((item) => item.idEvento === registro.idEvento)
      ? registros
      : [...registros, registro]);
  try {
    await enviarRegistro(registro);
    await removerRegistroPendente(registro.idEvento);
    return { status: 'registrado' };
  } catch (erro) {
    console.warn('Registro em espera para reenvio:', erro?.message || erro);
    return { status: 'pendente', message: erro?.message || 'Sem conexão com a central.' };
  }
}

async function removerRegistroPendente(idEvento) {
  await atualizarRegistrosPendentes((registros) =>
    registros.filter((item) => item.idEvento !== idEvento));
}

async function reenviarRegistrosPendentes() {
  if (reenvioEmAndamento) return;
  reenvioEmAndamento = true;
  try {
    const { registrosWhatsAppPendentes = [] } =
      await chrome.storage.local.get(['registrosWhatsAppPendentes']);
    // A fila e duravel: processar um lote por alarme sem bloquear o service worker.
    for (const registro of registrosWhatsAppPendentes.filter((r) => r.usuarioOrigem).slice(0, MAX_REENVIOS_POR_CICLO)) {
      try {
        await enviarRegistro(registro);
        await removerRegistroPendente(registro.idEvento);
      } catch (erro) {
        console.warn('Ainda não foi possível reenviar registro de WhatsApp:', erro?.message || erro);
        break;
      }
    }
  } finally {
    reenvioEmAndamento = false;
  }
}

async function reenviarAnunciosPendentes() {
  const { anuncios = [], integracaoConsignacao } = await chrome.storage.local.get(['anuncios', 'integracaoConsignacao']);
  if (!integracaoConsignacao?.usuarioId) return;
  const pendentes = anuncios.filter((a) => a.capturadoPorUserId === integracaoConsignacao.usuarioId &&
    !a.sincronizadoEm).slice(0, 20);
  for (const item of pendentes) {
    try {
      await chamarCentral('salvar', item);
      const { anuncios: atuais = [] } = await chrome.storage.local.get(['anuncios']);
      const encontrado = atuais.find((a) => a.id === item.id && a.plataforma === item.plataforma);
      if (encontrado) encontrado.sincronizadoEm = new Date().toISOString();
      await chrome.storage.local.set({ anuncios: atuais });
    } catch (erro) {
      console.warn('Aguardando sincronização do anúncio:', erro?.message || erro);
      break;
    }
  }
}

async function salvarAnuncio(dados) {
  const { anuncios = [], integracaoConsignacao } = await chrome.storage.local.get(['anuncios', 'integracaoConsignacao']);
  const jaExiste = anuncios.some((item) =>
    item.id === dados.id && (item.plataforma || 'Webmotors') === (dados.plataforma || 'Webmotors'));
  if (jaExiste) return { status: 'duplicado' };
  const novoItem = { ...dados, statusContato: '',
    capturadoPorUserId: integracaoConsignacao?.usuarioId || null };
  anuncios.push(novoItem);
  await chrome.storage.local.set({ anuncios });
  if (!integracaoConsignacao?.usuarioId)
    return { status: 'salvo_local', message: 'Anúncio salvo localmente. Conecte a extensão para compartilhar com a equipe.' };
  try {
    const salvo = await chamarCentral('salvar', novoItem);
    novoItem.sincronizadoEm = new Date().toISOString();
    await chrome.storage.local.set({ anuncios });
    return salvo?.duplicado
      ? { status: 'duplicado_equipe', message: 'O anúncio já está na lista compartilhada da equipe.' }
      : { status: 'salvo' };
  } catch (erro) {
    console.warn('Anúncio salvo localmente, sincronização pendente:', erro?.message || erro);
    return { status: 'salvo_local', message: 'Sem conexão. O anúncio ficará pendente até sincronizar.' };
  }
}
