$ErrorActionPreference='Stop'
$file=Join-Path $env:RUNNER_TEMP 'test-plan.json'
$inventory=Join-Path $env:RUNNER_TEMP 'test-inventory.json'
$plan=@{release='abcdef1';model='local';guard='guard'}
@{servers=@('demo.example.invalid');allowed=@($plan)} | ConvertTo-Json -Depth 4 | Set-Content $inventory
foreach ($model in @('local','other','bad:cloud','')) {
  $plan.model=$model
  $plan | ConvertTo-Json | Set-Content $file
  $rejected=$false
  try { & "$PSScriptRoot/Deploy.ps1" -Plan $file -Inventory $inventory -WhatIf } catch { $rejected=$true; if ($model -eq 'local') {throw} }
  if ($rejected -eq ($model -eq 'local')) {throw 'Unexpected plan decision'}
}
Write-Host 'PASS rollout validation and dry-run'
