# Visão geral, funcionalidades e limites

## Objetivo

A extensão acelera a prospecção manual de veículos particulares no Webmotors, OLX e Facebook Marketplace. Ela lê informações que já estão visíveis, organiza anúncios, prepara contatos e evita trabalho repetitivo.

As plataformas não expõem de forma geral o telefone de vendedores particulares para coleta automática. A extensão respeita esse limite: ela não faz scraping autônomo e depende da navegação e das ações da colaboradora.

## Webmotors

### Anúncios

- Lê marca, modelo, versão, ano, quilometragem, preço, localização, vendedor e telefone quando visível.
- Leva até a área de contato ou até o botão de revelar telefone.
- Salva o anúncio na lista local.
- Abre o WhatsApp com mensagem preparada quando existe telefone completo.
- Preenche o formulário de contato usando a configuração da extensão, sem enviar.
- Limpa valores pré-carregados pelo site somente depois de uma ação explícita da colaboradora.
- Mantém o painel móvel e fixável.

### Buscas

- Destaca anúncios compatíveis com os critérios configurados.
- Aplica ano, preço e quilometragem às URLs quando a plataforma oferece esses filtros.

## OLX

- Reconhece anúncios individuais nos formatos de URL suportados.
- Lê dados estruturados da página e usa texto visível como alternativa.
- Salva anúncios sem conflitar com identificadores do Webmotors.
- Destaca resultados compatíveis com os critérios.
- Leva até o telefone, botão de revelar número ou chat.
- Relê a página depois que o número é revelado.
- Usa o botão oficial de WhatsApp quando disponível, sem enviar mensagem automaticamente.
- Reconhece indicadores empresariais, como `Ltda.`, multimarcas, revenda e concessionária.
- Mantém painel no chat da OLX e permite reler a conversa pelo botão **↻**.

## Facebook Marketplace e Messenger

- Captura título, preço, ano, quilometragem, localização, descrição, vendedor e identificador quando visíveis.
- Salva o item como `Facebook Marketplace`.
- Prepara a mensagem inicial no campo do vendedor sem clicar em enviar.
- Acompanha navegação interna entre anúncios.
- Exibe painel nos chats do Facebook Marketplace, `facebook.com/messages` e `messenger.com`.
- Relê telefones no chat somente quando a colaboradora clica em **↻**, evitando travamento por observação contínua.
- Mostra bolinhas locais na lista do Messenger: verde para mensagem identificada, roxa para reativação e vermelha com a quantidade de dias sem mensagem.
- Oferece no modal o botão **Preparar reativação**, que preenche a mensagem configurada sem enviá-la.

## Lista e configurações

- Lista anúncios com filtros, status, contador do dia e atalho de WhatsApp.
- Exporta CSV para relatório simples.
- Exporta e importa backup JSON com anúncios, status e configurações.
- Abre buscas rápidas no Webmotors e na OLX.
- Configura dados da colaboradora, mensagens e critérios de marca, modelo, versão, localização, ano, preço, quilometragem, combustível, tipo de veículo e anunciante.

## O que a extensão não faz

- Não navega ou coleta anúncios autonomamente em segundo plano.
- Não envia mensagens de WhatsApp, formulário, OLX ou Facebook automaticamente.
- Não confirma envio, entrega ou resposta de WhatsApp.
- Não revela telefone que a plataforma ainda mantém oculto.
- Não garante que um número de rastreamento do Webmotors seja um WhatsApp válido.
- Na versão 1.8.0, a lista de prospecções é compartilhada quando a extensão está vinculada ao dashboard; itens locais continuam pendentes quando não há conexão. O backup JSON continua disponível.

## Limitações conhecidas

- Mudanças de layout podem exigir atualização dos seletores e regras de leitura.
- Telefones de pessoa física normalmente só ficam disponíveis após ação da usuária ou dentro da conversa.
- Na OLX, cidade pode não ser aplicada à busca porque a plataforma usa regiões próprias na URL.
- A extensão converte slugs especiais, como Chevrolet para `gm-chevrolet` e Volkswagen para `vw-volkswagen`.
- Os números internos configurados no código são ignorados intencionalmente.
- O clique em **Abrir WhatsApp** registra abertura/preparação, não envio real.
- As bolinhas do Messenger ficam neste perfil do Chrome; elas não criam lead nem sincronizam um cadastro entre computadores.
