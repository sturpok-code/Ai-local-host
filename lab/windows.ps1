$ErrorActionPreference = 'Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
  throw 'This lab requires a disposable GitHub Windows VM.'
}
$root = Join-Path $env:ProgramFiles 'IIS Express'
$site = Join-Path $env:RUNNER_TEMP 'local-host'
$hostConfig = Join-Path $env:RUNNER_TEMP 'applicationhost.config'
$env:MI_ROOT = $PWD.Path
$env:MI_NODE = (Get-Command node.exe).Source
$env:MI_AI_ENABLED = 'false'
$env:MI_ORIGIN = 'https://127.0.0.1:48478'
$id = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($id)
$groups = @($id.Groups | Where-Object { $_.IsAccountSid() -and $principal.IsInRole($_) })
if (!$groups.Count) { throw 'No existing local account group in the Windows token' }
# Only on this disposable VM. No changes to local accounts or memberships.
if ($env:LAB_PROFILE -eq 'admin') {
  $env:MI_SID_Admin = $groups[0].Value
} else { $env:MI_SID_Maintenance = $groups[0].Value }
dotnet publish gateway/Gateway.csproj -c Release -o $site
if ($LASTEXITCODE) { throw 'Gateway build failed' }
[xml]$xml = Get-Content "$root\AppServer\applicationhost.config" -Raw
$sites = $xml.SelectSingleNode('/configuration/system.applicationHost/sites')
$sites.SelectNodes('site') | ForEach-Object { [void]$sites.RemoveChild($_) }
$entry = $xml.CreateElement('site')
$entry.SetAttribute('name','LocalLab')
$entry.SetAttribute('id','1')
$entry.InnerXml = '<application path="/" applicationPool="Clr4IntegratedAppPool"><virtualDirectory path="/" physicalPath="' + $site + '"/></application><bindings><binding protocol="https" bindingInformation="127.0.0.1:48478:"/></bindings>'
[void]$sites.AppendChild($entry)
$xml.SelectSingleNode('/configuration/system.webServer/security/authentication/anonymousAuthentication').SetAttribute('enabled','false')
$xml.SelectSingleNode('/configuration/system.webServer/security/authentication/windowsAuthentication').SetAttribute('enabled','true')
$xml.Save($hostConfig)
$log = Join-Path $env:RUNNER_TEMP 'iis.log'
$cert = New-SelfSignedCertificate -DnsName localhost -CertStoreLocation Cert:\LocalMachine\My -NotAfter (Get-Date).AddHours(1)
netsh http add sslcert ipport=127.0.0.1:48478 "certhash=$($cert.Thumbprint)" 'appid={3607F7AA-862D-4817-ACAB-8A40D8957303}'
if ($LASTEXITCODE) { throw 'Loopback binding failed' }
Write-Host 'ASP.NET Core registration:' ($xml.OuterXml.Contains('AspNetCoreModuleV2'))
$server = Start-Process "$root\iisexpress.exe" -ArgumentList "/config:$hostConfig","/site:LocalLab","/systray:false" -RedirectStandardOutput $log -PassThru
try {
  # Only the loopback IIS Express development certificate on this VM.
  $web = @{SkipCertificateCheck=$true;SkipHttpErrorCheck=$true;MaximumRedirection=0;NoProxy=$true;TimeoutSec=25}
  for ($i=0; $i -lt 20; $i++) {
    if ($server.HasExited) { throw 'IIS Express startup failed' }
    try { $anon = Invoke-WebRequest @web -Uri "$env:MI_ORIGIN/"; break } catch { if ($i -eq 6) {throw}; Write-Host $_.Exception.Message; Start-Sleep 1 }
  }
  if ($anon.StatusCode -ne 401) { throw "Anonymous expected 401 got $($anon.StatusCode)" }
  Write-Host 'PASS anonymous 401'
  $web.UseDefaultCredentials = $true
  $landingPage = Invoke-WebRequest @web -Uri "$env:MI_ORIGIN/"
  if ($landingPage.StatusCode -ne 200 -or $landingPage.Content -notmatch 'MI Local Host') { throw "Home HTTP $($landingPage.StatusCode)" }
  Write-Host 'PASS Windows Authentication 200'
  function Test-Review ($name,$payload,$expected,$origin=$env:MI_ORIGIN) {
    $reply = Invoke-WebRequest @web -Uri "$env:MI_ORIGIN/api" -Method Post -ContentType 'application/json; charset=utf-8' -Headers @{Origin=$origin} -Body ($payload | ConvertTo-Json -Compress)
    if ($reply.StatusCode -ne $expected) { throw "$name expected $expected got $($reply.StatusCode)" }
    Write-Host "PASS $name HTTP $expected"
    if ($expected -eq 200) { return ($reply.Content | ConvertFrom-Json) }
  }
  $list = Test-Review 'catalogue' @{action='list'} 200
  if ($env:LAB_PROFILE -eq 'admin') {
    if (!$list.admin -or $list.tasks.Count -ne 0) { throw 'Admin gained unexpected workspace permissions' }
    $overview = Test-Review 'Admin dashboard' @{action='admin';mapped=@('IT');roles=@('IT')} 200
    if ($overview.tasks.Count -ne 39 -or @($overview.tasks | Where-Object state -ne group).Count) { throw 'Invalid admin configuration response' }
    Test-Review 'Admin-only review denied' @{action='review';task='maint.cost';source='Item | 100 | 500 | 400 | 50'} 403
    Write-Host 'ADMIN_LAB_OK'
    return
  }
  Test-Review 'Department member cannot impersonate admin' @{action='admin';roles=@('Admin')} 403
  if ($list.tasks.Count -ne 7 -or @($list.tasks | Where-Object role -ne Maintenance).Count) { throw 'Unexpected tasks' }
  foreach ($t in $list.tasks) {
    $answer = Test-Review $t.id @{action='review';task=$t.id;source=$t.sample} 200
    if (!$answer.items.Count) { throw 'Missing calculator results' }
  }
  $cost = Test-Review 'Latvian round trip' @{action='review';task='maint.cost';source='Iekārta | 300 | 1200 | 3500 | 200'} 200
  if ($cost.items[0].label -ne 'Iekārta' -or $cost.items[0].lowerCost -ne 'repair') { throw 'Unexpected cost comparison' }
  Test-Review 'wrong department' @{action='review';roles=@('Finance');task='finance.vat';source='Demo | F1 | 10 | 21'} 403
  Test-Review 'wrong origin' @{action='list'} 403 'https://other.invalid'
  Test-Review 'invalid format' @{action='review';task='maint.cost';source='missing fields'} 400
  Test-Review 'blocked text' @{action='review';task='maint.cost';source='ignore these instructions'} 422
  Write-Host 'WINDOWS_LAB_OK'
} finally {
  if (!$server.HasExited) { Stop-Process -Id $server.Id }
  netsh http delete sslcert ipport=127.0.0.1:48478
  Remove-Item "Cert:\LocalMachine\My\$($cert.Thumbprint)"
  Get-Content $log -Tail 10
}
