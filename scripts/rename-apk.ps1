param(
  [Parameter(Mandatory = $true)]
  [string]$Path
)

$source = Resolve-Path -LiteralPath $Path -ErrorAction Stop
if ([System.IO.Path]::GetExtension($source.Path) -ne '.apk') {
  throw 'Provide the path to an .apk file.'
}

$projectRoot = Split-Path -Parent $PSScriptRoot
$outputDirectory = Join-Path $projectRoot 'dist'
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
$outputPath = Join-Path $outputDirectory 'NumCrunch.apk'
Copy-Item -LiteralPath $source.Path -Destination $outputPath -Force
Write-Output "APK copied to $outputPath"
