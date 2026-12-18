# Contract tests with fictional Graph responses. Never sign in or contact Microsoft.
$ErrorActionPreference='Stop'
$root=Join-Path $env:RUNNER_TEMP ([guid]::NewGuid().ToString())
$null=New-Item $root -ItemType Directory
$state=@{context=$null;bad=$false;calls=0}
function Get-MgContext { $state.context }
function Connect-MgGraph($ClientId,$TenantId,$Scopes,$ContextScope,$Environment,[switch]$NoWelcome) {
  if ($ContextScope -ne 'Process' -or $Environment -ne 'Global') {throw 'Bad context'}
  $state.context=@{ClientId="$ClientId";TenantId="$TenantId";AuthType='Delegated';Scopes=@($Scopes)}
  if ($state.bad) {$state.context.Scopes+='Mail.ReadWrite'}
}
function Disconnect-MgGraph { $state.context=$null }
function Invoke-MgGraphRequest($Method,$Uri,$OutputType,$Headers) {
  $state.calls++
  if ($Method -ne 'GET' -or !$Uri.StartsWith('https://graph.microsoft.com/v1.0/')) {throw 'Unexpected request'}
  switch ($state.context.Scopes[0]) {
    'Mail.Read' {
      if ($Uri -notlike '*/me/messages/abc*' -or $Headers.Prefer -ne 'outlook.body-content-type="text"') {throw 'Mail mismatch'}
    }
    'Chat.Read' { if ($Uri -notlike '*/chats/group/messages/abc') {throw 'Chat mismatch'} }
    'Files.Read' {
      if ($Uri -notlike '*/drives/group/items/abc*') {throw 'File mismatch'}
      if ($Uri.EndsWith('/content')) {
        $r=[Net.Http.HttpResponseMessage]::new()
        $r.Content=[Net.Http.StringContent]::new('Example')
        return $r
      }
      return @{file=@{mimeType='text/plain'};name='test.txt';size=7;eTag='1'}
    }
    default {throw 'Unexpected scope'}
  }
  return @{body=@{contentType='text';content='Example'}}
}
try {
  $params=@{ClientId=[guid]::NewGuid();TenantId=[guid]::NewGuid();ItemId='abc';ContainerId='group'}
  foreach ($kind in 'Teams','Outlook','SharePoint') {
    $out=Join-Path $root "$kind.txt"
    & "$PSScriptRoot/../integrations/Read-M365.ps1" @params -Source $kind -OutputFile $out
    if ([IO.File]::ReadAllText($out) -ne 'Example' -or $state.context) {throw 'Bad export'}
  }
  if ($state.calls -ne 5) {throw 'Bad number of calls'}
  $state.bad=$true
  foreach ($id in 'abc','../abc','abc?bad') {
    $params.ItemId=$id
    $blocked=$false
    try { & "$PSScriptRoot/../integrations/Read-M365.ps1" @params -Source Teams -OutputFile (Join-Path $root 'blocked.txt') }
    catch {$blocked=$true}
    if (!$blocked -or $state.calls -ne 5) {throw 'Expected denial'}
  }
  Write-Host 'PASS Microsoft 365 fictional delegated imports and denial checks'
} finally {Remove-Item $root -Recurse -Force}
