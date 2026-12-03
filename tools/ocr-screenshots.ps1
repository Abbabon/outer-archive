# Reads Outer Wilds translator screenshots, OCRs the translator panel with the
# OCR engine built into Windows, and writes a small copy of each image for the site.
#
#   powershell -File tools\ocr-screenshots.ps1
#
# Output:
#   tools\.cache\ocr.json   raw OCR text per screenshot (local only, git-ignored)
#   img\shots\<name>.jpg    960px-wide copies used by the site
param(
  # Outer Wilds is Steam app 753640. Leave empty to find the folder under Steam's userdata.
  [string]$Src = '',
  [string]$Root = (Split-Path -Parent $PSScriptRoot),
  [int]$Limit = 0,
  [int]$ThumbWidth = 960
)
$ErrorActionPreference = 'Stop'
if (-not $Src) {
  $found = Get-ChildItem 'C:\Program Files (x86)\Steam\userdata\*\760\remote\753640\screenshots' -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $found) { throw 'Could not find the Outer Wilds screenshot folder. Pass it with -Src.' }
  $Src = $found.FullName
}
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]

$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
function Await($op, [Type]$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $task.Wait(-1) | Out-Null
  $task.Result
}

$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('en-US'))
if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
if (-not $engine) { throw 'No Windows OCR language is installed. Add English under Settings > Time & language > Language.' }

$cache = Join-Path $Root 'tools\.cache'
$thumbs = Join-Path $Root 'img\shots'
New-Item -ItemType Directory -Force $cache, $thumbs | Out-Null
$tmp = Join-Path $cache 'crop.png'

$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$quality = New-Object System.Drawing.Imaging.EncoderParameters 1
$quality.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]72)

function Save-Scaled($img, [System.Drawing.Rectangle]$from, [int]$w, [string]$path, [bool]$asPng) {
  $h = [int]($from.Height * $w / $from.Width)
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.DrawImage($img, (New-Object System.Drawing.Rectangle 0, 0, $w, $h), $from, [System.Drawing.GraphicsUnit]::Pixel)
  if ($asPng) { $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png) } else { $bmp.Save($path, $jpeg, $quality) }
  $g.Dispose(); $bmp.Dispose()
}

$files = Get-ChildItem $Src -File -Filter *.jpg | Sort-Object Name
if ($Limit -gt 0) { $files = $files | Select-Object -First $Limit }
$out = New-Object System.Collections.Generic.List[object]
$i = 0
foreach ($f in $files) {
  $i++
  $img = [System.Drawing.Image]::FromFile($f.FullName)
  try {
    # The translator screen sits in the lower middle of the frame.
    $crop = New-Object System.Drawing.Rectangle ([int]($img.Width * .15)), ([int]($img.Height * .66)), ([int]($img.Width * .63)), ([int]($img.Height * .26))
    Save-Scaled $img $crop ([Math]::Min($crop.Width, 2200)) $tmp $true
    $thumb = Join-Path $thumbs ($f.BaseName + '.jpg')
    # build_data.py moves screenshots the site doesn't show into img\unused
    $parked = Join-Path $Root ('img\unused\' + $f.BaseName + '.jpg')
    if (-not (Test-Path $thumb) -and -not (Test-Path $parked)) {
      Save-Scaled $img (New-Object System.Drawing.Rectangle 0, 0, $img.Width, $img.Height) $ThumbWidth $thumb $false
    }
    $w = $img.Width; $h = $img.Height
  } finally { $img.Dispose() }

  $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($tmp)) ([Windows.Storage.StorageFile])
  $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
  $stream.Dispose(); $bitmap.Dispose()

  $lines = @($result.Lines | ForEach-Object { $_.Text })
  $out.Add([pscustomobject]@{ file = $f.BaseName; w = $w; h = $h; text = ($lines -join ' ') })
  if ($i % 25 -eq 0) { Write-Host "$i / $($files.Count)" }
}
Remove-Item $tmp -ErrorAction SilentlyContinue
$json = $out | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText((Join-Path $cache 'ocr.json'), $json, (New-Object System.Text.UTF8Encoding $false))
Write-Host "Done: $($out.Count) screenshots -> $cache\ocr.json"
