# SeuBeat

Versão para avaliação local e preparação de homologação. O ZIP original permanece separado. A pasta referencia guarda os scripts anteriores e as observações do protótipo. O servidor publica apenas public e as rotas explícitas da API.

## Executar

Use Node.js 24.18 ou superior na série 24 e execute os comandos na pasta do projeto.

    npm ci
    npm start

Abra http://localhost:3080 usando esse nome de host. O ambiente local usa sandbox, comissionamento de teste de 10%, prévias e produtores fictícios do ZIP. Nos produtos de demonstração o download é apenas um WAV de exemplo. Não use dados reais no teste. Para recomeçar com outro banco, defina DATA_DIR apontando para uma nova pasta privada.

Para validar a venda, entre em Minha conta e crie um perfil de produtor. Em Studio, envie uma prévia curta e um arquivo original diferente, informe o titular e os preços. Abra uma janela anônima como artista, escolha o produto, aceite os termos de teste e finalize. Verifique a licença e o download na biblioteca e atualize o Financeiro do produtor. A venda exclusiva remove o item da vitrine e preserva as compras anteriores. Atualize a página para ver alterações de outra sessão.

Somente no sandbox, para criar o administrador, injete ADMIN_EMAIL e ADMIN_PASSWORD no ambiente de um processo de uso único. A senha deve ter pelo menos 10 caracteres. Execute node server.js admin e descarte as variáveis. Use ADMIN_NAME se precisar de outro nome público. Por padrão a conta se chama SeuBeat e seus produtos formam o catálogo próprio. Reserve esse nome antes de abrir o cadastro. Nenhuma senha vem no pacote.

## Verificações

    npm test
    npm run browser
    npm audit --omit=dev

Os testes usam diretórios temporários e portas de 32984 a 32986. O teste de navegador precisa de Google Chrome instalado. Salva 1440.png e 390.png. A suíte cobre autorização, disputa por exclusividade, comissão, mensagens, isolamento entre ambientes, backup do banco, cadastro e compra local. A comparação de áudio usa dinâmica, periodicidade e variação de amostras no navegador, com até 12 prévias e 30 segundos por arquivo. A busca usa metadados e a recomendação usa favoritos e produtores seguidos. Não há modelo treinado.

## Supabase e implantação

O projeto SeuBeat em São Paulo usa PostgreSQL e o esquema privado seubeat. A migração supabase/migrations/20261214000100_seubeat.sql foi aplicada diretamente pela API de gerenciamento. Não a execute novamente nesta instância. Antes de usar db push, alinhe o histórico de migrações com o SQL já aplicado. A aplicação usa a porta 5432 do pooler em modo de sessão e valida o certificado TLS. O navegador continua falando com o servidor Express. O Supabase Auth valida as credenciais e o servidor vincula as sessões locais à identidade confirmada. O acesso dos clientes anon e authenticated ao esquema é bloqueado. As políticas RLS autorizam o papel de servidor e a API controla o acesso de cada usuário.

- npm start preserva o ambiente SQLite local. Em produção o banco é PostgreSQL. Nenhum dado do sandbox foi importado.
- As variáveis privadas SB_DB_HOST, SB_DB_USER, SB_DB_PASSWORD e SB_CA_FILE ficam em .env.supabase local. A senha administrativa inicial está separada em .env.supabase-admin. Guarde os segredos em um cofre antes de transferir a implantação, nunca os inclua em arquivos públicos ou na imagem Docker. O servidor só precisa das credenciais restritas. O papel seubeat_server herda seubeat_api.
- Crie um arquivo privado de implantação com NODE_ENV=production, ORIGIN HTTPS sem barra final, DATA_DIR absoluto e persistente para uploads, CHECKOUT_ENABLED=no, HOST e PORT. Use node --env-file=.env.supabase --env-file=.env.deploy server.js e configure um proxy HTTPS. Para criar o primeiro administrador no Supabase, siga a seção de autenticação. Reserve a conta SeuBeat antes de expor o cadastro. A comissão inicial está em zero e precisa de aprovação antes de habilitar vendas.
- npm run test:supabase verifica privilégios e força rollback dos dados de teste. node tests/supabase-http.cjs faz uma consulta temporária à API em modo de produção, somente leitura. npm test usa bancos descartáveis locais.
- O comando backup atende somente ao SQLite. Para PostgreSQL, configure cópias cifradas do esquema seubeat e dos dados com pg_dump e credenciais administrativas, preservando também os papéis. Faça backup dos arquivos de áudio em separado e teste a restauração. O servidor ainda depende de um volume privado de arquivos e de uma política de retenção. O volume local recebe apenas arquivos temporários em produção. As cópias dos objetos do Supabase Storage precisam de rotina própria.
- O Dockerfile inclui o certificado público do Supabase. Configure /data como volume privado do usuário node, acesso restrito ao proxy, limites de upload e monitoramento. A imagem ainda precisa de validação no ambiente de destino.
## Pagamentos e licenças

O adaptador de Stripe Checkout utiliza BRL, preços em centavos e métodos dinâmicos. Para homologar, use conta e chaves de teste separadas, STRIPE_SECRET, STRIPE_WEBHOOK e LICENSE_TERMS com texto aprovado para Basic e Exclusive. Configure POST /stripe para checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed e checkout.session.expired. Confira a configuração da conta para cartões e Pix. Use CHECKOUT_ENABLED=yes apenas no ambiente isolado de homologação. O retorno do navegador não concede acesso. A confirmação assinada deve coincidir com o valor e a moeda. Verifique expiração, falhas, entrega duplicada, pagamento assíncrono e reconciliação antes de liberar vendas. Pedidos pendentes podem manter reservas até o recebimento do evento ou reconciliação manual. Não habilite cobranças reais nesta versão.

Cada compra registra a versão aceita dos termos como texto, partes, produto, data, preço e licença. É um registro técnico de aceite. Faltam validação jurídica, identificação formal das partes, regras de uso e cadeia de titularidade. A comissão é calculada por item. O financeiro mostra valores registrados, sem executar transferências.

## Escopo restante para lançamento

- Concluir homologação de Pix, cartões nacionais e internacionais, câmbio, recorrência, divisão de valores, verificação dos recebedores, saques, repasses, devoluções, disputas e conciliação. Validar os percentuais e contratos. Não houve transação real.
- Planos e clubes recebem interesses. Academy e Live publicam conteúdos e inscrições. Boost, suporte, denúncias, saques e parcerias são solicitações para análise. Não há entrega automática de benefícios, veiculação paga, transmissão de eventos, verificação de direitos ou arbitragem automática. Propostas aceitas registram intenção e projetos são registros privados.
- Completar gestão de várias playlists, edição de loja, colaboração, notificações em tempo real, busca por IA, idiomas e moedas. O catálogo usa seis gêneros e dois tipos de licença.
- Configurar SMTP do domínio próprio, MFA administrativo, gestão de consentimento, retenção, exclusão e revisão LGPD. Há exportação individual. Auditar autorização, privacidade do diretório de usuários, prevenção de abuso, CSP com scripts inline, uploads, dependências, desempenho e restauração. Adicionar paginação e monitoramento. A API de estado agrega dados para uma instalação pequena.
- Disponibilizar domínio, hospedagem e backup de mídia, segredos, esteira de deploy, monitoramento e testes de carga. A aplicação não foi publicada externamente.


## Supabase Storage

A migração 20261214000200_storage.sql foi aplicada ao projeto SeuBeat. O script storage.js provisiona e verifica os buckets privados via API. A chave SB_STORAGE_KEY é um segredo privilegiado de servidor. Nunca inclua a chave no frontend, no repositório ou em logs. O arquivo .env.supabase local contém as configurações para este projeto. O ambiente local sem NODE_ENV=production continua isolado em disco.

O Studio envia uma prévia WAV/MP3 de até 15 MB e um original WAV/MP3/ZIP de até 50 MB. O proxy deve aceitar o conjunto e a sobrecarga multipart. O comprador só recebe o original após validação de sessão, pedido pago e titular da compra. O player usa GET /api/audio/:id com suporte a Range e a prévia publicada pode ser ouvida sem login. Prévia não é DRM. Envie trechos com marca d’água. Arquivos idênticos são recusados no servidor de produção.

O limite interno de 900 MB considera os bytes de produtos cadastrados na SeuBeat. As cotas do plano são compartilhadas pela organização. Monitore armazenamento, tráfego, objetos órfãos e uploads interrompidos. O limite interno não controla o tráfego mensal.

Para validar, execute npm run test:storage em ambiente isolado de homologação. O teste grava dois objetos temporários e uma compra sem gateway dentro de uma transação revertida. Ao final, apaga os objetos de teste. Não é uma cobrança.

## Supabase Auth

A migração 20261214000300_auth.sql já está aplicada na SeuBeat. O arquivo privado .env.supabase contém SB_AUTH_KEY, a chave publicável usada pelo servidor para Auth. Não distribua esse arquivo. Use npm run preview e abra http://localhost:3081 no Chrome. Essa versão usa o projeto real e não cobra pagamentos. A porta 3080 continua exclusiva do sandbox.

O endereço de retorno provisório é localhost:3081. Os links devem ser abertos nesse computador. Para recuperar a senha, abra o e-mail no mesmo navegador e perfil que fez o pedido. A recuperação usa PKCE e cookies HttpOnly. O link de e-mail vale 15 minutos. A sessão da aplicação expira em sete dias, pode terminar antes por revogação e é invalidada por alteração da senha. O perfil nasce no primeiro login confirmado. Os papéis públicos são Artista, Produtor e Empresa. A função não é relida dos metadados após o primeiro login. Não existe cadastro público de administrador.

Para promover a primeira conta, confirme o e-mail, entre uma vez e confira o UUID em Authentication > Users. Use o SQL Editor restrito ao proprietário. Substitua o marcador pelo UUID verificado. Não copie esse comando para o navegador público.

    update seubeat.users set role='Admin', name='SeuBeat'
    where auth_id='UUID_CONFIRMADO' and blocked=0 returning id,name,role;

Após registrar o domínio, configure um remetente SMTP verificado, publique os registros SPF, DKIM e DMARC conforme o provedor, valide a entrega e configure em Authentication > URL Configuration a origem HTTPS definitiva e as rotas exatas /auth/confirm e /auth/reset. Atualize ORIGIN no servidor e retire os retornos locais antes da abertura pública. Sem SMTP personalizado, o remetente padrão só envia para a equipe e o limite configurado é dois e-mails por hora. Não adicione clientes à equipe para contornar o limite.

O teste tests/auth-live.cjs usa uma conta efêmera com links gerados pela API administrativa sem enviar e-mail e remove a conta ao final. Execute apenas na homologação com node --env-file=.env.supabase tests/auth-live.cjs. O teste tests/auth-ui.cjs requer a prévia em execução. O teste de entrega real e do ciclo completo pelo link de recuperação depende de uma caixa de entrada.

## Página inicial

A home usa o vinil e a marca do projeto, prévias fornecidas no protótipo para sandbox e ícones Solar de 480 Design via Iconify (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). A navegação principal mantém Lucide. GSAP e ScrollTrigger coordenam as entradas, Lenis controla a rolagem e Three.js desenha as partículas reativas. Os arquivos de distribuição ficam em public. Com o catálogo vazio o seletor abre áreas da plataforma. Com faixas, clique no disco, arraste na horizontal ou use as setas e Enter com foco no disco. Use / para buscar. Teste a home com node tests/home.cjs enquanto localhost:3080 e localhost:3081 estiverem ativos.
