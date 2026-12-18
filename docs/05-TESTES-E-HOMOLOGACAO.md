# Testes, homologação e solução de problemas

> **Atualizado em 17/12/2026:** desde o corte de 11/12/2026 a produção não usa mais o Supabase. Dados, login e arquivos estão no banco próprio (`cerol_core` no `cerol-postgres17`, via `https://cerol-api.kayancassariego.com.br`); o Supabase `qauyfsjgtdeptwchgszc` está congelado, só para rollback. Onde este documento diz "Supabase", leia "`cerol-api` / `cerol_core`": tabelas, RPCs, migrations e nomes de credenciais continuam os mesmos. Estado completo na seção "Estado atual da produção" do `AGENTS.md`.

## Validação local obrigatória

- `manifest.json` e `release.json` devem ser JSON válidos.
- Todos os arquivos JavaScript devem passar por verificação de sintaxe.
- As versões do manifesto, release, README, documentação e changelog devem coincidir.
- Todos os links Markdown locais devem apontar para arquivos existentes.
- O diretório não deve conter ZIP ou WinRAR de publicação.

## Homologação por plataforma

### Webmotors

- painel aparece no anúncio;
- busca destaca critérios corretamente;
- **Ir para o contato** chega à área certa;
- revelar telefone libera o WhatsApp;
- formulário é preenchido sem envio;
- chat identifica telefone e permite reler.

### OLX

- anúncio e vendedor são identificados;
- botão de contato chega ao número/chat;
- número oculto não libera WhatsApp antes de ser revelado;
- número revelado libera o botão;
- painel continua clicável com menu lateral aberto;
- chat usa o número da conversa atual.

### Facebook Marketplace e Messenger

- painel aparece no anúncio e no chat;
- painel não é removido quando o React recria a tela;
- clicar em **↻** relê o telefone;
- a página permanece responsiva;
- mensagem é preparada sem envio automático.
- mensagem manual enviada mostra bolinha verde;
- mensagem manual enviada após conversa parada há 1+ dia mostra bolinha roxa;
- conversa com mensagem do time e 1+ dia parada mostra bolinha vermelha com dias.
- conversa parada há 1+ dia sem preview “Você:” também mostra a bolinha vermelha;
- bolinhas acompanham o avatar ao rolar a lista interna do Messenger, sem invadir o cabeçalho nem alterar os avatares nativos;
- “1 sem” e “2 semanas” são convertidos em 7 e 14 dias, exibindo bolinha vermelha quando a conversa está parada;
- botão **Preparar reativação** preenche o compositor e não envia sozinho.
- reativação enviada após **Preparar reativação** fica roxa mesmo quando o Messenger altera a prévia para “1 min” antes da confirmação;
- **Confirmar reativação enviada** recupera manualmente um envio já realizado e deixa somente a conversa aberta roxa;
- reativação usa o título do veículo/conversa, nunca rótulos globais do Facebook como “Notificações”.
- reativação usa somente o veículo a partir do ano (por exemplo, “2022 Jeep Compass”), nunca o título do próprio modal da extensão.

## Integração

- um clique novo cria execução no workflow publicado;
- campos ausentes de chat recebem fallback;
- o evento é gravado sem duplicidade no Supabase;
- falha temporária mantém o evento na fila local;
- a abertura não é apresentada como confirmação de envio.

## Solução de problemas

### Painel não aparece

1. Confira se a extensão está ativa e na versão correta em `chrome://extensions`.
2. Confirme a pasta carregada.
3. Compare `manifest.json` e `release.json` na cópia local.
4. Recarregue a extensão e use `Ctrl + R` no site.
5. Confira se a URL está coberta pelo `manifest.json`.

### WhatsApp desabilitado

- Revele o número na plataforma.
- Nos chats, clique em **↻**.
- Confirme DDD e número completo.
- Telefones internos permanecem bloqueados intencionalmente.
- Sem número válido, o painel deve exibir **Número não identificado**.

### Telefone errado

- Verifique números na lista lateral, cabeçalho e mensagens antigas.
- Confirme se o número é da própria colaboradora.
- Preserve uma captura e a URL antes de alterar a regra.
- Teste novamente a conversa aberta depois da correção.

### Erro de campo nulo no n8n

Use o workflow canônico atualizado. O nó **Validar e normalizar evento** deve preencher `colaborador`, `anuncio_id`, `marca`, `modelo`, `versao`, `ano` e `url_anuncio` quando ausentes.

Para testar uma execução antiga com o workflow atual, fixe os dados da entrada e execute os nós atualizados. **Retry execution** pode usar a versão histórica do workflow.

## Critério de conclusão

Uma alteração só está homologada quando existe teste real na plataforma afetada. Sintaxe válida, build ou HTTP 200 não comprovam que o painel apareceu, que o telefone correto foi escolhido ou que uma mensagem foi enviada.
