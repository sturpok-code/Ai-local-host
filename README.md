# MI Local Host

Independent on-premises pilot derived from [MI Tools](https://github.com/sturpok-code/mi-tools). Use fictional data only. The core application runs without Azure, Graph or a cloud account. The optional workstation helper uses delegated Microsoft Graph access. This project has its own Git history.

| Mode | Workflows | Access |
| --- | --- | --- |
| Local Basic | 26 calculators, comparisons and structured checks | Matching Windows department group |
| Local AI | 13 additional evidence classification tasks | Department group plus AI group and explicit server configuration |

See [Pilot operations and access tests](PILOT.md) for entry, manager and monitor roles, file import and export, review codes, usage estimates and rollout controls.

## v0.3 pilot architecture

[Setup, Microsoft 365 permissions and test guide](docs/pilot-v03.md)

Search approved workflow documents in English or Latvian. Preview a selected SharePoint document, Teams transcript or Outlook text file before review. Optional delegated Graph reads run on the user’s workstation. The server can persist aggregate counters in a private local folder.

![MI Local Host v0.3 showing workstation imports, Windows group checks, scoped document search, local AI and aggregate reporting](docs/architecture-v03.svg)

[Open the v0.3 diagram](docs/architecture-v03.svg)

### Original review architecture

![MI Local Host review flow through IIS, Windows group checks and the Node.js worker to structured calculations or optional local AI, then back to the reviewer](docs/architecture.svg)

[Open the full-size diagram](docs/architecture.svg)

The proposed pilot uses one Windows server. The [gateway](gateway/Program.cs) reads group membership from the authenticated Windows token. The [worker](worker.mjs) checks the selected task against those roles. Only AI tasks use Ollama. If any section fails screening, classification stops and the reviewer receives no findings.

**Before deployment**, verify Windows sign-in and group restrictions in a test domain. For AI, also test the guard and model on fictional cases and confirm that outbound connections are blocked. The loopback address alone does not establish network isolation.

## Try the offline calculations

From this directory with Node.js 24 and the locked dependency installed, run the following. The demo uses built-in fictional samples only. It opens no listener and tests no Windows identity.

```powershell
npm ci --ignore-scripts
npm test
npm run demo
```

Install packages and prepare deployment artefacts in an approved build environment before moving to an isolated network. The worker uses diff. The published browser module uses fflate. The web interface accepts pasted text in English or Latvian and shows source rows and computed fields. Technical field names remain in English. VAT, budget, KPI and quote results support numeric CSV export. There is no mail sync, background scheduling, stored review history or automatic action.

## Windows pilot

1. Build on Windows with the .NET 10 SDK using `dotnet publish gateway/Gateway.csproj -c Release -o C:\MI\site`. Install the corresponding ASP.NET Core Hosting Bundle and IIS Windows Authentication feature on a dedicated test host. Place the Node worker project and installed dependencies outside the site in a separate read-only directory such as `C:\MI\worker`. Keep the site root limited to published gateway output.
2. Use a dedicated low-privilege app pool, in-process hosting, a single HTTPS site at the domain root, a trusted certificate and a matching internal DNS name. Enable Windows Authentication and disable Anonymous Authentication. Have the AD administrator validate the HTTP SPN and Kerberos negotiation. Windows authentication alone does not ensure Kerberos. Enforce the organisation's NTLM policy.
3. Set the following application environment values outside source control and recycle the pool. Use actual security group SIDs from the test domain. No groups are created automatically. The examples below are fictional.

```text
MI_ORIGIN=https://mi.example.invalid
MI_NODE=C:\Program Files\nodejs\node.exe
MI_ROOT=C:\MI\worker
MI_SID_Maintenance=S-1-5-21-111111111-222222222-333333333-1101
MI_SID_Procurement=S-1-5-21-111111111-222222222-333333333-1102
MI_AI_ENABLED=false
```

4. Base SID suffixes are Legal, Finance, Project, Procurement, IT, Management, Infrastructure, Maintenance, AI and Admin. Use a distinct group per role. Missing mappings grant nothing. The gateway reads the authenticated Windows token on each request. Group changes may require fresh Windows sign-in. Restrict local logon and protect the worker directory. Only IIS is an authentication boundary. Never expose the stdin worker as a network service.
5. Apply IIS rate limits, disable request body logging and restrict network access. The gateway allows two concurrent worker processes per instance, a 256000-byte request and a 110-second deadline. Check that unauthenticated users, wrong groups and forged request roles cannot obtain results. Verify one permitted calculator, a denied calculator and group removal with a fresh token before broadening the trial.

## Workflow administration

Set `MI_SID_Admin` to a separate Windows security group SID and recycle the gateway. Open **Administration** from the workspace or visit `/admin.html`. The static page contains no configuration. The server checks group membership before returning the overview. Admin membership alone grants no review permission. Leave this mapping unset to disable admin access.

The overview shows the 39 workflows, required department, processing type, local configuration and successful local reviews since the displayed start time. Counts exclude failed requests and reset on restart unless MI_METRICS_DIR is enabled. They are separate for each gateway instance. There is no stored activity log. A configured task may still be unavailable to a user or have an unreachable model.

### Reading the dashboard

With all eight departments mapped, no workflow exclusions and AI off, 26 of 39 workflows are configured. The summary cards cover all departments even when the table is filtered. **Local reviews** counts successful review runs. Repeat runs count separately. The dashboard does not count distinct employees.

**Minutes saved · estimates** shows the sum of voluntary estimates followed by the number of reports. Negative values mean the task took longer. A dash means no estimate was submitted. These totals follow the same retention setting as review counts.

For example, a fictional spare parts row with 20 reviews and **24 · 8** means 8 reviews (40%) have estimates averaging 3 minutes saved. The other 12 reviews have unknown savings. Compare timed manual and assisted reviews, including corrections and approval, before estimating an overall benefit.

### Compare with MI Tools

In the [MI Tools](https://github.com/sturpok-code/mi-tools) API directory with its normal settings loaded, run this Node 24 command. It uses the existing local configuration check. It creates a new file without overwriting an existing one.

```powershell
node --input-type=module -e "import { checkConfig } from './preflight.mjs'; import { writeFileSync } from 'node:fs'; const {mode,enabled}=checkConfig(process.env); writeFileSync('mi-cloud.json',JSON.stringify({checked:new Date().toISOString(),mode,enabled}),{flag:'wx'})"
```

Open **Import JSON** and choose the file. The report stays in browser memory until removed or the page is reloaded. It contains only the time, mode and configured workflow IDs. Use **Differences** to compare availability. Always verify the file source and time. Reports are unsigned, do not check service health and can be stale. Keep configuration files out of source control.

### Plan changes

**Plan changes** starts with all configured workflows for one environment, regardless of search filters. Clear boxes to draft a smaller `MI_TASKS` list. Copying it does not apply changes. Compare against the current service configuration first, especially after any group or licence changes. Any omitted ID, including one unavailable today, stays excluded until added again.

Apply an approved list in the selected service environment and restart that service. Test allowed and denied access and restore the previous setting if necessary. Without `MI_TASKS`, local access follows the existing role and AI configuration. An empty, unknown or duplicate ID disables local reviews until fixed. The list cannot bypass Windows groups or enable AI. The cloud service retains its own Entra and SKU checks.

## Optional local inference

Keep AI off until the following controls have been independently tested. Install a dedicated Ollama service on the worker host, bind only to loopback, disable its cloud features and deny external egress for both Ollama and Node. Use approved, preloaded local weights and record their digests and model terms. Test egress denial independently. A local API address alone cannot guarantee local inference.

Set MI_SID_AI to the separate AI group SID, MI_MODEL and MI_GUARD to installed local model tags, and MI_AI_ENABLED to true. Use a dedicated injection screening model that follows the JSON contract in worker.mjs. Model names containing “cloud” are refused. The local runtime handles tokenization. No separate tokenizer service is required.

The worker screens input locally, masks common emails and Latvian phone numbers for inference, then requires a positive safety response for every section before classification. A failed or ambiguous scan blocks the review. Label and line validation restricts results to source evidence. Initial screening itself uses local inference. No fallback to Azure is implemented. No model or guard weights are shipped.

Local screening has not demonstrated parity with Azure Prompt Shields. Injection, incomplete masking, model mistakes and context truncation remain possible. Review the original in full. Check the service's own logs and retention. Keep real documents out of the pilot.

## How evidence suggestions are filtered

The guard must clear every prepared section before any classification. The worker uses [English and Latvian wording rules](evidence.mjs) to narrow the possible labels on each line. If no line qualifies, the classifier is skipped. Otherwise the classifier can use the other lines as context. The worker validates the model response against the task and checks each proposed label against the cited line before showing it. A keyword alone cannot generate a finding.

The browser reports two counts. **Lines excluded** counts distinct nonblank source lines without eligible labels. **Filtered suggestions** counts rejected model proposals before deduplication, so repeated proposals from overlapping sections can count more than once. A section at the output limit still triggers a warning even if some proposals were filtered.

These rules favour precision. A synonym, a fact split across lines or mixed statements can cause a miss. Titles and negations can still produce false positives. Check the original even when the result is empty. The wording rules do not provide injection protection.

## Validation

Tests exercise the 26 structured examples and scripted responses for 52 bilingual cases. For a regression check, run each evaluation.json source through the assigned task and record returned [line, label] pairs under each fixture ID. Use empty arrays for no findings. Run `npm run evaluate -- results.json` on those predictions. Never pass the expected answers into the model. Compare both languages and review missed cases. Use separate, independently annotated documents for deployment decisions. Report how many no-match cases produced a false alert, how many positive cases were missed and how often the classifier was skipped. Count blocked and failed reviews separately from successful empty reviews.

Windows CI builds the gateway and tests the Node worker. Real AD sign-in, actual inference quality, network isolation and capacity require sandbox testing. This is a pilot, not a production deployment.


## Privacy layer

See [privacy architecture and GDPR acceptance checklist](docs/privacy-layer.md). Real personal data requires deployment-specific controller approval.
