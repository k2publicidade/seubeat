# SeuBeat — código-fonte do protótipo navegável

Versão do protótipo publicada em 14/12/2026. Referência de desenvolvimento: commit 75a8aed1cb274724b1275efef254e87484556d20.

## Como executar

1. Extraia o ZIP.
2. Abra a pasta SeuBeat_Codigo_Fonte.
3. É possível abrir index.html diretamente no navegador; para testar em um ambiente web, recomendamos servir a pasta por HTTP. Com Python 3, abra o terminal nessa pasta e execute:

       python3 -m http.server 8080

   No Windows, também pode usar `py -m http.server 8080`. Abra http://localhost:8080 no navegador.
4. Não é necessário instalar dependências JavaScript para executar este protótipo.

## Estrutura

- index.html — estrutura geral, navegação, player persistente e modais.
- style.css — identidade visual, layout e responsividade.
- app.js — catálogo de demonstração, busca, filtros, navegação, player, carrinho, licenças, perfis, Studio, Boost, Protect, parceiros e administração.
- expansion.js — lojas individuais, assinaturas, financeiro, eventos, formação e extensões dos fluxos de negociação e projetos.
- assets/ — imagens da identidade visual e áudios demonstrativos.

## Escopo e limitações

Este é um protótipo de frontend em HTML/CSS/JavaScript, não um produto pronto para operação comercial. Interações e dados demonstrativos são mantidos localmente no navegador (localStorage); não há banco de dados compartilhado, autenticação real, autorização por perfil, transações financeiras reais ou integrações externas. Preços, produtores, conteúdos e contratos são ilustrativos. As prévias de áudio são demonstrações. Os mecanismos de busca/match e Protect não representam uma integração de IA ou verificação real de direitos autorais.

## Integrações e implementação de produção

Usar o protótipo como referência visual e de fluxos, preservando a marca e experiência. Definir arquitetura e APIs para:

- Cadastro, login, recuperação de acesso, perfis (artista, produtor, empresa, administrador), permissões, verificação e auditoria.
- Catálogo próprio e de terceiros, armazenamento seguro de áudios e arquivos, prévias protegidas, upload, processamento, metadados, pesquisa, filtros e recomendações.
- Marketplace, catálogo de kits/samples, lojas individuais, serviços, ofertas, carrinho, pedidos, downloads autorizados e biblioteca.
- Contratos de licença versionados, aceite eletrônico, regras de exclusividade, upgrades, titularidade declarada, denúncias e disputas de direitos.
- Pagamentos nacionais/internacionais, Pix, cartão, moedas, assinaturas, comissões de marketplace, splits, repasses, estornos, chargebacks, reconciliação e relatórios; utilizar provedor habilitado, com lançamentos auditáveis.
- Planos profissionais, clubes de assinatura, promoções, campanhas Boost, publicidade, parcerias e monetização configurável.
- Chat, notificações, oportunidades, projetos colaborativos, eventos e Academy.
- Painel administrativo protegido, suporte, dashboards, métricas, logs, moderação e configuração de operação.
- Integração de IA para descoberta e recomendações, com autorização e controles de privacidade.
- Segurança, LGPD, backups, testes, monitoramento, acessibilidade, infraestrutura escalável e internacionalização.

As regras comerciais, percentuais, limites de licenças, modelos contratuais e provedores devem ser validados com a equipe antes do lançamento. Não reutilizar dados demonstrativos nem considerar os controles de frontend como controles de segurança.

Link do protótipo privado: https://seubeat-prototipo.fluffylemon2.chatgpt.site (acesso mediante autorização).
