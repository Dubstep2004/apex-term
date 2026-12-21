# Проходит мастер установки APEX Term и фотографирует каждое окно (для README)
$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class W {
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public struct RECT { public int L, T, R, B; }
}
"@
[W]::SetProcessDPIAware() | Out-Null
New-Item -ItemType Directory -Force shots | Out-Null
$script:n = 0
$script:last = ''
function Shot([IntPtr]$h, [string]$name) {
  $r = New-Object W+RECT
  [W]::GetWindowRect($h, [ref]$r) | Out-Null
  $w = $r.R - $r.L; $ht = $r.B - $r.T
  if ($w -lt 50 -or $ht -lt 50) { return }
  $bmp = New-Object Drawing.Bitmap $w, $ht
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($r.L, $r.T, 0, 0, $bmp.Size)
  $ms = New-Object IO.MemoryStream; $bmp.Save($ms, [Drawing.Imaging.ImageFormat]::Png)
  $hash = [BitConverter]::ToString([Security.Cryptography.SHA1]::Create().ComputeHash($ms.ToArray()))
  if ($hash -ne $script:last) {
    $script:n++; $script:last = $hash
    $file = "shots/{0:D2}-{1}.png" -f $script:n, $name
    $bmp.Save($file); Write-Host "снимок $file ($w x $ht)"
  }
  $g.Dispose(); $bmp.Dispose()
}
$setup = Get-ChildItem dist -Filter 'APEX-Term-Setup-*.exe' | Select-Object -First 1
Write-Host "Запуск $($setup.FullName)"
$p = Start-Process $setup.FullName -PassThru
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 2500
  $p.Refresh()
  if ($p.HasExited) { break }
  $h = $p.MainWindowHandle
  if ($h -eq [IntPtr]::Zero) { continue }
  [W]::ShowWindow($h, 9) | Out-Null
  [W]::SetForegroundWindow($h) | Out-Null
  Start-Sleep -Milliseconds 700
  Shot $h 'ustanovshchik'
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
}
Write-Host "Мастер завершён, жду запуска программы"
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 2
  $app = Get-Process -Name 'APEX Term' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
  if ($app) { Start-Sleep -Seconds 6; $app.Refresh(); [W]::SetForegroundWindow($app.MainWindowHandle) | Out-Null; Start-Sleep 1; Shot $app.MainWindowHandle 'programma-v-windows'; break }
}
# ярлыки
$desk = [Environment]::GetFolderPath('Desktop'); $start = [Environment]::GetFolderPath('Programs')
Write-Host "Ярлык на рабочем столе: $(Test-Path "$desk\APEX Term.lnk")"
Write-Host "Ярлык в Пуске: $(Test-Path "$start\APEX Term.lnk")"
Get-Process -Name 'APEX Term' -ErrorAction SilentlyContinue | Stop-Process -Force
Get-ChildItem shots
