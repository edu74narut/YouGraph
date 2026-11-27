# Deploy demonstrativo

Verificação de planos em 27/11/2026. Candidato para a demo: um Render Free Web Service com Docker e um PostgreSQL Neon Free separado.

| Serviço | Limites e efeitos |
| --- | --- |
| Render Free Web Service | 750 horas gratuitas por workspace/mês. Suspende após 15 min sem tráfego. A primeira requisição pode esperar cerca de um minuto. Sistema de arquivos efêmero, compatível com assets compilados sem gravação local. O Render suspende serviços Free se as horas acabarem e aplica as regras de cobrança/suspensão do workspace a tráfego e builds. |
| Render Free Postgres | Expira em 30 dias, inadequado para manter a avaliação aberta além desse prazo. |
| Neon Free | 1 GB por projeto, 100 CU-h/mês e 5 GB de egress por projeto. Computação suspende após 5 min de inatividade. Ao atingir limites mensais, a computação pode ficar suspensa até a renovação. |
| Cloudflare Pages | Alternativa para arquivos estáticos, com 500 builds mensais no Free. Express e PostgreSQL continuariam em serviços próprios. |

Uma origem permanece a configuração inicial para manter sessões simples. Verifique limites no momento da publicação, use plano gratuito, registre a janela de avaliação e meça o primeiro acesso sem keep-alive artificial. Execute migração com a URL direta e seed sintético sobre base dedicada. A aplicação recebe somente credenciais por variáveis do serviço. Configure `/api/health/live` para sondas periódicas do host e use `/api/health/ready` para verificação manual após a migração, evitando manter o banco acordado por polling. Antes de publicar, teste HTTPS, perfis demo, isolamento de alterações e custo da IA. A demonstração é publicada após autorização.

[Render Free](https://render.com/docs/free) · [Render Docker](https://render.com/docs/docker) · [Neon Free](https://neon.com/docs/introduction/plans) · [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
