# Echoes of the Eye has no text to match, so its screenshots are sorted by hand.
#
#   powershell -ExecutionPolicy Bypass -File tools\add-captures.ps1
#
# The first run makes one empty folder per item under captures\eote\ (the names
# match the "Folder" column on the logbook page). Drop screenshots into the right
# folder, run this again, then run:  python tools\build_data.py
#
# It writes 1280px-wide copies to img\eote\<folder>\, in file-name order.
# captures\ is git-ignored, so the originals stay on your machine.
param([string]$Root = (Split-Path -Parent $PSScriptRoot), [int]$Width = 1280)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$data = Get-Content (Join-Path $Root 'data\eote.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$ids = @($data.reels | ForEach-Object { $_.id }) + @($data.places | ForEach-Object { $_.id })
$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$q = New-Object System.Drawing.Imaging.EncoderParameters 1
$q.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]78)

$made = 0
foreach ($id in $ids) {
  $src = Join-Path $Root "captures\eote\$id"
  New-Item -ItemType Directory -Force $src | Out-Null
  $files = @(Get-ChildItem $src -File | Where-Object { $_.Extension -match '^\.(jpe?g|png)$' } | Sort-Object Name)
  if (-not $files.Count) { continue }
  $dst = Join-Path $Root "img\eote\$id"
  New-Item -ItemType Directory -Force $dst | Out-Null
  $n = 0
  foreach ($f in $files) {
    $n++
    $out = Join-Path $dst ('{0:D2}.jpg' -f $n)
    $img = [System.Drawing.Image]::FromFile($f.FullName)
    $w = [Math]::Min($Width, $img.Width); $h = [int]($img.Height * $w / $img.Width)
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.DrawImage($img, 0, 0, $w, $h)
    $bmp.Save($out, $jpeg, $q)
    $g.Dispose(); $bmp.Dispose(); $img.Dispose()
    $made++
  }
}
Write-Host "$($ids.Count) folders ready under captures\eote. Wrote $made images to img\eote."
