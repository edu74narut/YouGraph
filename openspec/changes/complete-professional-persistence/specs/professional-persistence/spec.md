## ADDED Requirements

### Requirement: persistent collaborator registration
The system MUST validate registration server-side, create a collaborator-only account and private professional profile transactionally, enforce a unique normalized email, and never accept a requested privileged role.

#### Scenario: successful registration
- GIVEN a valid department and unused email
- WHEN the visitor registers
- THEN a private profile, collaborator account, and persistent session are created atomically

#### Scenario: duplicate email or privilege escalation
- WHEN registration reuses an email or requests RH/leadership access
- THEN the request is rejected without creating records

### Requirement: persistent sessions
The system MUST store revocable expiring authenticated sessions in PostgreSQL and preserve demo session isolation.

#### Scenario: backend restart
- GIVEN a valid registered account session
- WHEN the backend restarts before expiry
- THEN the account session remains usable

### Requirement: professional data persistence and privacy
The system MUST persist owner-authorized profile, skills, career, mentorship, and contribution changes. New profiles are private until explicitly shared. Other users and the assistant MUST not receive private profile data.

#### Scenario: owner edit
- WHEN a collaborator edits their own profile or contribution
- THEN the database and graph reflect it after reload

#### Scenario: private profile
- WHEN another identity loads a directory or assistant evidence
- THEN an unshared account profile and its relationships are excluded
