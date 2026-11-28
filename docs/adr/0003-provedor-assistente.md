# ADR 0003 — Groq para a primeira integração do assistente

Escolhemos Groq com `openai/gpt-oss-20b`. Confirme os limites efetivos da organização na Groq antes da publicação. O responsável aprovou manualmente a integração depois de configurar uma chave válida. A avaliação de latência, tokens e qualidade factual do YouGraph fica para a F05. O adaptador é HTTPS via fetch e pode rodar no mesmo processo Node da aplicação. [Modelo](https://console.groq.com/docs/model/openai/gpt-oss-20b) · [Limites](https://console.groq.com/docs/rate-limits)

Groq suporta chamadas locais e resposta estrita para o modelo em pedidos separados. A saída estrita escolhe o enquadramento e as citações. O servidor escreve os fatos a partir dos registros autorizados. A configuração Groq oferece Zero Data Retention. Os logs de confiabilidade e abuso podem reter dados por até 30 dias conforme a configuração. Habilite ZDR na organização de demonstração e envie somente dados sintéticos autorizados. [Ferramentas](https://console.groq.com/docs/tool-use/overview) · [Saída estruturada](https://console.groq.com/docs/structured-outputs) · [Tratamento de dados](https://console.groq.com/docs/your-data)

| Alternativa | Consideração |
| --- | --- |
| Gemini | Tem modelos com opção gratuita e chamadas de função. As cotas dependem do projeto e a página de preços indica uso do conteúdo para melhoria de produtos no plano gratuito. [Preços](https://ai.google.dev/gemini-api/docs/pricing) · [Cotas](https://ai.google.dev/gemini-api/docs/rate-limits) |
| OpenRouter | Agrega provedores. Os modelos `:free` têm franquia padrão de 50 requisições diárias e as capacidades e a política dependem da rota. [Plano gratuito](https://openrouter.ai/collections/free-models) |
| OpenAI | GPT-5 Nano oferece ferramentas e saída estruturada com cobrança por tokens. A tarifa publicada para o modelo é US$ 0,05 de entrada e US$ 0,40 de saída por milhão. [Modelos e preço](https://openai.com/index/introducing-gpt-5-for-developers/) |

O contrato `Provider` permite substituição posterior. Use uma organização gratuita dedicada com orçamento configurado antes da publicação.
