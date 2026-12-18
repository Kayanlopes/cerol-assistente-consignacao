import * as pdfjs from "./vendor/pdfjs/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL("vendor/pdfjs/pdf.worker.min.mjs");

const DATA = window.GESTAUTO_DATA;
const $ = (id) => document.getElementById(id);
const estado = { anos: 1 };
const ANO_ATUAL = new Date().getFullYear();
const IDADE_MAXIMA = 12;

function normalizar(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function moeda(valor) {
  return Number.isFinite(valor)
    ? valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    : "—";
}

function tituloCategoria(valor) {
  return ({ nacional: "Nacional", especial: "Especial", premium: "Premium", luxo: "Luxo" })[valor] || "Não definido";
}
function modelosDaMarca(marca) {
  const grupos = DATA.veiculos[marca] || {};
  const itens = [];
  Object.entries(grupos).forEach(([categoria, modelos]) => {
    modelos.forEach((modelo) => itens.push({ modelo, categoria }));
  });
  return itens.sort((a, b) => a.modelo.localeCompare(b.modelo, "pt-BR"));
}

function categoriaDoModelo(marca, modelo) {
  const alvo = normalizar(modelo);
  if (!marca || !alvo) return "";
  const grupos = DATA.veiculos[marca] || {};
  for (const [categoria, modelos] of Object.entries(grupos)) {
    if (modelos.some((item) => normalizar(item) === alvo)) return categoria;
  }
  return "";
}

function preencherMarcas() {
  Object.keys(DATA.veiculos).sort((a, b) => a.localeCompare(b, "pt-BR")).forEach((marca) => {
    const option = document.createElement("option");
    option.value = marca;
    option.textContent = marca;
    $("marca").appendChild(option);
  });
}

function preencherModelos(marca, valorPreferido = "") {
  const select = $("modelo");
  select.innerHTML = "";
  const inicial = document.createElement("option");
  inicial.value = "";
  inicial.textContent = marca ? "Selecione" : "Selecione a marca";
  select.appendChild(inicial);
  select.disabled = !marca;
  modelosDaMarca(marca).forEach(({ modelo }) => {
    const option = document.createElement("option");
    option.value = modelo;
    option.textContent = modelo;
    select.appendChild(option);
  });

  if (valorPreferido) {
    const encontrado = [...select.options].find(
      (option) => normalizar(option.value) === normalizar(valorPreferido),
    );
    if (encontrado) select.value = encontrado.value;
    else {
      const option = document.createElement("option");
      option.value = valorPreferido;
      option.textContent = valorPreferido + " · revisar";
      select.appendChild(option);
      select.value = valorPreferido;
    }
  }
  atualizarEnquadramento();
}

function atualizarEnquadramento() {
  const marca = $("marca").value;
  const modelo = $("modelo").value;
  const detectada = categoriaDoModelo(marca, modelo);
  if (detectada) $("categoria").value = detectada;

  const combustivel = $("combustivel").value;
  const texto = $("enquadramento");
  if (combustivel === "eletrico") {
    texto.textContent = "Elétrico: todas as marcas e modelos são atendidos; o cálculo usa Electric X / Electric Plus.";
    return;
  }
  if (combustivel === "hibrido" && !detectada) {
    texto.textContent = "Híbrido atendido. Se o modelo não estiver na tabela, escolha manualmente a categoria base para precificação.";
    return;
  }
  if (detectada) {
    texto.textContent = "Enquadramento automático pelo PDF: " + tituloCategoria(detectada) + ".";
  } else if (marca && modelo) {
    texto.textContent = "Modelo não encontrado na tabela de enquadramento. Revise a categoria antes de calcular.";
  } else {
    texto.textContent = "Selecione marca e modelo.";
  }
}

function listaAcrescimos({ categoria, combustivel, cambio, assistencia }) {
  const itens = [];
  if (combustivel === "hibrido") itens.push(["Híbrido", DATA.acrescimos.hibrido]);
  if (cambio === "automatico") itens.push(["Câmbio automático", DATA.acrescimos.cambioAutomatico]);
  if (assistencia) itens.push(["Assistência 24 horas", DATA.acrescimos.assistencia24h]);
  return itens;
}

function grupoPreco(categoria, combustivel) {
  if (categoria === "luxo") return "luxo";
  if (categoria === "premium" || categoria === "especial" || combustivel === "diesel") return "premiumDiesel";
  return "nacional";
}

function calcularConvencional(dados) {
  const tabela = DATA.precos[estado.anos];
  const grupo = grupoPreco(dados.categoria, dados.combustivel);
  const acrescimos = listaAcrescimos(dados);
  const totalAcrescimos = acrescimos.reduce((soma, [, valor]) => soma + valor, 0);
  return ["cambio", "futura", "excellence"].map((plano) => {
    const [gestauto, sugeridoTabela, lmr] = tabela[plano][grupo];
    const gestautoFinal = gestauto + totalAcrescimos;
    const minimo30 = gestautoFinal * 1.30;
    const sugerido = Math.max(sugeridoTabela, minimo30);
    return {
      nome: plano === "cambio" ? "Câmbio" : plano === "futura" ? "Futura" : "Excellence",
      gestautoBase: gestauto,
      gestautoFinal,
      sugeridoTabela,
      minimo30,
      sugerido,
      lmr: dados.categoria === "especial" ? null : lmr,
      lmrSobConsulta: dados.categoria === "especial",
      margem: sugerido - gestautoFinal,
    };
  });
}

function calcularEletrico(dados) {
  const tabela = DATA.eletricos[estado.anos];
  const acrescimos = dados.assistencia
    ? [["Assistência 24 horas", DATA.acrescimos.assistencia24h]]
    : [];
  const extra = acrescimos.reduce((soma, [, valor]) => soma + valor, 0);
  return Object.entries(tabela)
    .filter(([nome]) => nome !== "lmr")
    .map(([nome, valor]) => {
      const gestautoFinal = valor + extra;
      const minimo30 = gestautoFinal * 1.30;
      return {
        nome,
        gestautoBase: valor,
        gestautoFinal,
        sugeridoTabela: null,
        minimo30,
        sugerido: minimo30,
        lmr: tabela.lmr,
        margem: minimo30 - gestautoFinal,
      };
    });
}

function dadosFormulario() {
  return {
    marca: $("marca").value,
    modelo: $("modelo").value,
    versao: $("versao").value.trim(),
    anoModelo: Number($("ano-modelo").value) || null,
    categoria: $("categoria").value,
    combustivel: $("combustivel").value,
    cambio: $("cambio").value,
    assistencia: $("assistencia").checked,
  };
}
function validar(dados) {
  if (!dados.marca) return "Informe a marca.";
  if (!dados.modelo) return "Informe o modelo.";
  if (!dados.versao) return "Informe a versão do veículo.";
  if (!dados.anoModelo) return "Informe o ano/modelo do veículo.";
  if (dados.anoModelo < 1900 || dados.anoModelo > ANO_ATUAL + 1) return "Informe um ano/modelo válido.";
  if (ANO_ATUAL - dados.anoModelo > IDADE_MAXIMA) {
    return "Veículos com mais de 12 anos não são aceitos pela Gestauto.";
  }
  if (!dados.combustivel) return "Informe o combustível.";
  if (dados.combustivel !== "eletrico" && !dados.cambio) return "Informe o tipo de câmbio.";
  if (dados.combustivel !== "eletrico" && !dados.categoria) {
    return "Defina a categoria Gestauto para calcular os planos.";
  }
  return null;
}

function atualizarAvisoIdade() {
  const aviso = $("idade-aviso");
  const ano = Number($("ano-modelo").value) || null;
  if (!ano || ano < 1900 || ano > ANO_ATUAL + 1) {
    aviso.hidden = true;
    aviso.textContent = "";
    return;
  }

  const idade = ANO_ATUAL - ano;
  if (idade > IDADE_MAXIMA) {
    aviso.hidden = false;
    aviso.textContent = "Veículo com " + idade + " anos. A Gestauto aceita somente veículos com até 12 anos.";
  } else {
    aviso.hidden = true;
    aviso.textContent = "";
  }
}

function renderResultado(dados, planos) {
  $("resultado").hidden = false;
  $("resultado-veiculo").textContent = [dados.marca, dados.modelo, dados.versao].filter(Boolean).join(" ");
  $("resultado-categoria").textContent = dados.combustivel === "eletrico"
    ? "Elétrico"
    : tituloCategoria(dados.categoria);

  const regra = [];
  regra.push("Ano/modelo " + dados.anoModelo);
  regra.push(estado.anos + (estado.anos === 1 ? " ano" : " anos"));
  if (dados.combustivel !== "eletrico") {
    if (dados.categoria === "especial") regra.push("Base Premium · Especial · LMR sob consulta");
    else regra.push(grupoPreco(dados.categoria, dados.combustivel) === "premiumDiesel" ? "Base Premium / Diesel" : "Base " + tituloCategoria(dados.categoria));
    regra.push(dados.cambio === "automatico" ? "Automático" : "Manual");
  }
  $("resultado-regra").textContent = regra.join(" · ");

  $("planos").innerHTML = planos.map((plano) => [
    '<article class="plano">',
    "<h3>" + plano.nome + "</h3>",
    '<div class="linha"><span>Custo com todos os opcionais escolhidos Gestauto</span><strong>' + moeda(plano.gestautoFinal) + "</strong></div>",
    '<div class="linha sugerido"><span>Valor sugerido ao cliente · mínimo 30% acima do custo</span><strong>' + moeda(plano.sugerido) + "</strong></div>",
    Number.isFinite(plano.sugeridoTabela) && plano.sugeridoTabela < plano.minimo30
      ? '<div class="linha original-tabela"><span>Valor original da tabela</span><strong>' + moeda(plano.sugeridoTabela) + '</strong></div>'
      : "",
    '<div class="linha lmr"><span>LMR</span><strong>' + (plano.lmrSobConsulta ? "Sob consulta" : moeda(plano.lmr)) + "</strong></div>",
    '<div class="margem">Margem sobre o custo Gestauto: <strong>' + moeda(plano.margem) + '</strong> · 30%</div>',
    "</article>",
  ].join("")).join("");

  const acrescimos = dados.combustivel === "eletrico"
    ? (dados.assistencia ? [["Assistência 24 horas", DATA.acrescimos.assistencia24h]] : [])
    : listaAcrescimos(dados);
  $("acrescimos").innerHTML = acrescimos.length
    ? "<strong>Acréscimos aplicados ao custo Gestauto</strong>" +
      acrescimos.map(([nome, valor]) => "<span>" + nome + ": +" + moeda(valor) + "</span>").join("") +
      "<span><strong>Regra comercial:</strong> o valor ao cliente nunca fica abaixo de 30% sobre o custo final Gestauto.</span>"
    : "<span>Sem acréscimos adicionais.</span><span><strong>Regra comercial:</strong> o valor ao cliente nunca fica abaixo de 30% sobre o custo final Gestauto.</span>";
  $("resultado").scrollIntoView({ behavior: "smooth", block: "start" });
}

function calcular() {
  const dados = dadosFormulario();
  const erro = validar(dados);
  $("erro").hidden = !erro;
  $("erro").textContent = erro || "";
  if (erro) return;
  const planos = dados.combustivel === "eletrico" ? calcularEletrico(dados) : calcularConvencional(dados);
  renderResultado(dados, planos);
}
function linhasDocumento(texto) {
  return String(texto || "").split(/\r?\n/).map((linha) => linha.trim().replace(/\s+/g, " ")).filter(Boolean);
}

function pareceRotulo(valor) {
  return /RENAVAM|PLACA|EXERCICIO|ANO FABRICACAO|ANO MODELO|MARCA MODELO|ESPECIE TIPO|CHASSI|COR PREDOMINANTE|COMBUSTIVEL|PROPRIETARIO|CPF CNPJ|QR CODE/.test(normalizar(valor));
}

function buscarAposRotulo(linhas, rotulos) {
  for (let i = 0; i < linhas.length; i += 1) {
    const atual = normalizar(linhas[i]);
    for (const rotulo of rotulos) {
      const chave = normalizar(rotulo);
      const pos = atual.indexOf(chave);
      if (pos < 0) continue;

      const mesmaLinha = atual.slice(pos + chave.length).trim();
      if (mesmaLinha && !pareceRotulo(mesmaLinha)) return mesmaLinha;

      for (let d = 1; d <= 7; d += 1) {
        const proxima = linhas[i + d];
        if (!proxima) break;
        const normalizada = normalizar(proxima);
        if (!normalizada || pareceRotulo(normalizada)) continue;
        return proxima;
      }
    }
  }
  return "";
}

function extrairAnoModelo(texto, linhas) {
  for (let i = 0; i < linhas.length; i += 1) {
    const atual = normalizar(linhas[i]);
    if (!atual.includes("ANO MODELO")) continue;

    const depois = atual.slice(atual.indexOf("ANO MODELO") + "ANO MODELO".length);
    const anosMesmaLinha = depois.match(/\b(?:19|20)\d{2}\b/g) || [];
    if (anosMesmaLinha.length) return Number(anosMesmaLinha[anosMesmaLinha.length - 1]);

    for (let d = 1; d <= 3; d += 1) {
      const proxima = normalizar(linhas[i + d] || "");
      const anos = proxima.match(/\b(?:19|20)\d{2}\b/g) || [];
      if (anos.length) return Number(anos[anos.length - 1]);
    }
  }

  const normalizado = normalizar(texto);
  const direto = normalizado.match(/ANO MODELO\s*[:\-]?\s*((?:19|20)\d{2})/);
  return direto ? Number(direto[1]) : null;
}

function todasMarcasNormalizadas() {
  return Object.keys(DATA.veiculos)
    .map((marca) => [normalizar(marca), marca])
    .sort((a, b) => b[0].length - a[0].length);
}

const ALIASES_MARCA = {
  VW: "VOLKSWAGEN", GM: "CHEVROLET", MMC: "MITSUBISHI", CHEV: "CHEVROLET",
  "M BENZ": "MERCEDES BENZ", "MERCEDES B": "MERCEDES BENZ", MBB: "MERCEDES BENZ",
  LR: "LAND ROVER", "LR ROVER": "LAND ROVER", "CAOA CHERY": "CHERY",
};

function limparVersaoDocumento(valor) {
  return normalizar(valor)
    .replace(/\b(?:ANO FABRICACAO|ANO MODELO|COMBUSTIVEL|CHASSI|COR PREDOMINANTE|ESPECIE TIPO|PLACA|RENAVAM|CPF CNPJ)\b.*$/, "")
    .trim();
}

function interpretarDescricao(descricao) {
  let texto = normalizar(descricao).replace(/^(I|IMP|IMPORTADO|NAC|NACIONAL)\s+/, "");
  let marca = "";
  let restante = texto;

  const alias = Object.keys(ALIASES_MARCA).sort((a, b) => b.length - a.length)
    .find((item) => texto === item || texto.startsWith(item + " "));
  if (alias) {
    marca = ALIASES_MARCA[alias];
    restante = texto.slice(alias.length).trim();
  } else {
    const encontrada = todasMarcasNormalizadas().find(([norm]) => texto === norm || texto.startsWith(norm + " "));
    if (encontrada) {
      marca = encontrada[1];
      restante = texto.slice(encontrada[0].length).trim();
    }
  }

  if (!marca) {
    const primeira = texto.split(" ")[0] || "";
    marca = ALIASES_MARCA[primeira] || primeira;
    restante = texto.slice(primeira.length).trim();
  }

  const candidatos = modelosDaMarca(marca)
    .map(({ modelo }) => {
      const chave = normalizar(modelo);
      const indice = (" " + restante + " ").indexOf(" " + chave + " ");
      return { chave, modelo, indice };
    })
    .filter((item) => item.indice >= 0)
    .sort((a, b) => a.indice - b.indice || b.chave.length - a.chave.length);
  const achado = candidatos[0];

  if (!achado) {
    const partes = restante.split(" ").filter(Boolean);
    return { marca, modelo: partes.slice(0, 2).join(" "), versao: partes.slice(2).join(" ") };
  }

  const indice = restante.indexOf(achado.chave);
  const versao = limparVersaoDocumento(restante.slice(indice + achado.chave.length));
  return { marca, modelo: achado.modelo, versao };
}
function classificarCombustivel(valor) {
  const texto = normalizar(valor);
  const temEletrico = /ELETRIC|ELECTRIC/.test(texto);
  const temCombustao = /GASOLINA|ETANOL|ALCOOL|FLEX|DIESEL/.test(texto);

  if (/HIBRID|HYBRID|PHEV|MHEV|\bHEV\b/.test(texto)) return "hibrido";
  if (temEletrico && temCombustao) return "hibrido";
  if (temEletrico) return "eletrico";
  if (/DIESEL/.test(texto)) return "diesel";
  if (/FLEX|ALCOOL GASOLINA|GASOLINA ALCOOL/.test(texto)) return "flex";
  if (/ETANOL|ALCOOL/.test(texto)) return "etanol";
  if (/GASOLINA/.test(texto)) return "gasolina";
  return "";
}

function detectarCombustivel(texto, linhas, descricao = "") {
  const aposRotulo = buscarAposRotulo(linhas, ["COMBUSTIVEL"]);
  const peloCampo = classificarCombustivel(aposRotulo);
  if (peloCampo) return peloCampo;

  const pelaVersao = normalizar(descricao);
  if (/\bT\dH\b|PHEV|MHEV|\bHEV\b|HIBRID|HYBRID/.test(pelaVersao)) return "hibrido";
  if (/\bEV\b|ELETRIC|ELECTRIC/.test(pelaVersao)) return "eletrico";

  // Sem uma indicação confiável no campo de combustível ou na versão,
  // deixa em branco para revisão manual em vez de inferir pelo documento inteiro.
  return "";
}

function detectarCambio(texto, linhas) {
  const rotulo = buscarAposRotulo(linhas, ["CAMBIO", "TRANSMISSAO"]);
  const valor = normalizar([rotulo, texto].filter(Boolean).join(" "));
  if (/AUTOMATIC|AUTOMATIZ|\bAUT\b|\bAT\b|CVT|DSG|S TRONIC|TIPTRONIC|DCT|POWERSHIFT/.test(valor)) return "automatico";
  if (/MANUAL|MECANIC|\bMT\b/.test(valor)) return "manual";
  return "";
}

function contemExpressao(texto, expressao) {
  const alvo = " " + normalizar(texto) + " ";
  const termo = " " + normalizar(expressao) + " ";
  return alvo.includes(termo);
}

function inferirVeiculoDoTexto(texto) {
  const normalizado = normalizar(texto);
  const linhas = linhasDocumento(texto);
  const marcas = Object.keys(DATA.veiculos);
  const variantes = [];
  marcas.forEach((marca) => variantes.push([normalizar(marca), marca]));
  Object.entries(ALIASES_MARCA).forEach(([alias, marca]) => variantes.push([normalizar(alias), marca]));

  const candidatos = [];
  for (const [chaveMarca, marca] of variantes) {
    if (!contemExpressao(normalizado, chaveMarca)) continue;
    const modelos = modelosDaMarca(marca)
      .map(({ modelo }) => ({ modelo, chave: normalizar(modelo) }))
      .filter(({ chave }) => contemExpressao(normalizado, chave))
      .sort((a, b) => {
        const ia = normalizado.indexOf(a.chave);
        const ib = normalizado.indexOf(b.chave);
        if (ia !== ib) return ia - ib;
        return b.chave.length - a.chave.length;
      });
    candidatos.push({
      marca,
      chaveMarca,
      modelo: modelos[0]?.modelo || "",
      chaveModelo: modelos[0]?.chave || "",
      score: (modelos[0] ? 100 : 10) + chaveMarca.length + (modelos[0]?.chave.length || 0),
    });
  }

  const melhor = candidatos.sort((a, b) => b.score - a.score)[0];
  if (!melhor) return { marca: "", modelo: "", versao: "" };

  let versao = "";
  if (melhor.chaveModelo) {
    const linhaVeiculo = linhas
      .map((linha) => ({ original: linha, normalizada: normalizar(linha) }))
      .find(({ normalizada: linha }) =>
        linha.includes(melhor.chaveModelo) &&
        (linha.includes(melhor.chaveMarca) || Object.entries(ALIASES_MARCA)
          .some(([alias, marca]) => marca === melhor.marca && linha.includes(normalizar(alias)))),
      ) || linhas
        .map((linha) => ({ original: linha, normalizada: normalizar(linha) }))
        .find(({ normalizada: linha }) => linha.includes(melhor.chaveModelo));

    if (linhaVeiculo) {
      const idx = linhaVeiculo.normalizada.indexOf(melhor.chaveModelo);
      versao = limparVersaoDocumento(
        linhaVeiculo.normalizada.slice(idx + melhor.chaveModelo.length),
      );
      versao = versao.replace(/\b(?:19|20|21)\d{2}\b.*$/, "").trim();
    }
  }

  return { marca: melhor.marca, modelo: melhor.modelo, versao };
}

function extrairDadosCRLV(texto) {
  const linhas = linhasDocumento(texto);
  const descricao = buscarAposRotulo(linhas, ["MARCA MODELO VERSAO", "MARCA / MODELO / VERSAO"]);
  const peloRotulo = descricao ? interpretarDescricao(descricao) : { marca: "", modelo: "", versao: "" };
  const peloTexto = inferirVeiculoDoTexto(texto);

  const rotuloConfiavel = Boolean(
    DATA.veiculos[peloRotulo.marca] &&
    categoriaDoModelo(peloRotulo.marca, peloRotulo.modelo)
  );
  const marcaValida = rotuloConfiavel ? peloRotulo.marca : peloTexto.marca || peloRotulo.marca;
  const modeloValido = rotuloConfiavel
    ? peloRotulo.modelo
    : peloTexto.modelo || peloRotulo.modelo;

  const dados = {
    marca: marcaValida,
    modelo: modeloValido,
    versao: rotuloConfiavel
      ? peloRotulo.versao || peloTexto.versao
      : peloTexto.versao || peloRotulo.versao,
    anoModelo: extrairAnoModelo(texto, linhas),
    combustivel: "",
    cambio: "",
  };
  dados.combustivel = detectarCombustivel(
    texto,
    linhas,
    [dados.versao, descricao].filter(Boolean).join(" "),
  );
  dados.cambio = detectarCambio([dados.versao, descricao, texto].filter(Boolean).join("\n"), linhas);
  return dados;
}
async function textoPdf(arquivo) {
  const dados = new Uint8Array(await arquivo.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data: dados }).promise;
  const paginas = [];
  try {
    for (let numero = 1; numero <= pdf.numPages; numero += 1) {
      const pagina = await pdf.getPage(numero);
      const conteudo = await pagina.getTextContent();
      const itens = conteudo.items
        .filter((item) => "str" in item && item.str && "transform" in item)
        .map((item) => ({ texto: item.str.trim(), x: item.transform[4], y: item.transform[5] }))
        .sort((a, b) => b.y - a.y || a.x - b.x);
      const linhas = [];
      for (const item of itens) {
        const ultima = linhas[linhas.length - 1];
        if (ultima && Math.abs(ultima.y - item.y) <= 2.5) ultima.itens.push(item);
        else linhas.push({ y: item.y, itens: [item] });
      }
      paginas.push(linhas.map((linha) =>
        linha.itens.sort((a, b) => a.x - b.x).map((item) => item.texto).join(" "),
      ).join("\n"));
    }
    return paginas.join("\n");
  } finally {
    await pdf.cleanup();
  }
}

function textoPareceDocumento(texto) {
  const valor = normalizar(texto);
  return ["RENAVAM", "MARCA MODELO", "CHASSI", "COMBUSTIVEL"]
    .filter((sinal) => valor.includes(sinal)).length >= 2;
}
async function criarWorkerOCR(onProgress) {
  if (!window.Tesseract) throw new Error("Motor OCR não carregou.");
  const worker = await window.Tesseract.createWorker("por", window.Tesseract.OEM?.LSTM_ONLY || 1, {
    workerPath: chrome.runtime.getURL("vendor/tesseract/worker.min.js"),
    corePath: chrome.runtime.getURL("vendor/tesseract/tesseract-core-lstm.wasm.js"),
    langPath: chrome.runtime.getURL("vendor/tessdata/"),
    workerBlobURL: false,
    logger: (mensagem) => {
      if (mensagem?.status === "recognizing text" && Number.isFinite(mensagem.progress)) {
        onProgress?.(Math.round(mensagem.progress * 100));
      }
    },
  });
  await worker.setParameters({
    tessedit_pageseg_mode: window.Tesseract.PSM?.AUTO || 3,
    preserve_interword_spaces: "1",
    user_defined_dpi: "300",
  });
  return worker;
}

async function imagemParaCanvas(arquivo) {
  const bitmap = await createImageBitmap(arquivo);
  try {
    const maior = Math.max(bitmap.width, bitmap.height);
    const escala = Math.min(2400, Math.max(1800, maior)) / maior;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * escala));
    canvas.height = Math.max(1, Math.round(bitmap.height * escala));
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}
async function ocrImagem(arquivo, onProgress) {
  const worker = await criarWorkerOCR(onProgress);
  try {
    const canvas = await imagemParaCanvas(arquivo);
    const resultado = await worker.recognize(canvas, { rotateAuto: true });
    return resultado.data.text || "";
  } finally {
    await worker.terminate();
  }
}

async function ocrPdf(arquivo, onProgress) {
  const dados = new Uint8Array(await arquivo.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data: dados }).promise;
  const worker = await criarWorkerOCR(onProgress);
  const paginas = [];
  try {
    const limite = Math.min(pdf.numPages, 2);
    for (let numero = 1; numero <= limite; numero += 1) {
      const pagina = await pdf.getPage(numero);
      const viewport = pagina.getViewport({ scale: 2.2 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d", { alpha: false });
      await pagina.render({ canvasContext: ctx, viewport }).promise;
      const resultado = await worker.recognize(canvas, { rotateAuto: true });
      paginas.push(resultado.data.text || "");
    }
    return paginas.join("\n");
  } finally {
    await worker.terminate();
    await pdf.cleanup();
  }
}
function statusDocumento(texto, tipo = "") {
  const el = $("documento-status");
  el.hidden = false;
  el.className = "status" + (tipo ? " " + tipo : "");
  el.textContent = texto;
}

function selecionarValor(select, valor) {
  if (!valor) return false;
  const alvo = normalizar(valor);
  const option = [...select.options].find((item) => normalizar(item.value) === alvo);
  if (!option) return false;
  select.value = option.value;
  return true;
}

function aplicarDocumento(dados) {
  if (dados.marca && selecionarValor($("marca"), dados.marca)) {
    preencherModelos($("marca").value, dados.modelo || "");
  }
  if (dados.modelo && $("marca").value && !$("modelo").value) {
    preencherModelos($("marca").value, dados.modelo);
  }
  if (dados.versao) $("versao").value = dados.versao;
  if (dados.anoModelo) $("ano-modelo").value = String(dados.anoModelo);
  selecionarValor($("combustivel"), dados.combustivel);
  selecionarValor($("cambio"), dados.cambio);
  atualizarEnquadramento();
  atualizarAvisoIdade();

  return {
    marca: $("marca").value,
    modelo: $("modelo").value,
    versao: $("versao").value.trim(),
    anoModelo: Number($("ano-modelo").value) || null,
    combustivel: $("combustivel").value,
    cambio: $("cambio").value,
    categoria: $("categoria").value,
  };
}

function limparParaNovoDocumento() {
  $("marca").value = "";
  preencherModelos("");
  $("versao").value = "";
  $("ano-modelo").value = "";
  $("categoria").value = "";
  $("combustivel").value = "";
  $("cambio").value = "";
  $("assistencia").checked = false;

  estado.anos = 1;
  document.querySelectorAll("[data-anos]").forEach((botao) => {
    botao.classList.toggle("ativo", Number(botao.dataset.anos) === 1);
  });

  $("resultado").hidden = true;
  $("planos").innerHTML = "";
  $("acrescimos").innerHTML = "";
  $("erro").hidden = true;
  $("erro").textContent = "";
  $("idade-aviso").hidden = true;
  $("idade-aviso").textContent = "";
  $("enquadramento").textContent = "Selecione marca e modelo.";
  $("documento-status").hidden = true;
  $("documento-status").textContent = "";
}

function arquivoDocumentoAceito(arquivo) {
  if (!arquivo) return false;
  const nome = String(arquivo.name || "").toLowerCase();
  return arquivo.type === "application/pdf" ||
    /^image\/(jpeg|png|webp)$/.test(arquivo.type || "") ||
    /\.(pdf|jpe?g|png|webp)$/.test(nome);
}

async function processarNovoDocumento(arquivo) {
  if (!arquivoDocumentoAceito(arquivo)) {
    statusDocumento("Formato não aceito. Envie PDF, JPG, PNG ou WEBP.", "erro");
    return;
  }
  limparParaNovoDocumento();
  await lerDocumento(arquivo);
}

async function lerDocumento(arquivo) {
  statusDocumento("Lendo documento…");
  try {
    let texto = "";
    if (arquivo.type === "application/pdf" || arquivo.name.toLowerCase().endsWith(".pdf")) {
      texto = await textoPdf(arquivo);
      if (!textoPareceDocumento(texto)) {
        statusDocumento("PDF sem texto suficiente. Iniciando OCR local…");
        texto = await ocrPdf(arquivo, (p) => statusDocumento("Lendo documento com OCR… " + p + "%"));
      }
    } else {
      texto = await ocrImagem(arquivo, (p) => statusDocumento("Lendo documento com OCR… " + p + "%"));
    }

    if (normalizar(texto).length < 40) throw new Error("Não foi possível extrair texto suficiente.");
    const dados = extrairDadosCRLV(texto);
    const preenchidos = aplicarDocumento(dados);

    if (!preenchidos.marca || !preenchidos.modelo) {
      console.warn("CRLV lido, mas veículo não identificado:", dados);
      statusDocumento(
        "O texto do documento foi lido, mas não consegui identificar marca e modelo com segurança. Revise manualmente ou tente outra imagem/PDF.",
        "erro",
      );
      return;
    }

    const rotulosCombustivel = {
      gasolina: "Gasolina",
      flex: "Flex",
      etanol: "Etanol",
      diesel: "Diesel",
      hibrido: "Híbrido",
      eletrico: "Elétrico",
    };
    const rotulosCambio = {
      manual: "Manual",
      automatico: "Automático",
    };
    const nomes = [
      preenchidos.marca,
      preenchidos.modelo,
      preenchidos.versao,
      preenchidos.anoModelo ? "Ano/modelo " + preenchidos.anoModelo : "",
      rotulosCombustivel[preenchidos.combustivel] || "",
      rotulosCambio[preenchidos.cambio] || "",
    ].filter(Boolean);
    const faltam = [];
    if (!preenchidos.versao) faltam.push("versão");
    if (!preenchidos.anoModelo) faltam.push("ano/modelo");
    if (!preenchidos.combustivel) faltam.push("combustível");
    if (!preenchidos.cambio && preenchidos.combustivel !== "eletrico") faltam.push("câmbio");

    if (preenchidos.anoModelo && ANO_ATUAL - preenchidos.anoModelo > IDADE_MAXIMA) {
      statusDocumento(
        "Veículo ano/modelo " + preenchidos.anoModelo +
          " não aceito: a Gestauto permite veículos com no máximo 12 anos.",
        "erro",
      );
      return;
    }

    statusDocumento(
      "Preenchido automaticamente: " + nomes.join(" · ") +
        (faltam.length ? ". Revise " + faltam.join(", ") + "." : ". Revise os dados antes de calcular."),
      "ok",
    );
  } catch (erro) {
    console.error("Falha ao ler documento Gestauto:", erro);
    statusDocumento("Não foi possível preencher automaticamente. Você pode continuar pelo preenchimento manual.", "erro");
  }
}
preencherMarcas();

$("marca").addEventListener("change", () => {
  preencherModelos($("marca").value);
  $("categoria").value = "";
  atualizarEnquadramento();
});
$("modelo").addEventListener("change", atualizarEnquadramento);
$("combustivel").addEventListener("change", atualizarEnquadramento);

document.querySelectorAll("[data-anos]").forEach((botao) => {
  botao.addEventListener("click", () => {
    estado.anos = Number(botao.dataset.anos);
    document.querySelectorAll("[data-anos]").forEach((item) => item.classList.toggle("ativo", item === botao));
    $("resultado").hidden = true;
  });
});

$("calcular").addEventListener("click", calcular);
$("ano-modelo").addEventListener("input", atualizarAvisoIdade);

$("documento").addEventListener("change", () => {
  const arquivo = $("documento").files?.[0];
  if (arquivo) processarNovoDocumento(arquivo);
  $("documento").value = "";
});

const uploadArea = $("upload-area");
["dragenter", "dragover"].forEach((evento) => {
  uploadArea.addEventListener(evento, (e) => {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.add("arrastando");
  });
});
["dragleave", "drop"].forEach((evento) => {
  uploadArea.addEventListener(evento, (e) => {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.remove("arrastando");
  });
});
uploadArea.addEventListener("drop", (e) => {
  const arquivo = e.dataTransfer?.files?.[0];
  if (arquivo) processarNovoDocumento(arquivo);
});
