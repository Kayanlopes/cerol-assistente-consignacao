# Documentação — Cerol Car · Assistente de Consignação

> **Atualizado em 17/12/2026:** desde o corte de 11/12/2026 a produção não usa mais o Supabase. Dados, login e arquivos estão no banco próprio (`cerol_core` no `cerol-postgres17`, via `https://cerol-api.kayancassariego.com.br`); o Supabase `qauyfsjgtdeptwchgszc` está congelado, só para rollback. Onde este documento diz "Supabase", leia "`cerol-api` / `cerol_core`": tabelas, RPCs, migrations e nomes de credenciais continuam os mesmos. Estado completo na seção "Estado atual da produção" do `AGENTS.md`.

Este é o índice oficial da extensão carregada diretamente pela pasta sincronizada do Google Drive.

## Documentos

- [Visão geral, funcionalidades e limites](docs/01-VISAO-GERAL.md)
- [Instalação, configuração, operação e backup](docs/02-INSTALACAO-E-OPERACAO.md)
- [Atualizações pelo Google Drive](docs/03-ATUALIZACOES-GOOGLE-DRIVE.md)
- [Arquitetura, integrações, dados e segurança](docs/04-ARQUITETURA-E-SEGURANCA.md)
- [Testes, homologação e solução de problemas](docs/05-TESTES-E-HOMOLOGACAO.md)
- [Histórico de versões](CHANGELOG.md)

## Qual documento consultar

| Tipo de tarefa | Leitura obrigatória |
|---|---|
| Explicar o produto ou avaliar uma nova funcionalidade | `README.md` e `docs/01-VISAO-GERAL.md` |
| Instalar, configurar, usar ou migrar a lista | `docs/02-INSTALACAO-E-OPERACAO.md` |
| Publicar uma atualização | `docs/03-ATUALIZACOES-GOOGLE-DRIVE.md` e `CHANGELOG.md` |
| Alterar código, armazenamento, webhook ou banco | `docs/04-ARQUITETURA-E-SEGURANCA.md` |
| Corrigir falha em Webmotors, OLX, Facebook ou Messenger | `docs/05-TESTES-E-HOMOLOGACAO.md` e o documento de arquitetura |
| Alterar o workflow de registro | `docs/04-ARQUITETURA-E-SEGURANCA.md` e `..\n8n\README.md` |

## Referência rápida

- Pasta oficial: `C:\Users\Kayan\Desktop\Claude Codde\Cerol Car\extensao-consignacao`
- Plataforma: Google Chrome
- Distribuição: pasta compartilhada e sincronizada pelo Google Drive para computador
- Instalação: extensão carregada sem compactação em `chrome://extensions`
- Estado local: `chrome.storage.local`
- Integração externa: webhook n8n e Supabase para eventos de abertura/preparação do WhatsApp
- Versão documentada: `1.5.13`

## Regras que não podem ser removidas

1. A extensão prepara contatos e mensagens, mas não envia mensagens automaticamente.
2. Abrir o WhatsApp não comprova envio, entrega ou resposta.
3. Antes de trocar a pasta ou a instalação, exportar o backup JSON.
4. Telefones internos da equipe não podem ser tratados como contato do cliente.
5. Credenciais do Supabase permanecem no n8n; nunca devem ser incorporadas à extensão.
6. Mudanças de layout precisam de teste real em cada plataforma afetada.
7. `manifest.json` e `release.json` devem terminar com a mesma versão.
8. O `release.json` deve ser atualizado somente depois dos arquivos, documentação e testes.

## Responsabilidades

### Responsável pela extensão

- Alterar somente a pasta oficial.
- Preservar mudanças não relacionadas.
- Incrementar a versão de toda alteração publicada.
- Validar JavaScript, JSON, links e plataformas afetadas.
- Atualizar o `CHANGELOG.md`.
- Atualizar o `release.json` por último.

### Colaboradora

- Manter o Google Drive para computador em execução.
- Conferir a versão carregada no Chrome.
- Revisar o telefone e a mensagem antes de enviar.
- Exportar backup antes de migrar a instalação.
