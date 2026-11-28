# Design

Prisma/PostgreSQL stores user accounts linked one-to-one with Person and stores only SHA-256 hashes of random session tokens. Passwords use scrypt. Existing demo roles and in-memory overlays remain separate. New people default to private; directories include only shared seed profiles and the authenticated owner's private profile. Profile skills and trajectory remain on existing Person columns, while progress and voluntary mentoring skills are stored as person fields. Contributions use the existing Membership relation.
