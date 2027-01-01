# Installs the app, gives it two made-up logs and waits for their matches. The
# one in the newest log could still be going on.
# Saves a screenshot to smoke.png.
$ErrorActionPreference = 'Stop'

$lines = @()
function Stamp($s) { ([datetime]'2026-12-12T06:00:00').AddSeconds($s).ToString('yyyy-MM-ddTHH:mm:ss.fff') + '0000+00:00' }
$lines += "01|$(Stamp 0)|45C|the Clockwork Castletown|hash"
$lines += "02|$(Stamp 0)|10000001|Player A|hash"
$jobs = '13', '18', '29', '2A', '1E', '15', '1C', '19', '17', '26'
foreach ($i in 0..9) {
  $x = if ($i -lt 5) { -88 + $i } else { 83 + $i }
  $name = 'Player ' + [char](65 + $i)
  $lines += "03|$(Stamp 1)|1000000$($i.ToString('X'))|$name|$($jobs[$i])|64|0000|28|Gilgamesh|0|0|60000|60000|10000|10000|||$x|0|0|0|hash"
}
$lines += "33|$(Stamp 30)|80039C65|40000001|12C|00|00|00|hash"
$lines += "33|$(Stamp 330)|80039C65|40000002|12C|00|00|00|hash"
$logs = "$env:APPDATA\Advanced Combat Tracker\FFXIVLogs"
New-Item -ItemType Directory -Force $logs | Out-Null
[IO.File]::WriteAllLines("$logs\Network_30000_20261212.log", $lines)
$before = $lines.Replace('2026-12-12T', '2026-12-11T') + "01|2026-12-11T06:10:00.0000000+00:00|81|Limsa Lominsa|hash"
[IO.File]::WriteAllLines("$logs\Network_30000_20261211.log", $before)

$setup = Get-ChildItem target\release\bundle\nsis\*-setup.exe | Select-Object -First 1
Start-Process $setup.FullName '/S' -Wait
$app = Start-Process "$env:LOCALAPPDATA\ccstats\ccstats.exe" -PassThru

$saved = "$env:APPDATA\app.ccstats\matches.json"
foreach ($i in 1..60) {
  if ((Test-Path $saved) -and @(Get-Content $saved | ConvertFrom-Json).Count -eq 2) { break }
  Start-Sleep 1
}
Start-Sleep 3

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$screen = [Windows.Forms.Screen]::PrimaryScreen.Bounds
$picture = New-Object Drawing.Bitmap $screen.Width, $screen.Height
[Drawing.Graphics]::FromImage($picture).CopyFromScreen(0, 0, 0, 0, $picture.Size)
$picture.Save("$PWD\smoke.png")

if ($app.HasExited) { throw "The app closed with code $($app.ExitCode)" }
"$([math]::Round((Get-Process -Id $app.Id).WorkingSet64 / 1MB)) MB without the web view"
Stop-Process -Id $app.Id
if (@(Get-Content $saved | ConvertFrom-Json).Count -ne 2) { throw 'Not every match was saved' }
Get-Content $saved
