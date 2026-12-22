# Простий локальний сервер для перегляду сайту: http://localhost:5577
param([int]$Port = 5577)
$root = Split-Path -Parent $PSScriptRoot
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.ico'='image/x-icon'; '.mp3'='audio/mpeg'; '.json'='application/json' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Serving $root at http://localhost:$Port/"
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
  if ($rel -eq '') { $rel = 'index.html' }
  $path = Join-Path $root $rel
  if ((Test-Path $path -PathType Container)) { $path = Join-Path $path 'index.html' }
  if (Test-Path $path -PathType Leaf) {
    $bytes = [IO.File]::ReadAllBytes($path)
    $ext = [IO.Path]::GetExtension($path).ToLower()
    if ($types.ContainsKey($ext)) { $ctx.Response.ContentType = $types[$ext] }
    $ctx.Response.Headers.Add('Cache-Control', 'no-store')
    $ctx.Response.Headers.Add('Accept-Ranges', 'bytes')
    $from = 0; $to = $bytes.Length - 1
    if ($ctx.Request.Headers['Range'] -match '^bytes=(\d+)-(\d*)$' -and [int]$Matches[1] -lt $bytes.Length) {
      $from = [int]$Matches[1]
      if ($Matches[2]) { $to = [Math]::Min($to, [int]$Matches[2]) }
      $ctx.Response.StatusCode = 206
      $ctx.Response.Headers.Add('Content-Range', "bytes $from-$to/$($bytes.Length)")
    }
    try {
      $ctx.Response.ContentLength64 = $to - $from + 1
      $ctx.Response.OutputStream.Write($bytes, $from, $to - $from + 1)
    } catch {} # браузер сам обірвав завантаження

  } else {
    $ctx.Response.StatusCode = 404
    $lost = Join-Path $root "404.html"
    if (Test-Path $lost) { $b = [IO.File]::ReadAllBytes($lost); $ctx.Response.ContentType = $types[".html"]; try { $ctx.Response.OutputStream.Write($b, 0, $b.Length) } catch {} }
  }
  try { $ctx.Response.Close() } catch {}
}
