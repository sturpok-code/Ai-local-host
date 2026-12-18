# MI Local Host

Independent on-premises pilot derived from [MI Tools](https://github.com/sturpok-code/mi-tools). Use fictional data only. No Azure service, Graph permission, cloud account or API key is required by the application. This project has its own Git history.

| Mode | Workflows | Access |
| --- | --- | --- |
| Local Basic | 26 calculators, comparisons and structured checks | Matching Windows department group |
| Local AI | 13 additional evidence classification tasks | Department group plus AI group and explicit server configuration |

## Proposed architecture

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

Install packages and prepare deployment artefacts in an approved build environment before moving to an isolated network. The only npm runtime package is diff. The web interface accepts pasted text in English or Latvian and shows source rows and computed fields. Technical field names remain in English. VAT, budget, KPI and quote results support numeric CSV export. There is no mail sync, background scheduling, stored review history or automatic action.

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

4. Supported SID suffixes are Legal, Finance, Project, Procurement, IT, Management, Infrastructure, Maintenance and AI. Use a distinct group per role. Missing mappings grant nothing. The gateway reads the authenticated Windows token on each request. Group changes may require fresh Windows sign-in. Restrict local logon and protect the worker directory. Only IIS is an authentication boundary. Never expose the stdin worker as a network service.
5. Apply IIS rate limits, disable request body logging and restrict network access. The gateway allows two concurrent worker processes per instance, a 256000-byte request and a 110-second deadline. Check that unauthenticated users, wrong groups and forged request roles cannot obtain results. Verify one permitted calculator, a denied calculator and group removal with a fresh token before broadening the trial.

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
