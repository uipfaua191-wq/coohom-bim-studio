param([int]$Port = 8765)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Coohom BIM Cloud Studio running at http://localhost:$Port/ (Ctrl+C to stop)"

try {
  [System.Net.ServicePointManager]::SecurityProtocol = 3072 -bor 12288
} catch {
  [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
}

$mime = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".webp" = "image/webp"
  ".svg"  = "image/svg+xml"
  ".glb"  = "model/gltf-binary"
  ".gltf" = "model/gltf+json"
  ".bin"  = "application/octet-stream"
}

$allowedHosts = @("api.polyhaven.com", "dl.polyhaven.org", "cdn.polyhaven.com", "cdn.jsdelivr.net", "raw.githubusercontent.com")

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $absPath = $ctx.Request.Url.AbsolutePath

    if ($absPath -eq "/proxy-check") {
      $msg = [System.Text.Encoding]::UTF8.GetBytes("OK")
      $ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*")
      $ctx.Response.ContentType = "text/plain"
      $ctx.Response.ContentLength64 = $msg.Length
      $ctx.Response.OutputStream.Write($msg, 0, $msg.Length)
      $ctx.Response.Close()
      continue
    }

    if ($absPath -eq "/proxy") {
      $rawQuery = $ctx.Request.Url.Query
      $targetUrl = ""
      if ($rawQuery -match "url=([^&]+)") {
        $targetUrl = [System.Uri]::UnescapeDataString($Matches[1])
      }
      try {
        $uri = [System.Uri]$targetUrl
        if ($allowedHosts -notcontains $uri.Host) {
          $ctx.Response.StatusCode = 403
          $ctx.Response.Close()
          continue
        }
        $req = [System.Net.HttpWebRequest]::Create($targetUrl)
        $req.Method = "GET"
        $req.UserAgent = "CoohomBIMStudio/1.0"
        $req.AutomaticDecompression = [System.Net.DecompressionMethods]::GZip -bor [System.Net.DecompressionMethods]::Deflate
        $req.Timeout = 12000
        $req.ReadWriteTimeout = 12000
        $resp = $req.GetResponse()
        $stream = $resp.GetResponseStream()
        $ms = New-Object System.IO.MemoryStream
        $stream.CopyTo($ms)
        $data = $ms.ToArray()
        $ct = $resp.ContentType
        $resp.Close()
        $ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*")
        $ctx.Response.ContentType = if ($ct) { $ct } else { "application/octet-stream" }
        $ctx.Response.ContentLength64 = $data.Length
        $ctx.Response.OutputStream.Write($data, 0, $data.Length)
        $ctx.Response.Close()
      } catch {
        $errBytes = [System.Text.Encoding]::UTF8.GetBytes($_.Exception.Message)
        $ctx.Response.StatusCode = 502
        $ctx.Response.ContentType = "text/plain; charset=utf-8"
        $ctx.Response.ContentLength64 = $errBytes.Length
        $ctx.Response.OutputStream.Write($errBytes, 0, $errBytes.Length)
        $ctx.Response.Close()
      }
      continue
    }

    $reqPath = $absPath.TrimStart('/')
    if ([string]::IsNullOrWhiteSpace($reqPath)) { $reqPath = "index.html" }
    $fullPath = [System.IO.Path]::GetFullPath((Join-Path $root $reqPath))

    if (-not $fullPath.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $fullPath -PathType Leaf)) {
      $ctx.Response.StatusCode = 404
      $ctx.Response.Close()
      continue
    }

    $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
    $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
    $bytes = [System.IO.File]::ReadAllBytes($fullPath)
    $ctx.Response.ContentLength64 = $bytes.Length
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
  }
} finally {
  $listener.Stop()
}
