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
5. Confira a marcação de ponto e o ranking do jogo. Para ponto, siga a sequência entrada, início/fim do intervalo, saída. O relógio compartilhado usa horário confirmado no servidor.
6. Desfaça um registro fictício dentro dos 2 minutos. Os contadores devem diminuir conforme os registros ativos.
7. Ligue a narração no aplicativo, abra o jogo e faça uma pergunta sobre a NR-6. A narração lê enunciado, opções e respostas do assistente sem a frase técnica de indisponibilidade da IA. Se quiser, desligue a voz.
8. Para câmera, autorize a permissão e capture uma foto de teste sem pessoas ou dados identificáveis. Verifique a geração de relatório e impressão PDF.
9. Para instalar no celular, abra o novo URL no Chrome/Android ou no Safari/iPhone e use o botão Instalar aplicativo ou o menu do navegador → Adicionar à Tela de Início. O domínio mudou, então o antigo atalho e os QR Codes apontando à Netlify devem ser substituídos.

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
- **Operação inválida, tela branca ou ponto/ranking não funciona**: verifique se todas as pastas foram publicadas e se vercel.json está na raiz. A pasta api deve conter assistente.js, executivo.js, participacao.js e registros.js. Veja os logs da implantação Vercel. Use Ctrl+F5 ou a janela anônima para testar a nova publicação.
- QR Code: o gerador do app usa o domínio atual. Gere novos para compartilhar o projeto Vercel.
- Modo local: no computador, é possível abrir public/index.html diretamente para demonstração. Use PINs locais 123/456/789; a persistência depende do navegador, não é compartilhada. Câmera e instalação podem exigir HTTPS.

## 7. O que mudou na implementação

- Quatro funções Vercel, em api/, substituem as funções Netlify.
- server/redis-store.mjs usa REST sobre HTTPS com controle de revisão e operação Lua atômica, evitando que envios simultâneos sobrescrevam registros.
- As credenciais são exclusivamente do servidor; public/ contém apenas a interface, manifesto, assets e service worker. O conteúdo de server/ não é publicado estaticamente.
- A sincronização regular foi reduzida a 30 segundos e não baixa toda a base quando a revisão continua igual. O Colaborador não faz consultas automáticas de registros gerais (não tem acesso a esses dados); ranking/ponto consultam ao abrir as telas e durante uso. Existe botão de atualização manual.
- As rotas /api/ não são interceptadas pelo cache offline. O aplicativo exibe fallback local e não salva PINs de acesso compartilhado em disco no navegador.
- Todos os gráficos, relatórios estratégicos e técnicos, registros borráveis e undo, permissões por perfil, fotos, psicossociais, bem-estar, canal de comunicação, EPIs, DDS, treinamentos, QR por setor, narração, mascote, jogo, ranking e ponto foram reaproveitados.
- Validação de front-end e backend simulados, incluindo concorrência, leitura por revisão, falha do armazenamento, perfis, relatórios, fallback de IA, ponto, ranking, câmera e voz simuladas, manifesto e CSP. Execute `npm test` após extrair. Sem conta Vercel/Redis conectada nesta etapa, ainda não houve implantação real, chamadas reais ao Redis/OpenAI, impressão real, instalação física e testes por leitor de tela.
- Vercel Hobby e Upstash Free têm limites de utilização; ao atingir as cotas, podem suspender recursos. A consulta mais econômica reduz uso, não garante serviço gratuito ilimitado. O protótipo tem limite de tamanho de registros de 3 MB para a base operacional, e fotos são compactadas.
- **Apenas demonstração acadêmica com dados fictícios.** PINs de três dígitos, login aberto de colaborador, canal de relatos e ponto não oferecem segurança ou validade de sistemas corporativos reais. Nunca cadastre informações pessoais, de saúde, denúncias reais, senhas de empresa ou registros de jornada reais. Antes de uso real, seriam necessários autenticação individual, gestão de permissões, auditoria, proteção contra abuso e avaliação de privacidade e conformidade.

Documentação de referência:
- Vercel Functions: https://vercel.com/docs/functions/runtimes/node-js
- Vercel Hobby: https://vercel.com/docs/plans/hobby
- Vercel config: https://vercel.com/docs/project-configuration/vercel-json
- Upstash Redis REST: https://upstash.com/docs/redis/features/restapi
- Integração Upstash/Vercel: https://upstash.com/docs/redis/howto/vercelintegration
- Limites Redis: https://upstash.com/docs/redis/overall/billing
