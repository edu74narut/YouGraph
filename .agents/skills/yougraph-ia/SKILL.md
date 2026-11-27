---
name: yougraph-ia
description: Implemente recuperação GraphRAG, instruções assistivas, ferramenta tipada, provedores LLM e realce de evidências na interface.
---

# YouGraph — ia

Siga docs/ai/assistente-v1.md. Autorize a consulta antes de agregar ou expandir relações. Normalize termos e limite contexto por ferramenta e tamanho. Valide resposta estruturada com Zod e derive destaques da lista permitida de IDs. Use as mesmas consultas para modo demo e real, com indicação explícita.

Verifique casos positivos, registros ausentes, texto recuperado que tenta alterar instruções, autorização, timeout e cotas. Registre a execução de uma chamada real separadamente da suíte com adaptador de teste.
