## Context

Sessão demonstrativa compõe a demonstração de 29 de novembro de 2026.

## Decisions

Três identidades sintéticas fixas. Um token opaco identifica uma sessão com expiração em PostgreSQL. O navegador recebe cookie HttpOnly, com SameSite=Lax e Secure em HTTPS. Mutações validam a origem. Cada visitante tem identidade de sessão própria para isolar edições de demonstração.
