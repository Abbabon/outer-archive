# Turns the big PNGs from the image generator into the small JPEGs the site loads.
#   powershell -ExecutionPolicy Bypass -File tools\shrink-art.ps1
param([string]$Dir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'img\art'), [int]$Size = 640)
Add-Type -AssemblyName System.Drawing
$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$q = New-Object System.Drawing.Imaging.EncoderParameters 1
$q.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]82)
foreach ($f in Get-ChildItem $Dir -Filter *.png) {
  $img = [System.Drawing.Image]::FromFile($f.FullName)
  $bmp = New-Object System.Drawing.Bitmap $Size, $Size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.DrawImage($img, 0, 0, $Size, $Size)
  $bmp.Save((Join-Path $Dir ($f.BaseName + '.jpg')), $jpeg, $q)
  $g.Dispose(); $bmp.Dispose(); $img.Dispose()
}
Get-ChildItem $Dir -Filter *.jpg | Measure-Object Length -Sum | ForEach-Object { "{0} images, {1:N1} MB" -f $_.Count, ($_.Sum / 1MB) }
