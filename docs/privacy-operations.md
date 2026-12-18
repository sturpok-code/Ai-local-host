# GDPR deployment acceptance and incident response

## Approval gate
Use fictional data until controller approval. Record approved purposes, lawful basis, data categories, recipients, retention, rights procedures, processor agreements, transfer assessment and DPIA decision. Assign privacy owner and security incident owner. No software test certifies GDPR compliance.

## Data subject requests
Verify identity and authority outside the application. Record request date, scope, lawful exceptions and completion. Search relevant application stores, logs, exports and backups. Protect exports and deliver securely. Do not retain additional identity data merely to support requests.
For knowledge packs, identify affected documents and approved retention or legal holds; stop gateway and publishers before maintenance. Use privacy-retention.mjs in preview mode, then --apply after approval. Rebuild approved packs where selective removal is necessary.

## Retention and backups
Inventory all stores and backups. Schedule retention maintenance under a restricted service identity, with approval for legal holds. Verify expired records are inaccessible and deleted according to policy. Test restoration in an isolated fictional-data environment and reapply deletions before reconnecting. Disk encryption, backup expiry and secure disposal require deployment evidence.

## Incident response
Contain exposure, preserve necessary evidence with restricted access, notify controller/security owner immediately, assess risk and document decisions. Controller assesses supervisory authority notification within 72 hours of awareness where required and communication to affected people where high risk applies. Never include raw personal data in ordinary incident logs.

## Evidence required
Record commit SHA, CI run, reviewer, date, synthetic test results, configuration review, encryption evidence, network egress checks, rights exercise, backup restore exercise and approval. Mark untested controls pending. Restricted-data indicators are heuristic and cannot guarantee detection of special-category data.
