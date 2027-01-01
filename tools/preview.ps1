# Opens the website from this folder in the browser. Only this computer can reach it. Stop with Ctrl+C.
# Usage: powershell -ExecutionPolicy Bypass -File tools\preview.ps1 [-Port 8780] [-NoBrowser]
param([int]$Port = 8780, [switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$types = @{
    '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'; '.xml' = 'application/xml; charset=utf-8'; '.svg' = 'image/svg+xml'
    '.webp' = 'image/webp'; '.png' = 'image/png'; '.ico' = 'image/x-icon'; '.woff2' = 'font/woff2'; '.txt' = 'text/plain; charset=utf-8'
}
$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
"Website: http://localhost:$Port/  (stop with Ctrl+C)"
if (-not $NoBrowser) { Start-Process "http://localhost:$Port/" }
try {
    while ($true) {
        # Waiting in short steps keeps Ctrl+C working.
        $pending = $listener.GetContextAsync()
        while (-not $pending.Wait(200)) { }
        $context = $pending.Result
        $response = $context.Response
        try {
            $path = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
            $file = [IO.Path]::GetFullPath((Join-Path $root $path))
            if (Test-Path -LiteralPath $file -PathType Container) { $file = Join-Path $file 'index.html' }
            $inside = $file.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)
            $type = $types[[IO.Path]::GetExtension($file).ToLowerInvariant()]
            if ($inside -and $type -and $path -notmatch '^(\.|api(/|$))' -and (Test-Path -LiteralPath $file -PathType Leaf)) {
                $bytes = [IO.File]::ReadAllBytes($file)
                $response.ContentType = $type
                $response.Headers.Add('Cache-Control', 'no-store')
                $response.ContentLength64 = $bytes.Length
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            }
            else { $response.StatusCode = 404 }
        }
        catch { Write-Warning $_.Exception.Message }
        finally { try { $response.Close() } catch { } }
    }
}
finally { $listener.Stop() }
