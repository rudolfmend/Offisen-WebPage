# Writes search-index.json from the guide, support and privacy pages. Run it after every change of their text.
# Usage: pwsh -File tools/build-search-index.ps1 [-Check]. With -Check nothing is written; exit code 1 means the file is out of date.
param([switch]$Check)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
function Get-PlainText([string]$html) {
    $text = [regex]::Replace($html, '<[^>]+>', ' ')
    [regex]::Replace([Net.WebUtility]::HtmlDecode($text), '\s+', ' ').Trim()
}

$entries = foreach ($area in 'guide', 'support', 'privacy-policy') {
    $files = Get-ChildItem (Join-Path $root $area) -Recurse -Filter index.html
    $paths = [string[]]@($files | ForEach-Object { $_.DirectoryName.Substring($root.Length).Replace('\', '/') + '/' })
    [Array]::Sort($paths, [StringComparer]::Ordinal)
    foreach ($url in $paths) {
        $page = [IO.File]::ReadAllText((Join-Path $root ($url.TrimStart('/') + 'index.html')))
        $title = Get-PlainText ([regex]::Match($page, '(?s)<h1.*?</h1>').Value)
        $code = [regex]::Match($page, 'class="error-code">([^<]+)<').Groups[1].Value
        if ($code) { $title = "$code – $title" }
        $intro = Get-PlainText ([regex]::Match($page, '(?s)<p class="subtitle">.*?</p>').Value)
        [ordered]@{ u = $url; t = $title; h = ''; x = $intro }
        foreach ($section in [regex]::Matches($page, '(?s)<section[^>]*>.*?</section>')) {
            $heading = [regex]::Match($section.Value, '(?s)<h2 id="([^"]+)"[^>]*>.*?</h2>')
            if (-not $heading.Success) { continue }
            $body = Get-PlainText ($section.Value.Replace($heading.Value, ''))
            if ($body.Length -gt 1500) { $body = $body.Substring(0, 1500) }
            [ordered]@{ u = "$url#$($heading.Groups[1].Value)"; t = $title; h = Get-PlainText $heading.Value; x = $body }
        }
    }
}

$json = "[`n" + (($entries | ForEach-Object { ConvertTo-Json $_ -Compress }) -join ",`n") + "`n]`n"
$file = Join-Path $root 'search-index.json'
if ($Check) {
    $current = if (Test-Path $file) { [IO.File]::ReadAllText($file).Replace("`r`n", "`n") } else { '' }
    if ($current -cne $json) { 'The search index is out of date. Run tools/build-search-index.ps1.'; exit 1 }
    'The search index is current.'
    exit 0
}
[IO.File]::WriteAllText($file, $json)
"Entries: $(@($entries).Count), bytes: $((Get-Item $file).Length)"
