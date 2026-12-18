# Run from a separate operator workstation. Never install this script in the web root.
[CmdletBinding(SupportsShouldProcess,ConfirmImpact='High')]
param([Parameter(Mandatory)][string]$Plan,[Parameter(Mandatory)][string]$Inventory)
$ErrorActionPreference='Stop'
$change = Get-Content -LiteralPath $Plan -Raw | ConvertFrom-Json
$trusted = Get-Content -LiteralPath $Inventory -Raw | ConvertFrom-Json
if (($change.psobject.Properties.Name | Sort-Object) -join ',' -cne 'guard,model,release' -or
    $change.release -isnot [string] -or $change.release -cnotmatch '\A[0-9a-f]{7,40}\z' -or
    $change.model -isnot [string] -or $change.guard -isnot [string] -or
    [bool]$change.model -ne [bool]$change.guard) {throw 'Invalid plan'}
foreach ($tag in @($change.model,$change.guard)) {
  if ($tag -and ($tag -notmatch '\A[a-z0-9][a-z0-9._-]{0,62}(:[a-z0-9._-]+)?\z' -or $tag -match 'cloud')) { throw 'Invalid model' }
}
if ($trusted.servers -isnot [array] -or !$trusted.servers.Count -or
    @($trusted.allowed | Where-Object { $_.release -ceq $change.release -and $_.model -ceq $change.model -and $_.guard -ceq $change.guard }).Count -ne 1) {throw 'Release and model combination not approved'}
foreach ($server in $trusted.servers) {
  if ($server -isnot [string] -or $server -notmatch '\A[a-z0-9-]+(\.[a-z0-9-]+)+\z') {throw 'Invalid host'}
}
foreach ($server in $trusted.servers) {
  if (!$PSCmdlet.ShouldProcess($server,"Activate $($change.release) model [$($change.model)] guard [$($change.guard)]")) {continue}
  Invoke-Command -ComputerName $server -UseSSL -Authentication Kerberos -ArgumentList $change.release,$change.model,$change.guard -ScriptBlock {
    param($version,$model,$guard)
    $ErrorActionPreference='Stop'
    $folder="C:\MI\releases\$version"
    foreach ($file in @('site\web.config','site\Gateway.dll','worker\worker.mjs','site\wwwroot\zip.js')) {
      if (!(Test-Path -LiteralPath "$folder\$file" -PathType Leaf)) {throw 'Incomplete staged release'}
    }
    Add-Type -Path "$env:windir\System32\inetsrv\Microsoft.Web.Administration.dll"
    $iis = New-Object Microsoft.Web.Administration.ServerManager
    try {
      $app=$iis.Sites['MI-Local'].Applications['/']
      if (!$app -or $app.ApplicationPoolName -ne 'MI-Local') {throw 'Expected dedicated MI-Local site and pool'}
      $apps=@($iis.Sites | ForEach-Object {$_.Applications} | Where-Object ApplicationPoolName -eq 'MI-Local')
      if ($apps.Count -ne 1) {throw 'Shared app pool'}
      $pool=$iis.ApplicationPools['MI-Local']
      $vars=$pool.GetCollection('environmentVariables')
      $settings=@{MI_ROOT="$folder\worker"; MI_RELEASE=$version; MI_AI_ENABLED=([bool]$model).ToString().ToLowerInvariant(); MI_MODEL=$model; MI_GUARD=$guard}
      foreach ($key in $settings.Keys) {
        $entry=@($vars | Where-Object {$_['name'] -eq $key})
        if ($entry.Count -ne 1) {throw "Missing or duplicate operator setting $key"}
        $entry[0]['value']=$settings[$key]
      }
      $app.VirtualDirectories['/'].PhysicalPath="$folder\site"
      $iis.CommitChanges()
      $null=$pool.Recycle()
      Write-Output "Activated $version. Verify the release and access checks."
    } finally { $iis.Dispose() }
  }
}
