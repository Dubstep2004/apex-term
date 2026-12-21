# Собирает установщики APEX Term из dist/win-unpacked:
#   dist/apex-term-<v>-x64.zip           — пакет программы (для веб-установщика)
#   dist/APEX-Term-Web-Setup-<v>.exe     — веб-установщик (качает пакет с GitHub)
#   dist/APEX-Term-Setup-<v>.exe         — полный установщик (пакет внутри)
param([Parameter(Mandatory = $true)][string]$Version)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$unp = Resolve-Path 'dist/win-unpacked'
$zip = Join-Path (Resolve-Path 'dist') "apex-term-$Version-x64.zip"
if (Test-Path $zip) { Remove-Item $zip }
[System.IO.Compression.ZipFile]::CreateFromDirectory($unp, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)
$sha = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
$size = (Get-Item $zip).Length
$unpSize = (Get-ChildItem $unp -Recurse -File | Measure-Object Length -Sum).Sum
"Пакет: $zip  $([math]::Round($size/1MB,1)) МБ  sha256=$sha"
dotnet build installer/ApexSetup.csproj -c Release -o dist/installer -p:AppVersion=$Version -p:PackageSha256=$sha -p:PackageSize=$size -p:UnpackedSize=$unpSize
if ($LASTEXITCODE -ne 0) { throw "Сборка установщика не удалась" }
$stub = 'dist/installer/ApexSetup.exe'
Copy-Item $stub "dist/APEX-Term-Web-Setup-$Version.exe" -Force
$out = "dist/APEX-Term-Setup-$Version.exe"
$fs = [System.IO.File]::Create((Join-Path (Get-Location) $out))
try {
  foreach ($f in @($stub, $zip)) { $in = [System.IO.File]::OpenRead((Resolve-Path $f)); $in.CopyTo($fs); $in.Dispose() }
  $len = [BitConverter]::GetBytes([int64]$size); $fs.Write($len, 0, 8)
  $mg = [Text.Encoding]::ASCII.GetBytes('APEXPKG1'); $fs.Write($mg, 0, 8)
} finally { $fs.Dispose() }
Get-ChildItem dist/*.exe, dist/*.zip | ForEach-Object { "{0}  {1:N1} МБ" -f $_.Name, ($_.Length / 1MB) }
