# Pilot operations and access tests

Use only fictional content. Set up a dedicated IIS test site as in the README. Run npm ci --ignore-scripts **before** publishing so the spreadsheet module and attribution are included in wwwroot. The browser only needs the published site. Keep Node, configuration, release folders, operator inventory and test scripts outside the site.

## Windows group assignments

Use a distinct Windows security group SID for each setting. Replace D with Legal, Finance, Project, Procurement, IT, Management, Infrastructure or Maintenance. For example, a Finance manager who has no AI access needs MI_SID_Finance and MI_SID_FinanceManager memberships. The lab includes AI membership for the analyst and manager.

| Profile | Suffixes after MI_SID_ | Effective scope |
| --- | --- | --- |
| Entry | DEntry | One starter task in [access.mjs](access.mjs) |
| User | D | Department structured checks |
| Analyst | D + AI | Also departmental AI when enabled and configured |
| Manager | D + DManager | Department structured checks and second-person signoff |
| Admin | Admin | Configuration, summaries, fleet and rollout plans |
| Monitoring service | Monitor | Release and gateway response on /mi-health only |

Group grants combine. A member of two departments gets both sets of workflows. AI applies to **all** full department memberships. A manager-only group grants nothing. Admin adds no department privileges. Unmapped users can load the authenticated public workspace shell without obtaining workflow data. No domain administrator rights are needed by the app. Validate nested memberships and deny-only SIDs with the directory owner. Use a fresh sign-in after changes. A cached token can retain old grants.

## Employee workflow

- Search by name, ID or team. Stars and recent tasks last for this page session. The Teams link opens Microsoft's sharing page with the internal origin and workflow ID. Use only if that metadata can be shared externally. No document text, result, approval code or credentials are attached.
- For tabular workflows, add rows using the labelled fields or drop one UTF-8 comma CSV or plain XLSX file. One contiguous sheet starting at A1, no header or formulas, dates as ISO text, at most 1 MB, 500 rows, 40,000 characters and 2 MB of worksheet and string XML. Avoid formatted numbers, hidden fields and complex workbooks. Compare the preview against the original before reviewing. The server validates the data again. Contract comparison and AI use text.
- Word and Excel exports contain result fields. PDF uses browser Print / Save as PDF. Treat downloaded reports as sensitive. The application cannot revoke downloaded copies.
- For structured results choose **Get review code**. Send the code and exact original input separately through approved channels. A different manager with matching team access reviews the same input, inspects the results, enters the code and approves. The server reruns the calculator and compares keyed fingerprints of the exact source, workflow and results. Codes are single-use, valid for 30 minutes on one gateway, limited to 10 outstanding per submitter and 500 total. Use one process or sticky routing. This is a pilot acknowledgement. Exports are editable, drafts remain available, and no transaction is executed or digitally signed.
- Optionally enter estimated minutes saved over manual work from -480 to 480. Each review receipt permits one report within 30 minutes by the same Windows identity and role set. Admins can group by department and see per-task totals and response counts. Interpret small samples cautiously. Calibrate with timed manual comparisons before making savings claims.
- The process holds temporary keyed identity fingerprints, approval digests, receipt IDs, workflow IDs and aggregate measurements in memory. Restart clears pending approvals, receipts and in-memory counters. [Optional v0.3 aggregate storage](docs/pilot-v03.md) retains review and estimate totals across restarts. Protect crash dumps and prohibit request logging. No approval inbox or persistent audit trail is provided.

## Fleet and updates

Monitoring is optional. Set MI_RELEASE on each peer to its lowercase Git revision (7–40 hex characters). Map MI_SID_Monitor there to the monitoring identity's dedicated group. The monitoring IIS pool must use a dedicated low-privilege service account. Set MI_PEERS only on that server to at most 12 trusted, operator-approved DNS names separated by commas. Use internal HTTPS on 443, correct SPNs, restricted egress and enforce Kerberos with NTLM denied. The gateway uses Negotiate with the pool identity. Never accept peer names from end users. The panel checks the gateway release on load and every minute while open and visible. A reply does not verify inference, database or worker health. The separate cloud comparison uses the imported preflight file.

Set MI_APPROVED_MODELS to a comma-separated display list of approved preloaded model tags. The operator separately verifies weights and guard behaviour. The dashboard exports only release, model and guard. Blank tags request AI off. No local or domain access grants are changed by an export.

For an isolated rollout rehearsal, stage verified immutable release folders under C:\MI\releases\<revision> with published site and installed worker subfolders, writable only by deployment operators. Use a dedicated MI-Local IIS site and pool with exactly one application. Define MI_RELEASE, MI_ROOT, MI_AI_ENABLED, MI_MODEL and MI_GUARD as existing pool environment entries with no overrides in web.config. Keep security group settings outside release content. Configure WinRM over trusted HTTPS with Kerberos and an authorised deployment identity separate from the gateway. Never run this script as the web service.

An operator maintains a protected inventory outside the site, independent of the exported plan. Use a single canary host first. Retain the previous approved tuple and release folders for rollback.

```json
{"servers":["pilot.example.invalid"],"allowed":[{"release":"abcdef1","model":"","guard":""}]}
```

```powershell
./ops/Deploy.ps1 -Plan ./mi-rollout.json -Inventory ./operator-inventory.json -WhatIf
```

Dry-run checks only the plan and inventory. After independent approval, omitting -WhatIf prompts per host, activates the staged site and worker and recycles the pool. Check the actual release, allowed and denied access, and model status before advancing. On failure stop and reapply the previous approved plan to affected hosts. Activation across hosts is sequential and rollback is manual. Never deploy from an untrusted staging folder.

## Reproduce the lab

Use **Directory and Windows access** in GitHub Actions on disposable GitHub-hosted runners. The lab creates 32 team members plus unassigned, AI-only, admin-only, mixed admin/maintenance, dual-department, orphan manager and monitor-only identities. It requires no tenant or external directory credentials. Jobs use generated temporary account credentials. Do not copy the provisioning scripts to enterprise systems.

1. Ubuntu provisions an isolated Samba AD database, reads tokenGroups by SID, checks admin removal and passes the resolved role sets to matrix.test.mjs. AI-off and AI-on runs cover every profile and task. In AI-on tests a rejecting fake guard distinguishes authorised screening from forbidden requests.
2. Windows Server 2025 creates matching **local** users and security groups, publishes the gateway, requires IIS Express Windows Authentication on HTTPS loopback and exercises all user/task pairs with AI off. It checks access to the page, catalogue, fleet, health, summaries, approvals and feedback. Loopback certificate validation is relaxed only in this ephemeral runner.
3. Before any real rollout independently verify domain-joined IIS, actual Kerberos negotiation, token refresh after group changes, nested group policy, filesystem ACLs, peer trust, release rollback and live models. The two jobs do not join Windows to the Samba domain or exercise Entra, Teams delivery or Azure.
