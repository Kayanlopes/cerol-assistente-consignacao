# Instalação, configuração, operação e backup

## Instalação

1. Instale e conecte o Google Drive para computador.
2. Disponibilize localmente a pasta oficial compartilhada.
3. Abra `chrome://extensions`.
4. Ative **Modo do desenvolvedor**.
5. Clique em **Carregar sem compactação**.
6. Selecione a pasta `extensao-consignacao` sincronizada.
7. Fixe o ícone da extensão na barra do Chrome.

Compartilhar a pasta não instala a extensão automaticamente. Cada computador precisa carregá-la uma primeira vez.

## Configuração inicial

1. No dashboard autenticado, abra **Consignação > Integração da extensão** (botão ao lado da data) e gere uma chave individual.
2. Nas Configurações da extensão, cole a chave e clique em **Conectar minha conta**. O ambiente operacional é sempre **Produção**.
3. Confira a identidade conectada; o nome vem do dashboard e não deve ser editado manualmente.
4. Informe o e-mail e o telefone de retorno.
5. Revise os modelos de WhatsApp, formulário, OLX e Facebook.
6. Cadastre os critérios de busca.
7. Salve e reabra as Configurações para confirmar a persistência.

Se existir uma conexão antiga de homologação, use **Desconectar** e faça um novo pareamento em Produção. A chave expira em 30 dias. A revogação no dashboard invalida todas as conexões daquela conta.

O nome da colaboradora identifica a origem dos registros no relatório. O workflow possui fallback defensivo, mas a configuração correta continua obrigatória para operação normal.

## Uso diário

1. Abra uma busca no Webmotors ou na OLX pelas Configurações ou pelos badges da lista.
2. Abra um anúncio compatível e confira os dados do painel.
3. Use **Salvar para consignação**.
4. Revele o telefone quando a plataforma exigir.
5. Abra o WhatsApp ou prepare o formulário/chat.
6. Revise o destinatário e a mensagem antes do envio manual.
7. Atualize o status na lista local.

Nos chats, clique em **↻** depois que o cliente enviar o telefone. Sem número completo, o painel informa **Número não identificado**.

No Facebook, use **Preparar reativação** para preencher o texto configurado no campo da conversa. A extensão guarda que a conversa estava parada antes do envio e, após o envio manual ser identificado, muda a bolinha para roxa. Se o Facebook não reconhecer um envio que já ocorreu, use **Confirmar reativação enviada** somente na conversa correta para atualizar a bolinha imediatamente.

## Backup

### Exportar

1. Abra a lista da extensão.
2. Clique em **Exportar backup**.
3. Guarde o arquivo JSON em local seguro.

### Importar ao trocar de pasta ou computador

1. Exporte o backup na instalação antiga.
2. Carregue a pasta correta no novo Chrome.
3. Abra a lista e clique em **Importar backup**.
4. Confira a quantidade de anúncios, status e Configurações.
5. Só depois desative a instalação antiga.

O CSV não substitui o backup JSON, pois não contém todos os campos internos e configurações.

## Cuidados

- Não mantenha duas instalações ativas apontando para pastas diferentes.
- Não remova a instalação antiga antes de validar a importação.
- Não presuma que o clique no WhatsApp significa mensagem enviada.
- Não use telefone identificado sem conferir a conversa aberta.
