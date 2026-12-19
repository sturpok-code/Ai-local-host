# MI Local Host roadmap

**Pilot only.** Use fictional data and isolated test accounts. The core Windows deployment supports 26 structured tools and 13 optional AI reviews. Microsoft 365 imports are optional. The core must remain usable without an Azure account.

Unchecked items require evidence before a wider rollout. Record the tested version, environment, expected result, actual result and unresolved risks for each exercise.

## Individual tools

[Download and deploy a single tool](TOOLS.md). Choose by function in English or Latvian. The department controls access. Each archive registers one tool and includes its shared runtime source.

## 1. Verify Windows access and offline operation

- [ ] Create four fictional profiles in each of the eight departments. Cover entry-level staff, an authorised reviewer, a manager and a monitor. Add separate administrator and unmapped accounts. Document expected rights from the configured groups before testing.
- [ ] Test the dashboard and direct API requests for every profile on a domain-joined Windows VM. Check cross-department denial, removal from a group, refreshed sign-in, AI access and scoped document search. Confirm that monitoring privileges alone never grant review access.
- [ ] Disconnect external connectivity and run all 26 structured examples. With a local model configured, verify inference stays on approved hosts. Stop the model and confirm the service reports failure without cloud fallback.
- [ ] In an isolated Microsoft 365 sandbox, verify SharePoint, Teams and Outlook imports respect the signed-in user's permissions. Check denied files, revoked consent and preview cancellation. Confirm no cancelled content reaches review.

## 2. Monitor the orchestrator independently

Propose a separate read-only service with its own heartbeat. Compare the dashboard’s configuration and aggregate counts with observations from a controlled test workstation. Keep it outside the dashboard process and give it no ability to change group membership, mappings or documents.

- [ ] Exercise an allowed calculator, a denied cross-department request and an optional local AI check. Compare observed results with expected permissions and the dashboard state.
- [ ] In an isolated pilot, run one known successful review, repeat it and issue one rejected request. Confirm the successful review count increases by two. Keep review counts separate from distinct employee counts.
- [ ] Stop the orchestrator, freeze the dashboard, interrupt counter storage and stop the monitor separately. Demonstrate that stale or missing signals cannot show a healthy system and that an external alert reaches the operator.
- [ ] Retain only check name, time, outcome and latency. Verify alerts contain no usernames, group lists, document content, file paths or credentials.

## 3. Establish quality, costs and support

- [ ] Run all 52 fictional bilingual cases on the intended local model and repeat on independently labelled examples. Report missed findings, false alerts, skipped runs, blocked requests and failures by language. Record model version, hardware, memory use and response time.
- [ ] Compare matched manual and assisted tasks in both orders. Include correction time and reviewer accuracy. Agree on thresholds before the trial and document the hardware and maintenance cost per completed review.
- [ ] Rehearse a Windows host replacement, restore approved configuration and aggregate storage, then rerun access tests. Record rollback steps, recovery time and the support owner.
- [ ] Complete the [privacy checklist](docs/privacy-layer.md), review model redistribution terms and obtain the repository owner's licence decision before distribution.

## Where to contribute

Start with the [Windows pilot guide](PILOT.md) and [integration guide](docs/pilot-v03.md). Good first contributions include fictional role matrices, English and Latvian model fixtures and monitor outage tests. Share the smallest reproducible case and a sanitised result. Keep employee information and real infrastructure details out of public issues.

The [Entra edition](https://github.com/sturpok-code/Ai-tools) has separate cloud service and deployment requirements.
