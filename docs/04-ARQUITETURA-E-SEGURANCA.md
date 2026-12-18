# Arquitetura, integrações, dados e segurança

> **Atualizado em 17/12/2026:** desde o corte de 11/12/2026 a produção não usa mais o Supabase. Dados, login e arquivos estão no banco próprio (`cerol_core` no `cerol-postgres17`, via `https://cerol-api.kayancassariego.com.br`); o Supabase `qauyfsjgtdeptwchgszc` está congelado, só para rollback. Onde este documento diz "Supabase", leia "`cerol-api` / `cerol_core`": tabelas, RPCs, migrations e nomes de credenciais continuam os mesmos. Estado completo na seção "Estado atual da produção" do `AGENTS.md`.

## Fluxo

```text
Marketplace ou chat
        ↓
content script da plataforma
        ↓
common.js e painel
        ↓
background.js
   ↙             ↘
armazenamento     webhook n8n
local                  ↓
                    Supabase
```

## Arquivos principais

| Arquivo | Responsabilidade |
|---|---|
| `manifest.json` | Versão, permissões e páginas atendidas |
| `background.js` | Armazenamento, deduplicação, atualização e fila de reenvio |
| `common.js` | Utilitários, busca, telefone, templates e eventos |
| `content-listing.js` | Anúncios do Webmotors |
| `content-olx.js` | Anúncios da OLX |
| `content-facebook.js` | Anúncios do Facebook Marketplace |
| `content-chat.js` | Chats do Webmotors, OLX, Facebook e Messenger |
| `content-search.js` | Destaques nos resultados |
| `lista.html` / `lista.js` | Lista, status, CSV e backup |
| `options.html` / `options.js` | Configuração e critérios |
| `release.json` | Versão liberada para atualização interna |

## Estado local

O `chrome.storage.local` mantém:

- `anuncios`;
- `config`;
- `painelPos`;
- `registrosWhatsAppPendentes`;
- `atualizacaoLocalCandidata`.

Trocar a pasta carregada pode criar outro identificador de extensão e outro armazenamento. O backup JSON é o caminho de migração.

## Registro de abertura do WhatsApp

Endpoint:

`POST https://n8n.kayancassariego.com.br/webhook/consignacao-whatsapp-aberto`

A extensão envia os dados disponíveis do evento: identificador, horário, colaboradora, plataforma, anúncio/conversa, veículo, URL e origem do clique. O evento entra primeiro na fila local; em falha de rede ou servidor, o `background.js` tenta novamente usando o mesmo identificador.

Workflow canônico:

`..\n8n\workflow-consignacao-registrar-abertura-whatsapp.json`

Ele valida e normaliza a entrada, aplica valores defensivos para dados ausentes de chats e grava idempotentemente em `public.consignacao_whatsapp_eventos`.

O workflow `workflow-consignacao-confirmar-d1-chatwoot.json` é separado. Ele exige evidência do histórico do Chatwoot antes de confirmar a primeira mensagem humana e iniciar a régua. Um clique registrado pela extensão não substitui essa evidência.

## Segurança e limites

- A extensão não contém credencial `service_role`.
- A credencial do Supabase permanece no n8n.
- O endpoint aceita somente os campos previstos e o workflow normaliza a entrada.
- O `idEvento` evita duplicidade durante reenvios.
- O evento comprova abertura/preparação, não entrega de mensagem.
- Telefones internos devem ser filtrados antes de abrir o WhatsApp.
- Alterações no schema exigem revisão coordenada da extensão, workflow, migração e documentação.


## Modelo 1.8.0 — identidade e sincronização central
- O service worker fala com `POST /api/consignacao` no dashboard autorizado, em homologação ou produção.
- O token de vínculo é gerado pelo usuário autenticado no dashboard, armazenado como hash SHA-256 no backend, expira em 30 dias e pode ser revogado.
- A extensão guarda o token em `integracaoConsignacao` dentro de `chrome.storage.local`, **separado de `config`**: o backup JSON não o exporta.
- O backend reconfirma a cada solicitação vínculo, role e situação; não aceita nome/ID informados pelo cliente para atribuição de eventos.
- Os eventos novos são gravados com `cliente_id`, `consignadora_user_id` e `identidade_verificada=true`.
- Os anúncios compartilhados ficam em `consignacao_prospeccoes` com unicidade por `cliente_id, plataforma, anuncio_id`; a lista combina registros compartilhados e locais.
- Sem chave, a extensão pode salvar o anúncio localmente mas **não registra evento de WhatsApp como confirmado**.
- Eventos pendentes não mudam automaticamente de responsável após reconexão com outra conta.
- As tabelas novas exigem RLS e acesso exclusivo pelo backend autenticado; não expor a chave de serviço.
- `workflow-consignacao-registrar-abertura-whatsapp.json` e seu webhook antigo permanecem somente para compatibilidade com instalações 1.7.x durante a transição. Após conferir a migração, desativar o webhook legado para evitar eventos não autenticados.
- A rota legada do dashboard permanece bloqueada para todos os clientes diferentes de Cerol Car, enquanto o MBA ainda não tiver bases operacionais segregadas.
