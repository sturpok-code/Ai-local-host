# MI Local Host v0.3 pilot

[Architecture diagram](architecture-v03.svg) · [Access model and lab](../PILOT.md)

Use fictional data and a disposable tenant. The optional features below are independent. The baseline works without a Graph connection, document library or disk metrics.

## Search one workflow

1. A department owner reviews every source, its file name and the intended readers. Only publish documents that **every full member** of this workflow may read. Document permissions from Microsoft 365 do not travel with an exported file. Exclude restricted, individually shared or sensitivity-labelled sources.
2. On the Windows server, create a private directory outside the site and worker tree. Give a publisher write access and the gateway identity read-only access. No employee access, shares, junctions or public web mappings. Configure MI_LIBRARY in the gateway process environment with the absolute path and recycle IIS.
3. In an empty private staging directory, build a collection from reviewed UTF-8 text or Markdown. The example uses an existing workflow ID and fictional file.

```powershell
node knowledge.mjs C:\MI\staging Maintenance maint.schedule C:\MI\fiction\belts.txt
```

4. Inspect the JSON and publish maint.schedule.json into MI_LIBRARY with the intended ACL. Use an atomic replacement on the same volume. Remove the collection immediately when its audience or source access changes. Recheck permissions before renewing it. The CLI refuses overwrites.
5. Sign in with a full Maintenance test identity, choose Preventive maintenance schedule and open **Search approved documents**. Try a word from the file. Repeat with entry-only and admin-only identities. Neither should have search access.

The server checks task availability and full department membership before looking for a file. Collections expire after 30 days. Limits are 40 documents, 40,000 characters per document, 800 per line and 2 MB per collection. A SHA-256 digest identifies the normalized text. It cannot authenticate the publisher. Keep file permissions restrictive.

Search ranks lines by distinct matching words. The five highest matches are candidates. A structured workflow returns matching excerpts directly. An AI workflow also requires the AI group, configured local models and a positive guard result before the model may select one candidate or abstain. Citations show the file, line and digest prefix. Read the original before acting. A failed search is inconclusive. The portal does not index live sites or publish employee imports.

## Import one Microsoft 365 item

**Without Graph** use the signed-in desktop application to save an approved copy of a SharePoint document, Teams WebVTT transcript or Outlook plain text message. Select an AI workflow in MI and choose the file. The browser extracts text locally. Review the preview before clicking Review. A selected file never enters the shared library automatically.

**With Graph** run the optional [PowerShell helper](../integrations/Read-M365.ps1) on an employee workstation. This is a separate delegated sign-in. Windows group membership controls MI access and does not issue Graph tokens. The application server receives only submitted review text. No mailbox polling, sends, Teams posts or application-wide permissions are needed.

Use PowerShell 7.2+, Microsoft.Graph.Authentication and an approved single-tenant public client registration for interactive desktop sign-in with a localhost redirect. Use separate registrations for separate scopes. Start a fresh PowerShell process for each import. Confirm the account and tenant. Only use IDs obtained from a trusted source in the test tenant.

| Source | Delegated scope | ContainerId | ItemId | Output |
| --- | --- | --- | --- | --- |
| [SharePoint](https://learn.microsoft.com/graph/api/driveitem-get-content) | Files.Read | Drive ID | Drive item ID | Same extension as source |
| [Teams](https://learn.microsoft.com/graph/api/chatmessage-get) | Chat.Read | Chat ID | Message ID | TXT, plain text chat only |
| [Outlook](https://learn.microsoft.com/graph/api/message-get) | Mail.Read | Omit | Message ID in own mailbox | TXT, plain text body |

These grants can cover more than one item. The helper limits its own requests to the selected item. Do not broaden consent if a site denies access. Use an approved manual export instead. No channel messages, attachments, HTML chat messages, protected files or mailbox searches. The helper rejects extra scopes and existing output files. Use a user-private directory outside synchronised folders. Delete the temporary copy after review. Local copies are independent of later cloud permission changes.

```powershell
# Populate these variables from the disposable tenant. Run one command per fresh session.
$auth = @{ TenantId=$tenantGuid; ClientId=$publicClientGuid }
./integrations/Read-M365.ps1 @auth -Source SharePoint -ContainerId $drive -ItemId $item -OutputFile "$HOME\MI-private\sample.docx"
./integrations/Read-M365.ps1 @auth -Source Teams -ContainerId $chat -ItemId $message -OutputFile "$HOME\MI-private\chat.txt"
./integrations/Read-M365.ps1 @auth -Source Outlook -ItemId $message -OutputFile "$HOME\MI-private\mail.txt"
```

Browser imports accept TXT, MD, DOCX and VTT up to 2 MB and 40,000 extracted characters. DOCX extracts main body text only. Images, headers, footnotes and embedded files can be absent. Transcript timing lines are omitted. Check against the original. No HTML executes. A human must approve sharing text with MI.

## Keep aggregate totals after restart

Default counters live in memory. To persist them, set MI_METRICS_DIR to a separate private, existing local directory outside the site. Restrict modification to the gateway identity and trusted operators. Use one process and disable overlapping recycling. Stop the old instance before a replacement starts.

The gateway replaces usage.json after each successful review or accepted estimate. It stores a start time and per-workflow review counts, report counts and signed minute sums. No text, account identifiers, questions or receipts are saved. Searches do not count as reviews. Pending approvals and estimate receipts expire on restart. A lock conflict or invalid snapshot prevents startup. Do not enable this on shared storage. Agree on a retention period and rotate or remove the snapshot with the gateway stopped. Review small groups for inference risks.

## Verification

Run npm test, then check the Windows and Samba workflow. Windows tests verify search access across all 39 profiles and compare aggregate totals after restarting IIS Express. The PowerShell contract tests use simulated responses only. Before enabling the helper, verify allowed and denied reads, account selection and revoked consent against a disposable Entra tenant.

The [model workflow](../.github/workflows/model.yml) runs a small public Qwen model on a disposable CPU runner with fixed fictional samples. Use the manual trigger after merge. The same test model plays both roles for this benchmark only. It measures 52 bilingual reviews across all 13 AI workflows and two passage selections. Inspect correct, wrong, blocked and failed counts individually. A completed benchmark does not establish accuracy or validate the guard. Use distinct approved models, independent bilingual evaluation and network isolation before any deployment decision.
