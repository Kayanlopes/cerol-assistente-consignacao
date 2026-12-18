# Cerol Car · Assistente de Consignação — v1.8.2

Extensão interna para apoiar a prospecção manual de veículos no Webmotors, OLX e Facebook Marketplace. Ela organiza anúncios, prepara contatos e registra aberturas de WhatsApp sem enviar mensagens automaticamente.

## Documentação

- [Índice oficial](DOCUMENTACAO.md)
- [Visão geral e limites](docs/01-VISAO-GERAL.md)
- [Instalação e operação](docs/02-INSTALACAO-E-OPERACAO.md)
- [Atualizações pelo Google Drive](docs/03-ATUALIZACOES-GOOGLE-DRIVE.md)
- [Arquitetura e segurança](docs/04-ARQUITETURA-E-SEGURANCA.md)
- [Testes e solução de problemas](docs/05-TESTES-E-HOMOLOGACAO.md)
- [Histórico de versões](CHANGELOG.md)

## O que ela faz

- Lê dados visíveis de anúncios do Webmotors, OLX e Facebook Marketplace.
- Destaca resultados compatíveis com os critérios configurados.
- Salva anúncios e status em uma lista local.
- Abre buscas filtradas no Webmotors e na OLX.
- Leva até o contato, revela o número por ação da colaboradora e prepara o WhatsApp.
- Preenche formulários e mensagens sem clicar em enviar.
- Identifica telefones visíveis nos chats do Webmotors, OLX, Facebook e Messenger.
- Mostra bolinhas no Messenger: verde para mensagem identificada, roxa para reativação e vermelha com os dias sem mensagem.
- Prepara uma mensagem de reativação pelo modal do Facebook; o envio continua manual e a bolinha fica roxa após a confirmação.
- Exporta CSV e backup JSON.
- Registra a abertura ou preparação do WhatsApp na Central de Consignação com identidade verificada e fila de reenvio.

## Instalação rápida

1. Instale e conecte o Google Drive para computador.
2. Garanta que a pasta compartilhada esteja disponível localmente.
3. Abra `chrome://extensions`.
4. Ative **Modo do desenvolvedor**.
5. Clique em **Carregar sem compactação**.
6. Selecione esta pasta: `extensao-consignacao`.
7. Fixe o ícone da extensão na barra do Chrome.

## Primeiro uso

1. Entre no dashboard Cerol Car → Consignação → Integração da extensão e gere uma chave pessoal.
2. Abra as Configurações da extensão, cole a chave no cartão **Conexão com a Central de Consignação** e clique em **Conectar minha conta**.
3. Confirme a identidade conectada e preencha os dados de retorno e os modelos de mensagem.
4. Cadastre os critérios de busca, abra um anúncio e salve para consignação.
5. Revele ou aguarde o telefone aparecer e revise a mensagem antes do envio manual.

A versão operacional utiliza exclusivamente o ambiente **Produção**. Conexões anteriores com HML precisam ser desvinculadas e refeitas com uma chave de Produção.

Antes de trocar de pasta ou computador, use **Exportar backup**. O CSV não substitui o backup JSON.

## Regra operacional

A extensão nunca confirma envio ou entrega de mensagem. O registro no relatório representa o clique que abriu ou preparou o WhatsApp. A confirmação real precisa vir do histórico do canal utilizado.

## Central compartilhada (v1.8.2)

- A conexão é individual, temporária e usa chave gerada no dashboard autenticado; nunca compartilhe a chave.
- Os novos anúncios ficam na central quando há conexão; sem rede, permanecem locais e são reenviados.
- A lista da extensão une itens compartilhados e locais, sem duplicar anúncio/plataforma.
- A abertura/preparação de WhatsApp só é registrada na central com identidade verificada.
- Eventos anteriores sem identidade são preservados para auditoria, nunca atribuídos automaticamente.
- O backup JSON não exporta a chave da extensão.
- O envio efetivo de mensagens permanece manual e não é comprovado pelo clique.
