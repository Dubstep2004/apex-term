# Проверка установщиков на настоящем Windows: снимки страниц, обновление поверх NSIS-версии,
# полная и веб-установка в тихом режиме, запуск программы, удаление.
param([Parameter(Mandatory = $true)][string]$Version, [string]$ShotsDir = 'docs/installer')
$ErrorActionPreference = 'Stop'
$log = Join-Path $env:TEMP 'APEX-Term-Setup.log'
$fails = @()
function Check($ok, $msg) { if ($ok) { "  ✅ $msg" } else { "  ❌ $msg"; $script:fails += $msg } }
function Run($exe, $argList, $sec = 300) { $p = Start-Process -FilePath $exe -ArgumentList $argList -PassThru; if (-not $p.WaitForExit($sec * 1000)) { $p.Kill(); return -999 }; return $p.ExitCode }
function Entries { Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall' | ForEach-Object { Get-ItemProperty $_.PSPath } | Where-Object { $_.DisplayName -like 'APEX Term*' } }
$full = Resolve-Path "dist/APEX-Term-Setup-$Version.exe"; $web = Resolve-Path "dist/APEX-Term-Web-Setup-$Version.exe"

"== Снимки страниц мастера"
$code = Run $web "--shots=$((Resolve-Path .).Path)\$ShotsDir" 120
Check ($code -eq 0 -and (Test-Path "$ShotsDir/4-skachivanie.png")) "снимки страниц ($code)"

"== Обновление поверх старой версии (NSIS 1.4.2)"
$old = Join-Path $env:RUNNER_TEMP 'old-setup.exe'
try { gh release download v1.4.2 -p 'APEX-Term-Setup-1.4.2.exe' -O $old --clobber 2>$null } catch { }
if (Test-Path $old) {
  $c = Run $old '/S' 300; Check ($c -eq 0) "старая версия 1.4.2 установилась ($c)"
  $oldDir = Join-Path $env:LOCALAPPDATA 'Programs\APEX Term'
  $c = Run $full '/S' 300; Check ($c -eq 0) "новый установщик обновил поверх ($c)"
  $e = @(Entries); Check ($e.Count -eq 1) "в «Приложениях» одна запись APEX Term (а не две): $($e.Count)"
  Check ($e[0].DisplayVersion -eq $Version) "версия в «Приложениях» = $($e[0].DisplayVersion)"
  Check (Test-Path "$oldDir\APEX Term.exe") "программа на месте: $oldDir"
  $c = Run "$oldDir\Uninstall APEX Term.exe" '--uninstall /S' 120; Start-Sleep 5
  Check (-not (Test-Path "$oldDir\APEX Term.exe")) "удаление после обновления"
  Check (@(Entries).Count -eq 0) "запись из «Приложений» удалена"
} else { "  ⚠ старая версия не скачалась — пропуск" }

"== Полная установка в свою папку"
$d1 = Join-Path $env:RUNNER_TEMP 'apex-full'
$c = Run $full "/S --dir=$d1" 300; Check ($c -eq 0) "код выхода $c"
Check (Test-Path "$d1\APEX Term.exe") "APEX Term.exe установлен"
Check (Test-Path "$d1\resources\app.asar") "resources\app.asar на месте"
$un = Get-Item "$d1\Uninstall APEX Term.exe" -ErrorAction SilentlyContinue
Check ($un -and $un.Length -lt 2MB) "программа удаления маленькая: $([math]::Round($un.Length/1KB)) КБ"
Check (Test-Path (Join-Path ([Environment]::GetFolderPath('Programs')) 'APEX Term.lnk')) "ярлык в меню «Пуск»"
Check (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'APEX Term.lnk')) "ярлык на рабочем столе"
$e = @(Entries); Check ($e.Count -eq 1 -and $e[0].InstallLocation -eq $d1) "запись в «Приложениях»: $($e.InstallLocation)"
$st = Join-Path $env:RUNNER_TEMP 'st.json'
$p = Start-Process "$d1\APEX Term.exe" -ArgumentList "--self-test=$st", "--user-data-dir=$env:RUNNER_TEMP\ud-inst" -PassThru; [void]$p.WaitForExit(90000)
Check ((Test-Path $st) -and ((Get-Content $st -Raw | ConvertFrom-Json | Where-Object { $_.name -like 'Локальный терминал*' }).ok -eq 'ok')) "установленная программа запускается, локальный терминал работает"
$c = Run "$d1\Uninstall APEX Term.exe" '--uninstall /S' 120; Start-Sleep 5
Check (-not (Test-Path "$d1\APEX Term.exe")) "удаление: файлы удалены"
Check (-not (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'APEX Term.lnk'))) "удаление: ярлык удалён"
Check (@(Entries).Count -eq 0) "удаление: запись из «Приложений» удалена"

"== Веб-установка (пакет с локального сервера, как с GitHub)"
$srv = Start-Process python -ArgumentList '-m', 'http.server', '8765', '--bind', '127.0.0.1', '--directory', (Resolve-Path dist).Path -PassThru -WindowStyle Hidden
Start-Sleep 3
$d2 = Join-Path $env:RUNNER_TEMP 'apex-web'
$c = Run $web "/S --dir=$d2 --package-url=http://127.0.0.1:8765/apex-term-$Version-x64.zip" 300; Check ($c -eq 0) "код выхода $c"
Check (Test-Path "$d2\APEX Term.exe") "веб-установка: программа скачана, проверена и установлена"
$c = Run "$d2\Uninstall APEX Term.exe" '--uninstall /S' 120
Stop-Process $srv -ErrorAction SilentlyContinue

"== Журнал установщика"; if (Test-Path $log) { Get-Content $log -Tail 40 }
if ($fails.Count) { "НЕ ПРОШЛО: $($fails.Count)"; $fails; exit 1 } else { "Все проверки пройдены" }
