# Privacy layer and GDPR readiness

## Architecture
Authentication and department entitlement → input validation → pattern-based minimisation → approved processing → validated evidence → authorised user. Original evidence can contain personal data; masking is not anonymisation. No automatic decision about a person should rely solely on model output.

## Current controls
- Email, Latvian phone, formatted personal identity code and Latvian IBAN masking. Names, addresses, unformatted identifiers and special-category data are not comprehensively detected.
- AI disabled by default; use fictional data until the controller approves real-data processing.
- Local model uses loopback; verify outbound firewall and model logging. Knowledge packs expire after 30 days but require physical deletion by an authorised operator. Keep library ACLs restricted; do not publish personal records without approval.

## Acceptance checklist
- [x] Initial pattern minimisation and regression tests added.
- [ ] Verify CI and false positives.
- [ ] Approve purpose, lawful basis, classification and special-category restrictions.
- [ ] Verify subject access, erasure and restriction procedures across all stores, exports, logs and backups.
- [ ] Verify encryption, network boundaries, retention and incident response.
- [ ] Complete processing register, privacy notice, processor terms and DPIA where required.
- [ ] Obtain controller approval before real personal data use.

GDPR Articles 5, 6, 9, 12–22, 25, 28, 30, 32–35 and 44–49 are relevant depending on processing. This document is engineering guidance, not certification. Official text: https://eur-lex.europa.eu/eli/reg/2016/679/oj

## Offline retention maintenance
Stop gateway and publishing processes, verify legal holds and restrict directory access. Run `node privacy-retention.mjs ABSOLUTE_DIR` to preview expired task packs; repeat with `--apply` only after approval. Schedule an approved maintenance window. This does not erase source files, backups or snapshots. Automatic scheduling remains a deployment responsibility.

## Additional controls
Restricted labelled data indicators are rejected before review; this is heuristic, not comprehensive classification. See [privacy operations and acceptance](privacy-operations.md) for operator rights procedures, retention, backups and incident response.
