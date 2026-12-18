#requires -Version 7.2
# Run in a fresh PowerShell process on the user's workstation.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('SharePoint','Teams','Outlook')][string]$Source,
  [Parameter(Mandatory)][guid]$TenantId,
  [Parameter(Mandatory)][guid]$ClientId,
  [Parameter(Mandatory)][string]$ItemId,
  [string]$ContainerId,
  [Parameter(Mandatory)][string]$OutputFile
)
$ErrorActionPreference='Stop'
function Segment([string]$value) {
  if ($value -cnotmatch '\A[A-Za-z0-9!_:@.+=/-]{1,512}\z' -or $value -in @('.','..') -or $value.Contains('/')) {
    throw 'Expected a Graph item ID'
  }
  [uri]::EscapeDataString($value)
}
$id=Segment $ItemId
$base='https://graph.microsoft.com/v1.0'
switch ($Source) {
  'SharePoint' {
    $scope='Files.Read'
    $uri="$base/drives/$(Segment $ContainerId)/items/$id"
  }
  'Teams' {
    $scope='Chat.Read'
    $uri="$base/chats/$(Segment $ContainerId)/messages/$id"
  }
  'Outlook' {
    $scope='Mail.Read'
    $uri="$base/me/messages/$id" + '?$select=body'
  }
}
if (![IO.Path]::IsPathFullyQualified($OutputFile) -or [IO.File]::Exists($OutputFile)) {throw 'Use a new absolute file path'}
$ext=[IO.Path]::GetExtension($OutputFile).ToLowerInvariant()
if ($ext -notin @('.txt','.md','.docx','.vtt') -or ($Source -ne 'SharePoint' -and $ext -ne '.txt')) {throw 'Wrong output format'}
if (Get-MgContext) {throw 'Use a fresh session without an active Graph connection'}
try {
  Connect-MgGraph -ClientId $ClientId -TenantId $TenantId -Scopes $scope -ContextScope Process -Environment Global -NoWelcome | Out-Null
  $ctx=Get-MgContext
  if ($ctx.AuthType -ne 'Delegated' -or $ctx.TenantId -ne $TenantId.ToString() -or
      $ctx.ClientId -ne $ClientId.ToString() -or $ctx.Scopes -notcontains $scope -or
      @($ctx.Scopes | Where-Object {$_ -notin @($scope,'openid','profile','email','offline_access')}).Count) {
    throw 'Check the tenant, client and delegated scopes'
  }
  if ($Source -eq 'SharePoint') {
    $meta=Invoke-MgGraphRequest -Method GET -Uri ($uri+'?$select=name,size,file,eTag') -OutputType PSObject
    if (!$meta.file -or !$meta.eTag -or $meta.size -lt 1 -or $meta.size -gt 2000000 -or
        [IO.Path]::GetExtension($meta.name) -ne $ext) {throw 'Unsupported item'}
    $response=Invoke-MgGraphRequest -Method GET -Uri "$uri/content" -OutputType HttpResponseMessage
    try {
      $response.EnsureSuccessStatusCode() | Out-Null
      $bytes=$response.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
      if ($bytes.Length -ne $meta.size) {throw 'Unexpected file size'}
      $again=Invoke-MgGraphRequest -Method GET -Uri ($uri+'?$select=eTag') -OutputType PSObject
      if ($again.eTag -cne $meta.eTag) {throw 'File changed during import'}
    } finally { $response.Dispose() }
  } else {
    $headers=@{}
    if ($Source -eq 'Outlook') {$headers.Prefer='outlook.body-content-type="text"'}
    $msg=Invoke-MgGraphRequest -Method GET -Uri $uri -Headers $headers -OutputType PSObject
    if ($msg.body.contentType -ne 'text' -or [string]::IsNullOrWhiteSpace($msg.body.content) -or
        $msg.body.content.Length -gt 40000) {throw 'Only plain text messages up to 40000 characters are supported'}
    $bytes=[Text.Encoding]::UTF8.GetBytes($msg.body.content)
  }
  $out=[IO.File]::Open($OutputFile,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
  try {$out.Write($bytes,0,$bytes.Length)} finally {$out.Dispose()}
} finally {Disconnect-MgGraph -ErrorAction SilentlyContinue | Out-Null}
