# SST Conecta — conversa com IA e instalação discreta (28/12/2026)

**Atualização:** o registro de ponto foi desativado em todos os perfis, inclusive no servidor. Marcações antigas permanecem preservadas no armazenamento, sem acesso pela interface ou API de participação. O ranking da Missão SST continua funcionando.

## Publicar na Vercel

1. Extraia todo o ZIP em uma pasta nova.
2. Na raiz do repositório que já está conectado à Vercel, envie **os arquivos e pastas de dentro do ZIP**, preservando `api/`, `server/`, `src/` e `public/`. Não envie a pasta externa fechada. Substitua os arquivos existentes. A compilação está configurada em `vercel.json` e `build.cjs`.
3. Confirme o commit em `main`. Se necessário, execute Redeploy e desmarque o cache de compilação.
4. Abra https://sst-conecta-vercel.vercel.app/release.json e confirme `ia-conversa-instalacao-clean-2026-12-28`.
5. Abra a página principal e teste. Os registros e as variáveis existentes são preservados; não é necessário criar outro banco de dados ou outro projeto.

## O que mudou

- QR Code: removidos gerador, atalhos e fluxo de setor automático. Compartilhe o link público.
- Instalação: botão compacto **Instalar app** no rodapé do menu lateral e nas opções da tela de entrada. O botão grande e a repetição no painel foram eliminados. Prompt do navegador compatível ou instruções para Android, iPhone e computador. É PWA, não APK. A indicação de instalado depende do navegador.
- SST Assistente: conversa livre é o padrão. Basta escrever qualquer dúvida de SST, pedir criação de DDS, interpretação de NRs, prevenção, investigação, relatórios ou uma revisão da resposta anterior. Os atalhos são opcionais.
- DDS: reconhece DDS e DSS, escreve com IA um discurso original e completo, adaptado ao tema e duração, pronto para revisão e apresentação, com abertura, explicação, exemplos, perguntas e encerramento. A biblioteca local oferece falas completas com referências para frio, calor, ruído e organização da área. Outros temas personalizados exigem IA online.
- A IA online usa até 16 mensagens recentes (limite de tamanho por segurança/custo), com animação “Pensando…” enquanto a consulta está realmente em andamento. A conversa mantém o contexto das mensagens educacionais, sem incluir os indicadores restritos dos perfis. Consultas técnicas exigem citações oficiais verificáveis; textos criativos genéricos sem citação são identificados como rascunhos para revisão.
- Indicadores: SST analisa riscos e ocorrências; RH analisa participação em bem-estar/psicossocial; colaborador não tem esta ferramenta; CEO mantém relatório e contato com SST. A IA recebe apenas números agregados calculados no servidor, não o conteúdo dos relatos nem dados enviados pelo cliente para falsificar métricas. Na ausência de dados não inventa resultados.
- Histórico local do assistente separado por nome e perfil. As conversas anteriores de outros perfis não são exibidas. Histórico online da ferramenta continua restrito à sessão atual.
- Narração opcional continua lendo a resposta, sem narrar mensagens de indisponibilidade da IA.
- O vídeo foi ajustado para retirar a função desativada, mantendo a voz e a trilha originais. O logotipo, cores corporativas, demais funcionalidades, PINs demonstrativos e banco existente foram mantidos.

## IA online — configuração

**Uma assinatura ChatGPT não configura a IA deste aplicativo automaticamente.** Crie uma chave em https://platform.openai.com/api-keys e confira o faturamento em https://platform.openai.com/settings/organization/billing/overview. Na Vercel adicione OPENAI_API_KEY somente nas variáveis privadas do servidor (ambiente Production). Publique novamente. Entre como Profissional de SST no modo Compartilhado — online; abra o assistente, aguarde “IA configurada · envie uma pergunta” e faça uma consulta. “IA online conectada” só aparece após uma resposta efetiva. A verificação inicial não chama a API paga e não confirma saldo. O aplicativo mostra falhas de configuração, autorização, saldo, limites ou serviço, sem narrar os avisos.

**Colaborador sem PIN (opcional, desativado por padrão):** se desejar autorizar consultas públicas, configure SST_AI_COLABORADOR=1 na Vercel e publique novamente. A cota global no Redis é 30 consultas por dia UTC, ajustável por SST_AI_LIMITE_DIARIO (máximo 100). A cota limita consultas, não o valor monetário; visitantes sem PIN podem consumir toda a cota, portanto mantenha desativado se não desejar esse risco. Também é possível conservar o código exclusivo de demonstração.


Na Vercel, projeto → Variáveis de ambiente → `OPENAI_API_KEY`: informe sua chave da API OpenAI. Opcional: `OPENAI_MODEL` para modelo compatível com Responses API e pesquisa web. Perfis RH/SST autenticados no modo compartilhado já selecionam a IA online. Colaborador (se o modo público estiver desativado) e modo local podem ativar a IA usando o código adicional `SST_CHAT_ACCESS_CODE` configurado no servidor (mínimo 12 caracteres). Não coloque a chave da API no GitHub ou no navegador. A API usa cobrança separada da assinatura ChatGPT. Após alteração das variáveis, publique novamente. Sem uma chave válida, o app oferece respostas e modelos locais, não IA generativa. Os resultados exigem validação profissional.

## Validação

`npm test` compila o projeto e executa os testes de regressão, permissões, instalação simulada e ferramentas da IA com API e Redis simulados. Não representa teste de produção ou garantia de disponibilidade da plataforma.

---

# SST Conecta — publicação na Vercel

Aplicativo demonstrativo de Segurança e Saúde no Trabalho. As telas, funções, mascote, tema verde/branco, perfis e biblioteca de NRs da última versão foram preservados. Agora o servidor funciona com a Vercel e o armazenamento compartilhado usa Redis da Upstash.

## 1. Enviar ao GitHub (uma única vez)

1. Extraia o ZIP inteiro usando **Extrair tudo** no Windows.
2. Acesse https://github.com/new e crie um repositório novo chamado `sst-conecta-vercel` (preferencialmente privado).
3. Na tela do repositório vazio, escolha **uploading an existing file** ou **Add file → Upload files**.
4. Abra a pasta extraída até enxergar diretamente as pastas **api**, **public**, **server**, **src** e os arquivos **vercel.json**, **package.json**, **build.cjs** e os demais. Selecione todo o conteúdo e arraste para a tela de upload. Não envie o ZIP nem coloque tudo misturado: as pastas devem continuar sendo pastas.
5. Clique em **Commit changes**. Confira se `api`, `public`, `server` e `src` aparecem como pastas separadas na raiz. O arquivo `vercel.json` deve estar na raiz, não em public.

Não é necessário apagar o repositório antigo. Não envie tokens, chaves de API ou arquivos .env ao GitHub.

## 2. Publicar na Vercel

1. Acesse https://vercel.com/signup e entre usando GitHub. Escolha o plano **Hobby** gratuito, destinado a uso pessoal/não comercial.
2. No painel https://vercel.com/dashboard, escolha **Add New → Project** e importe o novo repositório `sst-conecta-vercel`. Se ele não aparecer, autorize a integração GitHub a acessar apenas o repositório escolhido.
3. Na configuração do projeto, deixe o framework como **Other**, pasta raiz padrão (a raiz do repositório). O arquivo vercel.json já configura o comando `node build.cjs` e a pasta de saída `public`. Não use uma pasta raiz que exclua api ou server.
4. Em Environment Variables, adicione estas três variáveis com os PINs DE DEMONSTRAÇÃO:

   | Key | Value |
   | --- | --- |
   | SST_CODE_CEO | 123 |
   | SST_CODE_RH | 456 |
   | SST_CODE_SST | 789 |

   Use três números distintos; o colaborador não precisa de PIN. Se você já tinha outros PINs demonstrativos, pode reutilizá-los, desde que distintos. Não crie variável para colaborador.
5. Clique em **Deploy**. Quando o status for Ready, abra o domínio de produção fornecido pela Vercel. Por enquanto, o modo Local pode ser utilizado, mas o Compartilhado ainda necessita do banco da etapa 3.

Se as variáveis não estiverem na tela de importação, adicione-as em Project → Settings → Environment Variables, ambiente Production, e faça novo deploy.

## 3. Configurar os registros compartilhados — banco Redis

Opção recomendada: na Vercel, abra **Storage** (ou Marketplace), procure **Upstash Redis** e instale a integração. Crie um banco com plano **Free**, dê o nome `sst-conecta`, escolha uma região disponível próxima do Brasil e conecte-o ao projeto `sst-conecta-vercel`, ambiente Production. Não selecione banco pago. A integração deve adicionar as credenciais REST às variáveis do projeto. Confira as variáveis listadas abaixo. Se a instalação solicitar cartão ou plano pago, não confirme: use a opção manual gratuita.

Opção manual (se a integração não estiver disponível):

1. Acesse https://console.upstash.com/ e crie um banco Redis Free.
2. Abra o banco, procure **REST API** e copie URL HTTPS e token completo de leitura/gravação (não o read-only token).
3. Na Vercel, projeto SST Conecta → Settings → Environment Variables, adicione:

   | Key | Value |
   | --- | --- |
   | UPSTASH_REDIS_REST_URL | URL HTTPS copiada do banco |
   | UPSTASH_REDIS_REST_TOKEN | Token REST copiado do banco |

   A integração pode usar os nomes KV_REST_API_URL e KV_REST_API_TOKEN em vez desses dois. O código aceita ambos os pares. Não configure valores diferentes nos dois pares. Não cole token em chat, no GitHub ou no aplicativo.

4. Em **Deployments**, abra a implantação mais recente → menu de três pontos → **Redeploy**. Aguarde Ready.

A base do Redis começa vazia e é criada nas primeiras gravações. O armazenamento antigo da Netlify não é copiado automaticamente. A persistência é mantida entre novas implantações enquanto se usa o mesmo Redis e as mesmas chaves. Use um banco dedicado ao aplicativo. Não altere nem apague o banco durante a apresentação. Não use dados reais.

## 4. Teste após a publicação

1. Abra o URL de produção em dois dispositivos diferentes. Escolha **Compartilhado · online**.
2. No celular, entre como Colaborador (sem PIN). Registre uma comunicação de risco fictícia.
3. No computador, entre como Profissional de SST com o PIN configurado. Confirme que o indicador aumentou. As consultas automáticas ocorrem a cada 30 segundos com a aba ativa; utilize **Atualizar agora** no menu se quiser consultar imediatamente.
4. Confira que CEO acessa somente o relatório estratégico e RH vê os módulos de pessoas, não os gráficos gerais. Teste PINs cruzados e a configuração de login.
5. Confira o ranking do jogo e a publicação de pontuações.
6. Desfaça um registro fictício dentro dos 2 minutos. Os contadores devem diminuir conforme os registros ativos.
7. Ligue a narração no aplicativo, abra o jogo e faça uma pergunta sobre a NR-6. A narração lê enunciado, opções e respostas do assistente sem a frase técnica de indisponibilidade da IA. Se quiser, desligue a voz.
8. Para câmera, autorize a permissão e capture uma foto de teste sem pessoas ou dados identificáveis. Verifique a geração de relatório e impressão PDF.
9. Para instalar no celular, abra o novo URL no Chrome/Android ou no Safari/iPhone e use o botão Instalar aplicativo ou o menu do navegador → Adicionar à Tela de Início. O domínio mudou, então substitua o antigo atalho da Netlify.

## 5. Assistente de NRs e IA executiva

O conteúdo local das NRs 1 a 38 e o resumo automático do relatório não exigem uma API paga. A biblioteca explica os temas e aponta para fontes oficiais; não é uma transcrição jurídica integral, não garante atualização automática nem responde toda pergunta aberta.

Para pesquisa de IA online/configuração de IA executiva:

- OPENAI_API_KEY: a chave da sua própria conta de API OpenAI, inserida somente nas variáveis da Vercel.
- SST_CHAT_ACCESS_CODE: código exclusivo, longo (pelo menos 12 caracteres), opcional, para ativar a IA no perfil colaborador ou no modo local. Os perfis RH/SST autenticados utilizam seu PIN.
- OPENAI_MODEL: opcional; padrão gpt-5-mini.

A IA online usa o serviço da API OpenAI, que tem cobrança e limites próprios, independentes do ChatGPT Plus, da Vercel e da Upstash. Configure limites na conta de API, só distribua o código a participantes autorizados e use dados fictícios. Sem API configurada, o assistente continua usando sua biblioteca local; um aviso visual de fallback não é incluído na narração. A análise automática dos indicadores continua disponível. A IA consulta fontes oficiais quando a configuração funciona, mas não substitui o texto vigente ou avaliação profissional. O limite de consultas por processo do protótipo não é um controle de gastos robusto.

## 6. Se der erro

- **Modo compartilhado não configurado**: os três PINs devem estar no ambiente Production, com valores de 3 números distintos, e a implantação deve ser posterior à configuração.
- **Banco compartilhado não configurado**: confira se o par de variáveis Redis está presente e conectado ao projeto. Faça Redeploy.
- **Banco temporariamente indisponível**: confira credenciais, status e limites do plano Redis. Não troque o banco nem apague registros para resolver o erro.
- **Operação inválida, tela branca ou ranking não funciona**: verifique se todas as pastas foram publicadas e se vercel.json está na raiz. A pasta api deve conter assistente.js, executivo.js, participacao.js, registros.js e social.js. Veja os logs da implantação Vercel. Use Ctrl+F5 ou a janela anônima para testar a nova publicação.
- O gerador de QR Code foi removido. Compartilhe o endereço público diretamente.
- Modo local: no computador, é possível abrir public/index.html diretamente para demonstração. Use PINs locais 123/456/789; a persistência depende do navegador, não é compartilhada. Câmera e instalação podem exigir HTTPS.

## 7. O que mudou na implementação

- Cinco funções Vercel, em api/, substituem as funções Netlify.
- server/redis-store.mjs usa REST sobre HTTPS com controle de revisão e operação Lua atômica, evitando que envios simultâneos sobrescrevam registros.
- As credenciais são exclusivamente do servidor; public/ contém apenas a interface, manifesto, assets e service worker. O conteúdo de server/ não é publicado estaticamente.
- A sincronização regular foi reduzida a 30 segundos e não baixa toda a base quando a revisão continua igual. O Colaborador não faz consultas automáticas de registros gerais (não tem acesso a esses dados); o ranking consulta ao abrir a tela do jogo e durante o uso. Existe botão de atualização manual.
- As rotas /api/ não são interceptadas pelo cache offline. O aplicativo exibe fallback local e não salva PINs de acesso compartilhado em disco no navegador.
- Todos os gráficos, relatórios estratégicos e técnicos, registros borráveis e undo, permissões por perfil, fotos, psicossociais, bem-estar, canal de comunicação, DDS, treinamentos, narração, mascote, jogo e ranking foram reaproveitados.
- Validação de front-end e backend simulados, incluindo concorrência, leitura por revisão, falha do armazenamento, perfis, relatórios, fallback de IA, ranking, desativação de ponto, câmera e voz simuladas, manifesto e CSP. Execute `npm test` após extrair. Sem conta Vercel/Redis conectada nesta etapa, ainda não houve implantação real, chamadas reais ao Redis/OpenAI, impressão real, instalação física e testes por leitor de tela.
- Vercel Hobby e Upstash Free têm limites de utilização; ao atingir as cotas, podem suspender recursos. A consulta mais econômica reduz uso, não garante serviço gratuito ilimitado. O protótipo tem limite de tamanho de registros de 3 MB para a base operacional, e fotos são compactadas.
- **Apenas demonstração acadêmica com dados fictícios.** PINs de três dígitos, login aberto de colaborador, canal de relatos não oferecem segurança ou validade de sistemas corporativos reais. Nunca cadastre informações pessoais, de saúde, denúncias reais, ou senhas de empresa. Antes de uso real, seriam necessários autenticação individual, gestão de permissões, auditoria, proteção contra abuso e avaliação de privacidade e conformidade.

Documentação de referência:
- Vercel Functions: https://vercel.com/docs/functions/runtimes/node-js
- Vercel Hobby: https://vercel.com/docs/plans/hobby
- Vercel config: https://vercel.com/docs/project-configuration/vercel-json
- Upstash Redis REST: https://upstash.com/docs/redis/features/restapi
- Integração Upstash/Vercel: https://upstash.com/docs/redis/howto/vercelintegration
- Limites Redis: https://upstash.com/docs/redis/overall/billing

## Apresentação institucional animada (SST Conecta)

- Na tela inicial, o botão **Conheça o SST Conecta** abre uma apresentação sem precisar fazer login.
- Após o login, a aba **Apresentação** fica disponível aos perfis Colaborador, RH e Profissional de SST. O CEO acessa o relatório estratégico e o novo chat direto com SST.
- O comercial animado de 90 segundos usa o mascote já presente no aplicativo, com cenas ilustradas, movimentos de câmera e demonstrações visuais de telas com dados fictícios e é hospedado em `public/apresentacao/sst-conecta.mp4`. Inclui oito capítulos, trilha instrumental original e legendas em português incorporadas ao vídeo. Não acessa nem modifica registros.
- O botão **Assistir apresentação** reproduz o MP4, que agora contém a voz sintética (estilo grave do AI Voice Generator), trilha e legendas. Funciona sem o sintetizador de voz do navegador. A narração de acessibilidade continua opcional, e é interrompida durante a reprodução para evitar sobreposição; não há sincronização labial.
- Para atualizar a Vercel, preserve as pastas `src` e `public` e copie `build.cjs` e `vercel.json` na raiz do repositório existente. O build continua sendo `node build.cjs`, saída `public`. Nenhuma variável de ambiente adicional ou alteração no Redis é necessária.
- Testes: `npm test` e `node test-presentation.cjs`. O roteiro está em `src/presentation-data.json`. Os arquivos de mídia já estão prontos para publicação.

## Comunicação interna, avatares cartoon e presença

- **Chat dos colaboradores:** canal Geral compartilhado, exclusivo do perfil Colaborador; entra sem PIN, conforme a demonstração. O CEO permanece sem acesso operacional, com relatório estratégico e chat direto com SST; o RH e o SST mantêm seus acessos anteriores. O chat não é o SST Assistente nem o canal confidencial. Inicia vazio, sem mensagens inventadas.
- **Avatar:** clique na imagem ou inicial no cabeçalho. Escolha entre nove personagens cartoon ou a inicial do nome. A opção fica salva neste navegador para o mesmo apelido/perfil e aparece nas futuras mensagens enviadas. As mensagens anteriores conservam o avatar de quando foram enviadas. Não é necessário enviar uma foto pessoal.
- **Presença:** o número no cabeçalho conta sessões compartilhadas ativas (não pessoas únicas). Abas e dispositivos podem contar separadamente. O servidor registra um batimento em até 45 segundos enquanto a página estiver ativa; sessões sem atualização expiram em 120 segundos. Em modo local, não há contagem online. O chat atualiza a cada 15 segundos enquanto visível ou manualmente pelo botão Atualizar.
- **Mensagens:** texto de até 500 caracteres; exibe as últimas 100 dos últimos sete dias. É possível apagar as próprias mensagens. Apelidos não são verificados, e não há autenticação individual, criptografia ponta a ponta ou moderação de produção. Canal público da demonstração: não utilize nomes reais, dados de saúde ou outros dados sensíveis.
- **Banco:** duas chaves independentes, `social-presence-v1` e `social-chat-v1`, sem alteração dos registros de SST ou ranking. Usa o Redis Upstash e os PINs já configurados. Não há variáveis de ambiente adicionais. A contagem e a conversa fazem consultas ao Redis, sujeitas às cotas do plano.
- **Atualização da instalação existente:** extraia o ZIP em uma pasta nova, abra até visualizar `api`, `public`, `server`, `src` e os arquivos da raiz. No repositório vinculado à Vercel, arraste as quatro pastas e os arquivos da raiz juntos, mantendo os caminhos. Confirme a gravação na branch principal (main). Aguarde a implantação automática ficar Ready e abra o domínio de produção. Não crie outro projeto, não apague o banco nem altere os PINs. Em caso de cache, atualize a página. Confira se estão presentes `api/social.js`, `server/social-api.mjs`, `src/social.js` e `public/avatars/`.
- **Teste:** abra em dois dispositivos ou janelas anônimas, entre como Colaborador com apelidos fictícios e opção Compartilhado · online. Selecione avatares, abra a aba Chat e envie uma mensagem. Confira o contador, a mensagem e a opção de apagar. Ao sair de uma sessão, confira novamente o contador.
- O pacote inclui testes automatizados de concorrência, presença, permissões, avatares e dois clientes simulados. Não foi validado em navegador real nesta etapa nem implantado na sua conta Vercel.

## Central de retornos e notificações

- Nos perfis SST e RH aparece **Central de retornos**, com filtros de Recebido, Visualizado e Respondido. SST pode responder riscos, acidentes/incidentes, bem-estar, percepções psicossociais, questionários e canal confidencial; RH pode responder apenas nos módulos de pessoas e canal confidencial. Os botões **Dar retorno** também ficam nas listas dos módulos. Riscos e ocorrências são exibidos como cartões no celular, sem precisar arrastar a tabela para enxergar o botão.
- **Marcar como visualizado** registra data e perfil da equipe; **Enviar resposta** registra a resposta e, se necessário, marca a leitura. Não altera por si só o status operacional de um risco nem substitui investigação.
- O colaborador entra em **Meus relatos e retornos** pelo menu, painel ou sino. Os novos registros são vinculados no servidor a um token aleatório privado do navegador e apelido, criado no ato de cadastro. Somente o emissor que possui o token pode consultar o acompanhamento; outro navegador com o mesmo apelido não herda seus registros. O servidor guarda apenas o hash do token, não o nome de login junto ao relato. Dados antigos sem vínculo podem ser respondidos pela equipe, mas não têm destinatário recuperável. Limpar os dados do navegador ou trocar o apelido perde acesso; não há cadastro individual, recuperação de conta nem anonimato absoluto.
- O sino do colaborador contabiliza novos vistos e respostas. **Marcar retornos como lidos** zera a contagem local, sem alterar a leitura da equipe. A caixa consulta o servidor a cada 45 segundos enquanto ativa.
- Para avisos no aparelho, o colaborador deve abrir **Meus relatos e retornos → Ativar notificações** e conceder permissão. Android/Chrome e navegadores compatíveis usam Web Push; no iPhone/iPad (iOS/iPadOS 16.4 ou superior), adicione o app à tela inicial pelo Safari e ative a permissão no app instalado. É necessário HTTPS, internet, serviço de push e configurações de notificação do aparelho. O aviso é genérico, sem dados de saúde, nomes ou conteúdo do relato na tela bloqueada. O aviso pode chegar com a página fechada, sujeito ao sistema operacional; o retorno também fica no aplicativo. Desativação opcional.
- As chaves VAPID são geradas uma vez e mantidas no Redis, em chave de servidor separada, e as assinaturas são cadastradas no mesmo Redis. Nenhuma variável nova nem serviço pago obrigatório. Não apague o Redis. A entrega push real não foi testada contra serviços externos, somente com transporte simulado e teste de assinatura/criptografia RFC 8291/8292. O backend registra a resposta antes de tentar o push; falha do aviso não apaga o retorno.
- Teste com dois aparelhos: entre como Colaborador, ative notificações, registre uma ocorrência fictícia e abra **Meus relatos e retornos**. Entre como SST no segundo aparelho, abra **Central de retornos**, marque como visualizado e responda. Confira o sino, as informações e a notificação no primeiro aparelho. Se a notificação não chegar, confira permissão, internet, instalação da versão atual e modo compartilhado.

## Chat direto com SST

- **Conversar com SST** é uma conversa separada para cada colaborador, RH ou CEO, usando o mesmo navegador/apelido. **Conversas com SST** permite à equipe SST ver a fila e selecionar o atendimento. Os demais perfis não podem consultar conversas de outras pessoas. O CEO permanece sem acesso operacional aos módulos, mas ganha o chat direto além do relatório.
- As mensagens são texto de até 500 caracteres, com avatar e indicação de perfil. A lista SST mostra a conversa aguardando retorno quando a última mensagem veio de outro perfil. Cada autor pode apagar as próprias mensagens; sem grupos entre RH/CEO e colaboradores, sem anexos. O chat geral anterior permanece exclusivo dos colaboradores.
- A atualização automática ocorre a cada 8 segundos enquanto a aba de conversa está aberta e visível, além do botão de atualização. Não usa WebSocket e não envia push por mensagens do chat. Exibe até 100 mensagens dos últimos sete dias por conversa, com até 100 conversas, sujeito a limite de armazenamento. A implantação usa o mesmo endpoint /api/social e Redis, sem novas chaves manuais.
- A atualização inclui testes automatizados de permissões, quatro perfis, isolamento de conversas, leitura e resposta, PWA, criptografia e interface simulada. Não foi implantada nem validada no seu celular/conta Vercel. O protótipo usa PINs de papel e tokens por navegador, não autenticação individual robusta. Não insira informações pessoais, médicas ou ocorrências reais.

## Atualizar esta versão na Vercel

No repositório **sst-conecta-vercel** já ligado ao seu projeto, envie as pastas api, public, server e src e os arquivos da raiz do ZIP extraído, mantendo a estrutura original. Não é necessário criar outro banco, outro projeto ou alterar os PINs. Confirme o commit na branch main, espere o deploy Ready, abra a URL de produção e atualize a página. Em celulares, feche e abra o app após o deploy. As versões anteriores do service worker são atualizadas automaticamente quando a nova versão é carregada.

## Ligações de voz e primeiros socorros

- **Ligação com SST**: entre em Compartilhado · online como Colaborador, abra a aba e toque em Ligar para SST. Em outro dispositivo, entre como Profissional de SST, com o PIN do servidor. A equipe verá o chamado dentro do aplicativo e poderá atender ou recusar. Cada conversa tem áudio de mão dupla, botão de silenciar microfone e de encerrar. A aba Conversar com SST também dá acesso às ligações nos perfis habilitados. RH e CEO continuam usando o chat direto existente, mantendo as permissões anteriores.
- As chamadas usam WebRTC somente áudio e sinalização temporária pelo Redis já configurado. O navegador precisa de HTTPS e permissão de microfone; ambos os aparelhos devem permanecer com a página aberta e ter conexão à internet. Não há gravação de áudio pelo aplicativo. Os dados técnicos de sinalização e apelido fictício são temporários; o servidor remove SDP após encerramento/expiração e a chave possui TTL. Não é telefonia convencional, chamada em segundo plano ou plantão de emergência. Uma ligação não atendida expira; se uma rede não permitir conexão direta, pode ser necessário TURN.
- Por padrão, a aplicação tenta obter candidatos via STUN público do Google. Se a conexão direta falhar entre redes diferentes, configure **opcionalmente** um servidor TURN administrado por você (ex.: coturn com credenciais REST temporárias): `SST_TURN_URL` (por exemplo, `turn:SEU_DOMINIO:3478`) e `SST_TURN_SECRET` (segredo de autenticação do servidor TURN, mínimo 16 caracteres). O servidor gera credenciais HMAC efêmeras; não configure chaves públicas compartilhadas no front-end. TURN consome banda e seu fornecedor pode cobrar. Não duplique os valores de PIN nem de Redis. Publique novamente após qualquer variável alterada. Sem TURN, a chamada pode falhar em redes corporativas, móveis ou atrás de NAT/firewall restritivo.
- **Primeiros socorros**: biblioteca inicial de 23 tópicos, com busca, quatro etapas em slides por assunto, texto integral e referências por tema. A narração continua opcional, ativada no cabeçalho. Disponível a Colaborador, RH e SST; o CEO mantém relatório e chat, conforme o escopo anterior. Material introdutório para adultos leigos, não pretende cobrir todas as emergências nem fornece certificação. O conteúdo não substitui treinamento prático, protocolos profissionais ou a central de urgência. Consultas de referência: Ministério da Saúde, SAMU SP, AHA/Cruz Vermelha, CIATox e Anvisa; links na própria biblioteca.
- **Emergência real**: use os botões SAMU 192 ou Bombeiros 193 (abrem a função telefônica do dispositivo quando suportada), sem aguardar a SST. Não faça chamadas de teste aos serviços de emergência. Este aplicativo é um protótipo e não deve ser usado como sistema de socorro, atendimento médico ou canal seguro para dados reais.
- Testes acrescentados: `test-calls.mjs` (permissões, oferta/resposta, atendimento concorrente, rejeição, expiração, limpeza, credenciais TURN temporárias); `test-calls-ui.cjs` (dois clientes com WebRTC/microfone simulados, fluxo de chamadas e biblioteca). O teste de áudio em rede real e layout em aparelhos físicos ainda precisa ser realizado; o executável de Chromium não estava disponível neste ambiente. 
- **Atualização:** substitua os arquivos na branch main do repositório Vercel, incluindo `api/`, `server/`, `src/`, `public/` e arquivos da raiz como `build.cjs`, `vercel.json`, `package.json`. A chave de voz é independente dos registros existentes. As ligações usam mais requisições enquanto conectadas; monitore limites do Redis e do plano Vercel. Não é necessário adicionar novas variáveis para tentar a chamada direta.

## Correção do chat, avatares e vídeo (27/12/2026)

- No modo local, é possível digitar um rascunho no chat, mas enviar exige **Compartilhado · online**. Use o botão para entrar online e o rascunho acompanha a troca de modo enquanto a aba estiver aberta; nada é enviado automaticamente. No perfil SST, selecione a conversa do destinatário antes de enviar. No SST Assistente, o campo continua disponível enquanto a resposta anterior é processada.
- Os nove avatares cartoon são incorporados ao aplicativo e também publicados em `public/avatars/`. Novos perfis recebem um avatar cartoon por padrão; escolhas existentes são preservadas. Toque no avatar do cabeçalho para escolher outro.
- O vídeo narrado foi convertido para MP4 H.264/AAC, com reprodução otimizada para celulares. Há botões para recarregar, abrir diretamente e baixar o vídeo. A compilação restaura vídeo, capa, legendas e avatares a partir de `src/assets/` e falha explicitamente se faltar um arquivo obrigatório.
- Para atualizar o projeto existente, mantenha as quatro pastas `api/`, `public/`, `server/`, `src/` e os arquivos da raiz. Faça commit na branch main. A configuração `vercel.json` já define `node build.cjs` como comando e `public` como saída; não ignore a etapa de compilação. Após Ready na implantação de produção, abra o endereço do aplicativo e atualize. A rota `/release.json` identifica a compilação com `chat-midia-2026-12-27` (não aparece na interface). Se estiver ausente ou diferente, confirme o projeto, endereço e commit implantados antes de investigar problemas do aparelho.
- Nenhuma variável nova é necessária. Não apague o Redis nem limpe o armazenamento do navegador: isso pode remover a identidade local que vincula seus relatos e conversas. Testes executados com servidores, clientes e mídia simulados; a reprodução física e a implantação na conta Vercel ainda devem ser confirmadas.

## Vídeo integrado na versão atual (27/12/2026)

O vídeo institucional completo de 90 segundos, narrado em português, está integrado ao próprio HTML publicado. Ao abrir **Conheça o SST Conecta** na entrada ou **Apresentação** no menu, o navegador cria URLs locais (Blob) para o MP4, a capa e as legendas. Não depende de requisitar o MP4 separado pela internet. O player também oferece o arquivo online como alternativa e o download da mídia. O vídeo foi adaptado para MP4 H.264 Baseline/AAC, 854 × 480; o arquivo incorporado tem cerca de 5,6 MB. Isso aumenta o tamanho da página inicial (aproximadamente 8,5 MB antes da compressão HTTP), mas evita a dependência de publicar a pasta de mídia separadamente. Não significa que todo o app funcione offline.

**Atualize o projeto já existente na Vercel**: no repositório GitHub vinculado ao domínio sst-conecta-vercel.vercel.app, envie todas as pastas api, public, server, src e os arquivos da raiz da extração, preservando a estrutura. Confirme na main, aguarde o deploy de produção ficar Ready e abra https://sst-conecta-vercel.vercel.app/release.json. Deve aparecer release "video-integrado-2026-12-27" e embeddedVideo true. Se não aparecer, o novo código não está sendo servido nesse domínio. Revise o repositório/branch e configurações de compilação: raiz ./, comando node build.cjs e saída public. Não altere o banco para tentar resolver reprodução de vídeo.

**Chat e sincronização**: o vídeo também funciona no modo Local · demonstração com PIN. Já para enviar mensagens a outras pessoas, entre no modo Compartilhado · online; Colaborador não precisa de PIN e perfis de gestão precisam do PIN do servidor. Se houver erro no login, leia a mensagem no campo e verifique variáveis do projeto de produção sem expor valores secretos. O link de produção foi testado no modo online no perfil Colaborador, sem gerar registros; a versão antiga abriu com indicação de dados compartilhados, mas não tinha os módulos de chat direto e apresentação. Não apague dados do navegador nem Redis.

Validação: suíte automatizada de permissões, interface e backend simulado, reconstrução byte a byte da mídia incorporada e decodificação do vídeo completo pelo FFmpeg. A execução do teste em Chromium físico não pôde ser feita neste ambiente: o executável do navegador local está ausente. É preciso validar a reprodução e as mensagens após publicação real na Vercel e nos aparelhos.

### Atualização: central de mensagens, identidade verde-floresta e apresentação
- Na tela principal de qualquer perfil, o sino soma os retornos/pendências e as mensagens não lidas. O chat geral está disponível somente aos colaboradores. As mensagens diretas são isoladas por conversa; SST pode acessar a fila de atendimento.
- No modo online, o aplicativo verifica mensagens em intervalos de 15 segundos quando aberto e visível. Ao abrir uma conversa, as mensagens carregadas são marcadas como lidas neste navegador e apelido. Ao voltar de outra aba ou recuperar a conexão, atualiza novamente. Não inclui push de chat com aplicativo fechado; o push de retornos de relatos permanece como antes.
- Paleta verde-floresta, branco-gelo e cinza natural; estados de atenção e gravidade continuam diferenciados.
- Vídeo atualizado, narrado em português, com 96 segundos e 9 capítulos; integrado ao HTML e servido como arquivo de mídia alternativo.
- Publique o pacote completo preservando os diretórios `api/`, `server/`, `src/` e `public/` e arquivos da raiz. Não altere PINs ou credenciais existentes na Vercel.


### Apresentação institucional e remoção da gestão de EPIs

A apresentação inclui narração em português e apresenta a finalidade da plataforma, sem destacar atualizações. A gestão de EPIs foi retirada dos menus, formulários, relatórios, métricas e exportação. As operações no servidor desse módulo estão desativadas. Registros antigos de EPIs permanecem arquivados no banco compartilhado; não houve migração destrutiva. A biblioteca de NRs e a orientação educativa sobre proteção individual foram mantidas.

A apresentação institucional inclui trilha instrumental corporativa original, mixada em volume menor para preservar a clareza da narração.

### Correção de identidade e presença
- O login guarda somente o nome/perfil/modo e uma sessão assinada temporária de duas horas por aba, quando a credencial Redis (ou SST_SESSION_SECRET) tem ao menos 32 caracteres. Não guarda o PIN. F5 restaura o perfil e a conversa, após validação do servidor; se expirar, o login conserva o nome e pede PIN.
- A identidade das mensagens anteriores é conservada por nome/perfil e navegador. Use sempre o domínio de produção e o mesmo nome; não atribuímos mensagens antigas de outros identificadores ao perfil atual.
- A presença agrega abas e perfis de um navegador no mesmo domínio. Navegadores ou dispositivos distintos contam separadamente; os últimos 120 segundos são aproximados. Sessões antigas de versões anteriores podem permanecer até expirar.

### Presença online concorrente
A Vercel usa um conjunto ordenado Redis isolado para as presenças temporárias, com atualização e contagem atômicas em um único comando EVAL. Esse caminho evita a disputa de revisões durante entradas simultâneas. Mantém deduplicação por navegador, janela de 120 s e limite de 250 sessões ativas; o banco de registros e conversas não é alterado. Após publicação, a contagem se recompõe com os próximos batimentos. Teste local simulado com muitas conexões não representa garantia de disponibilidade da Vercel, Redis ou rede.

### Gerenciamento privado das conversas diretas
Em **Conversas com SST**, selecione um contato e toque em **⋮**. Existe busca por nome ou perfil e filtros Ativas/Arquivadas para SST. Todos os perfis podem gerenciar seu próprio atendimento com SST.
- Limpar: oculta mensagens anteriores somente para o identificador do perfil solicitante; mantém a conversa disponível.
- Excluir: oculta também o contato da lista desse perfil. Uma mensagem nova reabre a conversa sem restaurar o histórico ocultado.
- Arquivar/desarquivar: guarda a conversa sem limpar mensagens; nova mensagem volta à lista ativa. O colaborador pode consultar o arquivo pelo próprio chat.
- Marcar como não lida: torna a última mensagem recebida novamente pendente no sino do navegador; abrir o atendimento marca como lido. Funciona quando há mensagem recebida e nenhum rascunho em andamento.
- As preferências de visualização ficam no banco vinculadas ao identificador demonstrativo estável do perfil neste navegador; não são contas individuais autenticadas e não migram automaticamente para outro dispositivo. Os limites de retenção de sete dias, 100 mensagens por conversa e 100 conversas permanecem. A exclusão da visualização não remove dados do banco nem registros SST.
- A API utiliza controle de revisão e uma sequência por conversa; mensagem que chegar depois de aparecer a confirmação não é ocultada por acidente. Conversas legadas são migradas no próximo salvamento sem apagar mensagens.
- Publique todos os arquivos e diretórios juntos na raiz do mesmo repositório, inclusive vercel.json, src, public e server. Não é preciso alterar as variáveis de ambiente da Vercel. 


## Identidade corporativa — 28/12/2026

Nova identidade original SST Conecta, com símbolo de escudo e conexões, slogan
**Conectando pessoas. Protegendo vidas.**, verde-floresta, branco-gelo e grafite.
O mascote continua sendo o SST Assistente. A entrada tem painel institucional e
abertura de 5 segundos com revelação animada do escudo; o usuário pode pular,
desligar o som ou respeitar a preferência do dispositivo por movimento reduzido.
O modo escuro é opcional e persistido localmente. A navegação é organizada por
categorias e os atalhos móveis respeitam as permissões de cada perfil. CEO:
relatório estratégico e contato direto existente com SST; RH: painel de pessoas;
SST: visão operacional; colaborador: ações rápidas sem gráficos gerenciais.
A central de notificações foi separada em mensagens, ocorrências/retornos e
alertas prioritários. Não foram adicionadas nem alteradas variáveis de ambiente.
Os registros e as permissões do servidor foram mantidos; nenhum dado foi apagado.

A aba Apresentação traz um novo vídeo institucional de 100 segundos, com o
logotipo, mascote, representações ilustrativas das telas, legendas, a mesma
narração original em português brasileiro (estilo grave), a trilha original e
novo encerramento visual. Não se trata de gravação de telas reais: os gráficos e
registros apresentados no vídeo são apenas ilustrativos. A mídia tem codec
H.264/AAC, versão autocontida e alternativa por arquivo online. 

**Atualização na Vercel:** envie todos os arquivos e pastas extraídos na raiz do
repositório vinculado, incluindo api/, public/, server/, src/, build.cjs,
vercel.json e os demais arquivos da raiz. Não mova o conteúdo dessas pastas
para a raiz. Aguarde Ready e confira /release.json: identidade-corporativa-2026-12-28.
Não recrie o banco nem altere os PINs já cadastrados. Valide o login, os relatórios
por perfil, o tema escuro, o vídeo, as notificações e o chat no celular e no PC
após a implantação. Os testes automatizados cobrem o comportamento simulado;
não substituem revisão de acessibilidade por leitores de tela e testes físicos.

## Preparação da apresentação — 28/12/2026

A marca foi refinada: duas pessoas interligadas formam um escudo com um sinal
de confirmação. O símbolo foi aplicado ao login, menu, animação inicial,
ícones instaláveis e vídeo institucional do aplicativo. O nome e o slogan
permanecem os mesmos. O vídeo acadêmico separado foi produzido para explicar
o projeto integrador e não foi colocado no menu, para preservar o aspecto
corporativo. Os módulos existentes foram preservados; não foram adicionadas as
funcionalidades empresariais futuras (multiempresa, autenticação individual,
investigações e gestão de ações). Nenhuma alteração no backend, PINs, banco ou
variáveis de ambiente. Atualize todos os arquivos do ZIP no GitHub; confira a
release `apresentacao-projeto-2026-12-28`. O vídeo e os testes usam exemplos
fictícios; a validação física ocorre após deploy.
