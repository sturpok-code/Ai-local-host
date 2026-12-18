# Contract tests with fictional Graph responses. Never sign in or contact Microsoft.
$ErrorActionPreference='Stop'
$root=Join-Path $env:RUNNER_TEMP ([guid]::NewGuid().ToString())
$null=New-Item $root -ItemType Directory
$script:context=$null
$script:bad=$false
$script:calls=0
function Get-MgContext { $script:context }
function Connect-MgGraph($ClientId,$TenantId,$Scopes,$ContextScope,$Environment,[switch]$NoWelcome) {
  if ($ContextScope -ne 'Process' -or $Environment -ne 'Global') {throw 'Bad context'}
  $script:context=@{ClientId="$ClientId";TenantId="$TenantId";AuthType='Delegated';Scopes=@($Scopes)}
  if ($script:bad) {$script:context.Scopes+='Mail.ReadWrite'}
}
function Disconnect-MgGraph { $script:context=$null }
function Invoke-MgGraphRequest($Method,$Uri,$OutputType,$Headers) {
  $script:calls++
  if ($Method -ne 'GET' -or !$Uri.StartsWith('https://graph.microsoft.com/v1.0/')) {throw 'Unexpected request'}
  switch ($script:context.Scopes[0]) {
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
    if ([IO.File]::ReadAllText($out) -ne 'Example' -or $script:context) {throw 'Bad export'}
  }
  if ($script:calls -ne 5) {throw 'Bad number of calls'}
  $script:bad=$true
  foreach ($id in 'abc','../abc','abc?bad') {
    $params.ItemId=$id
    $blocked=$false
    try { & "$PSScriptRoot/../integrations/Read-M365.ps1" @params -Source Teams -OutputFile (Join-Path $root 'blocked.txt') }
    catch {$blocked=$true}
    if (!$blocked -or $script:calls -ne 5) {throw 'Expected denial'}
  }
  Write-Host 'PASS Microsoft 365 fictional delegated imports and denial checks'
} finally {Remove-Item $root -Recurse -Force}
