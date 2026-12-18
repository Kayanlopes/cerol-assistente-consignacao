# Atualizações pelo Google Drive

## Como funciona

O `background.js` compara:

1. a versão carregada pelo Chrome;
2. a versão do `manifest.json` na pasta;
3. a versão publicada no `release.json`.

Quando existe uma versão maior, `manifest.json` e `release.json` coincidem e a pasta já estabilizou, a extensão solicita sua própria recarga. O intervalo normal de detecção é de alguns minutos, além do tempo de sincronização do Google Drive.

## Publicar uma atualização

1. Trabalhe somente na pasta oficial.
2. Preserve alterações não relacionadas.
3. Altere os arquivos necessários.
4. Incremente a versão no `manifest.json`.
5. Atualize `README.md`, `DOCUMENTACAO.md` ou o documento temático afetado.
6. Registre a versão no `CHANGELOG.md`.
7. Valide todos os JavaScript e JSON.
8. Valide os links Markdown locais.
9. Teste as plataformas afetadas em páginas reais.
10. Atualize o `release.json` por último, com a mesma versão.
11. Aguarde o Google Drive concluir a sincronização.
12. Confirme a atualização em outro computador.

## Atualização manual

Quando a atualização automática não aparecer:

1. abra `chrome://extensions`;
2. confirme que a extensão aponta para a pasta correta;
3. confira as versões de `manifest.json` e `release.json` na pasta local;
4. clique em **Atualizar** ou recarregue a extensão;
5. recarregue as abas dos marketplaces com `Ctrl + R`.

Novas permissões podem exigir confirmação manual do Chrome.

## Regra de publicação segura

O `release.json` é o sinal de que o pacote está pronto. Ele nunca deve ser incrementado antes dos demais arquivos e das validações. Isso reduz o risco de outro computador recarregar uma pasta parcialmente sincronizada.
