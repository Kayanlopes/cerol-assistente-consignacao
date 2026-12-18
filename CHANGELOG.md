## 1.8.2 — 19/11/2026

- Ao abrir as configurações, confirma novamente o vínculo individual com a Central de Consignação.
- Exibe sucesso somente após validação no servidor, ou erro específico para conexão revogada, expirada ou indisponível.
- A comunicação autenticada passa a registrar o último uso no painel, permitindo verificar o vínculo sem confundir geração de chave com conexão.
- Não altera anúncios locais nem reatribui filas antigas.

## 1.8.1 — 19/11/2026

- Configurações: ambiente fixo em Produção, sem opção operacional de HML.
- Novo cartão de conexão com identidade, status e opção de mostrar/ocultar a chave.
- Proteção contra transmissão de dados de vínculos antigos de homologação; é necessário novo pareamento em Produção.
- Testes de identidade, destino único e compatibilidade com a central compartilhada.

## 1.8.0 - 17/11/2026

- Conexão individual da extensão ao dashboard, identidade verificada e token revogável.
- Lista central compartilhada de anúncios, deduplicação por concessionária/plataforma/anúncio e status sincronizados.
- Armazenamento offline local preservado; registros sem identidade não são enviados.
- Eventos pendentes vinculados ao usuário de origem; não migram silenciosamente para outra pessoa.
- Atualização da documentação, correção de referências antigas e teste automatizado do service worker.
- Exige a migração `consignacao_central_multi_tenant` e publicação do endpoint no HML antes da distribuição.

## 1.7.10 — 24/10/2026

- Protege a fila de abertura de WhatsApp contra sobrescritas concorrentes e processa até 25 reenvios por alarme.
- Adiciona timeout para o webhook e preserva eventos pendentes até confirmação do recebimento.
- Limita apenas indicadores finalizados do Facebook, preservando reativações preparadas para envio.
- Exibe erro real quando o armazenamento local não consegue salvar anúncios; nenhum anúncio é apagado automaticamente.

## 1.7.9 — 15/10/2026

- Corrige a análise de média de mercado da Webmotors em buscas de motos.
- O script de mercado passa a carregar também nas rotas /motos, /motos-usadas e /motos-novas, além das variações de filtros dessas páginas.
- Amplia também a cobertura das rotas de carros para tolerar mudanças equivalentes de URL da Webmotors.

# Histórico de versões

## 1.7.8 — 13/10/2026

- Corrige a leitura de anúncios em buscas manuais do Webmotors quando existe um critério salvo de outro modelo da mesma marca.
- Um critério salvo, por exemplo Volkswagen Polo, não é mais aplicado por engano a uma busca de Volkswagen Amarok apenas porque a marca coincide.
- A análise de mercado volta a usar os cards visíveis da página quando marca e modelo do critério não correspondem à busca atual.

## 1.7.7 — 01/10/2026

- Corrige a categoria Especial no Cálculo Gestauto.
- Especial passa a usar exatamente a mesma base de preços do Premium.
- Remove o acréscimo específico de R$ 600 para veículos Especial.
- O LMR de veículos Especial passa a ser exibido como Sob consulta em todos os planos.
- O resumo do resultado identifica Base Premium · Especial · LMR sob consulta.

## 1.7.6 — 01/10/2026

- Corrige o enquadramento da logo Cerol no Cálculo Gestauto para não cortar a arte.
- Permite selecionar ou arrastar e soltar CRLV em PDF, JPG, PNG ou WEBP na área de documento.
- Ao carregar um novo documento na mesma aba, limpa veículo, categoria, combustível, câmbio, assistência, vigência e resultado anteriores antes de preencher o novo carro.
- Adiciona o campo Ano/modelo ao formulário e tenta preenchê-lo automaticamente pelo CRLV.
- Bloqueia o cálculo para veículos com mais de 12 anos, usando o ano/modelo como referência.
- Mostra aviso imediato quando o veículo ultrapassa o limite de 12 anos.

## 1.7.5 — 01/10/2026

- Deixa o campo Valor original da tabela com o mesmo tamanho e destaque visual do LMR.

## 1.7.4 — 01/10/2026

- Remove a linha Base antes dos acréscimos dos cards de resultado Gestauto.
- Renomeia Custo Gestauto para Custo com todos os opcionais escolhidos Gestauto.
- Deixa o LMR mais recuado e visualmente secundário dentro de cada plano.

## 1.7.3 — 01/10/2026

- Corrige o valor sugerido ao cliente no Cálculo Gestauto.
- O custo final Gestauto continua sendo a base do plano somada aos acréscimos aplicáveis.
- O valor cobrado do cliente passa a respeitar mínimo de 30% acima do custo final Gestauto.
- Quando o valor original da tabela ficar abaixo dessa regra, o calculador mostra o valor original apenas como referência e eleva o valor sugerido ao mínimo comercial.
- A regra de 30% também passa a ser aplicada aos planos elétricos.

## 1.7.2 — 01/10/2026

- Corrige falso positivo de veículo elétrico quando o CRLV informa combinação de combustíveis como Gasolina/Elétrico.
- Combinações combustão + elétrico e siglas PHEV, MHEV, HEV e versões como T5H passam a ser classificadas como Híbrido.
- Evita inferir combustível pelo documento inteiro quando o campo Combustível não é confiável; nesses casos exige revisão manual.
- Híbridos continuam exigindo o preenchimento do câmbio antes do cálculo.
- Elétricos puros continuam usando Electric X / Electric Plus sem exigir câmbio convencional.
- O status da leitura passa a mostrar o combustível e o câmbio realmente identificados.

## 1.7.1 — 01/10/2026

- Corrige o preenchimento automático do Cálculo Gestauto após leitura de CRLV.
- Torna a identificação de marca/modelo/versão resistente a aliases e formatos reais de CRLV, como I/MMC, VW, GM e M.BENZ.
- Procura marca e modelo em todo o texto quando o bloco MARCA / MODELO / VERSÃO não é extraído corretamente.
- Melhora a identificação de combustível e câmbio por rótulo, versão e abreviações como AUT, AT, CVT e DSG.
- Evita marcar a leitura como sucesso quando texto foi extraído, mas marca/modelo não foram identificados.
- O Cálculo Gestauto agora abre em uma guia normal do Chrome em vez de janela popup.

## 1.7.0 — 01/10/2026

- Adiciona a funcionalidade **Cálculo Gestauto** ao popup principal da extensão.
- Cria janela própria para informar marca, modelo, versão, combustível, câmbio, categoria e vigência.
- Usa a tabela de marcas/modelos fornecida para enquadrar veículos como Nacional, Especial, Premium ou Luxo.
- Calcula Câmbio, Futura e Excellence para 1 ou 2 anos com custo Gestauto, valor sugerido, LMR e acréscimos.
- Aplica acréscimos de Assistência 24h, híbrido, câmbio automático e especiais conforme a proposta fornecida.
- Adiciona cálculo separado para Electric X e Electric Plus.
- Permite upload de CRLV em PDF ou imagem para preenchimento automático dos dados do veículo.
- PDFs digitais usam PDF.js local; imagens/PDFs escaneados usam OCR Tesseract local em português.
- Mantém preenchimento manual e categoria editável para revisão de casos ambíguos.

## 1.6.11 — 24/09/2026

- Reduz o tamanho da logo Cerol no cabeçalho do painel para evitar corte visual.

## 1.6.10 — 24/09/2026

- Restaura a rolagem interna do painel com scrollbar fina, discreta e arredondada.
- Reserva espaço inferior para o botão flutuante não ficar sobre o fundo do painel.
- Corrige o enquadramento da logo Cerol, adicionando margem ao viewBox para evitar cortes.
- Aumenta levemente a área visual da marca no cabeçalho.

## 1.6.9 — 24/09/2026

- Remove a rolagem interna do painel de mercado e permite que o card cresça com todo o conteúdo.
- Substitui o texto Cerol Car no cabeçalho pela logo oficial Cerol em branco.
- Adiciona a logo SVG como recurso acessível da extensão para Webmotors e OLX.
- Mantém o texto Mercado ao lado da marca para identificar a função do painel.

## 1.6.8 — 24/09/2026

- Substitui o painel sempre aberto por um ícone flutuante de mercado.
- O ícone pode ser arrastado para qualquer posição da tela e salva a posição no navegador.
- Um clique no ícone abre ou fecha a visualização completa do painel.
- Adiciona botão de fechar no cabeçalho do painel.
- Ajusta o layout mobile para evitar sobreposição entre painel e botão flutuante.

## 1.6.7 — 24/09/2026

- Adiciona o avaliador manual do veículo dentro do painel de mercado.
- Permite informar ano e quilometragem do carro que será anunciado.
- Calcula um valor recomendado de anúncio com peso maior para comparáveis próximos em ano e KM.
- Mantém remoção de preços fora da curva e reduz o peso de anúncios sem ano/KM compatíveis.
- Exibe confiança da estimativa e quantidade de comparáveis próximos.
- O valor é recalculado automaticamente quando novos anúncios entram na amostra.

## 1.6.6 — 24/09/2026

- Substitui o corte de KM baseado na mediana por detecção automática de ponto de quebra.
- Ordena os anúncios por quilometragem e testa diferentes divisões da amostra.
- Escolhe o corte que melhor separa dois níveis de preço, sem limite fixo de KM.
- Mantém mínimo de amostra dos dois lados e remoção de preços fora da curva.
- Exibe se a separação encontrada é forte, moderada ou fraca.

## 1.6.5 — 24/09/2026

- Adiciona bloco de mercado por quilometragem com duas faixas de preço.
- O corte é calculado pela KM mediana da amostra e arredondado para blocos de 10.000 km.
- Exibe a média de preço até o corte e acima do corte, com quantidade de anúncios em cada faixa.
- Exige pelo menos 3 anúncios em cada faixa para exibir uma média confiável.
- Remove preços fora da curva também dentro de cada faixa de KM antes de calcular a média.

## 1.6.4 — 24/09/2026

- Adiciona ícones de informação aos indicadores do painel de mercado.
- Explica Mercado ajustado, Média bruta, Mediana, Anúncios, Confiança, KM alvo, KM mediana e cobertura de KM.
- Os tooltips funcionam por hover e foco, sem deslocar os valores do painel.

## 1.6.3 — 24/09/2026

- Corrige contagem inflada de anúncios quando um mesmo card possui vários links internos.
- Deduplica comparáveis pela URL canônica do anúncio na Webmotors e OLX.
- Impede que o leitor suba para blocos que englobam vários cards ou o filtro lateral.
- Evita duplicação dos selos de preço nos cards.
- Ignora parcelas mensais ao identificar o preço principal do veículo.
- Reinicia a amostra quando os filtros alteram a URL sem recarregar a página.

## 1.6.2 — 24/09/2026

- Reforça a leitura de quilometragem nos cards da Webmotors e OLX.
- Lê `innerText`, `textContent`, `aria-label` e `title` para encontrar KM mesmo quando o layout separa os elementos.
- Aceita formatos como `93.005 Km`, `105000 km`, `45 mil km` e rótulos de quilometragem.
- Exibe no painel quantos anúncios usados tiveram quilometragem reconhecida.
- Usa a leitura reforçada também no destaque dos cards e no cálculo ponderado.

## 1.6.1 — 24/09/2026

- Corrige buscas abertas manualmente que não correspondem a nenhum critério salvo.
- Não reutiliza mais o primeiro critério cadastrado como fallback, evitando rejeitar todos os anúncios da página.
- Adiciona fallback visual para os cards da Webmotors usando preço, ano e quilometragem.
- Melhora a identificação do container completo do anúncio e a deduplicação dos cards.

## 1.6.0 — 24/09/2026

- Adiciona análise de mercado automática nas buscas da Webmotors e OLX.
- Calcula média bruta, mediana e preço de mercado ajustado.
- Remove anúncios com preço fora da curva pelo intervalo interquartil (IQR).
- Dá mais peso a anúncios com versão, ano e quilometragem mais próximos do carro-alvo.
- Mostra confiança da amostra, KM alvo, KM mediana e quantidade de comparáveis válidos.
- Marca os cards como abaixo do mercado, na média ou acima do mercado.
- Atualiza a análise conforme novos anúncios são carregados na página.

## 1.5.13 — 04/09/2026

- Corrige a variável `{{veiculo}}` na reativação do Facebook para usar o ano e o modelo da conversa.
- Ignora o título do próprio modal da extensão ao montar a mensagem.

## 1.5.12 — 04/09/2026

- Restaura os avatares nativos do Messenger: os indicadores não alteram mais a estrutura interna da lista.
- Desenha bolinhas somente dentro da área realmente visível da lista e aguarda o scroll ser aplicado antes de medir a posição.

## 1.5.11 — 04/09/2026

- Move as bolinhas para o contêiner do avatar, eliminando marcadores soltos no cabeçalho durante o scroll.
- Interpreta “sem” e “semana(s)” da lista do Messenger como semanas para marcar conversas antigas em vermelho.

## 1.5.10 — 04/09/2026

- Corrige o posicionamento das bolinhas durante a rolagem da lista do Messenger.
- Atualiza os indicadores no próprio scroll interno, sem aguardar o ciclo de atualização periódica.

## 1.5.9 — 04/09/2026

- Preserva o estado de conversa parada ao preparar uma reativação no Facebook.
- Corrige a bolinha roxa quando o Messenger altera a prévia da lista para “1 min” antes do envio ser reconhecido.
- Adiciona **Confirmar reativação enviada** como recuperação manual para mensagens já enviadas.

## 1.5.8 — 04/09/2026

- Corrige o título usado pelo botão de reativação no Facebook.
- Ignora rótulos globais como “Notificações” e prioriza a linha do veículo na conversa.
- Usa “veículo” como alternativa segura quando o título não estiver disponível.

## 1.5.7 — 04/09/2026

- Mostra bolinha vermelha em toda conversa do Messenger parada há 1+ dia, mesmo sem preview “Você:”.
- Exibe os dias de inatividade na bolinha vermelha.
- Adiciona botão **Preparar reativação** no modal do chat do Facebook.
- Adiciona mensagem de reativação configurável nas Opções.
- Mantém o preenchimento e o envio manual: o botão não envia mensagem.

## 1.5.6 — 04/09/2026

- Adiciona indicadores visuais locais na lista do Facebook Messenger.
- Verde: mensagem do time identificada.
- Roxa: mensagem manual enviada para reativar uma conversa parada.
- Vermelha: conversa com mensagem do time e pelo menos um dia sem nova mensagem; exibe os dias.
- Mantém o recurso fora do cadastro de leads, Chatwoot e banco de leads do Marketplace.

## 1.5.5 — 01/09/2026

- Cria `DOCUMENTACAO.md` como índice oficial para pessoas e IAs.
- Mantém o `README.md` como apresentação rápida e instrução inicial.
- Separa visão geral, operação, atualizações, arquitetura, segurança, testes e suporte em documentos temáticos numerados.
- Cria este `CHANGELOG.md` exclusivamente para o histórico de versões.
- Registra qual documento deve ser consultado para cada tipo de tarefa.
- Preserva as regras de Google Drive, backup, n8n, Supabase e validação real dos marketplaces.

## 1.5.4 — 28/08/2026

- Corrige o painel do chat no Facebook/Messenger para montá-lo dentro do corpo da página.
- Recoloca o painel caso a interface React recrie a tela da conversa.
- Mantém a leitura de telefone no Facebook sob ação manual pelo botão de recarregar, evitando observação contínua do chat.
