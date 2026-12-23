# 호갱약방 참셈 — 이 컴퓨터 안에서만 여는 작은 서버 (2026-12-23)
# 왜: 참셈을 파일(file://)로 열면 크롬이 마이크 허용을 기억하지 못해 「말로 하기」를 누를 때마다 다시 묻습니다.
#     주소(http://localhost)로 열면 한 번 허용한 것을 기억합니다. 그래서 chamsem 폴더를 이 컴퓨터 안에서만 주소로 내줍니다.
# 지키는 것: 이 컴퓨터(127.0.0.1)에서만 받습니다 · chamsem 폴더 밖은 내주지 않습니다 · 읽기만 합니다(파일을 고치지 않음).
# 「참셈 열기」(tools\update.ps1 -Open)가 숨은 창으로 띄웁니다. 손으로 켤 일은 없습니다.
param([string]$Folder, [int]$Port = 8787, [string]$Key = '', [string]$StateDir = '')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $Folder 'chamsem')).Path.TrimEnd('\', '/')
$sep = [IO.Path]::DirectorySeparatorChar
$latin = [Text.Encoding]::GetEncoding(28591)
$utf8 = New-Object Text.UTF8Encoding($false)
$mime = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8';
  '.txt' = 'text/plain; charset=utf-8'; '.tsv' = 'text/plain; charset=utf-8'; '.csv' = 'text/plain; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg';
  '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'; '.gif' = 'image/gif'; '.ico' = 'image/x-icon'; '.mp4' = 'video/mp4'; '.mp3' = 'audio/mpeg'; '.woff2' = 'font/woff2' }
$moved = $null
$movedFile = ''
if ($StateDir) { $movedFile = Join-Path $StateDir 'moved.txt' }

try { $listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $Port); $listener.Start() } catch { exit 2 }

function Send-Reply($client, [int]$code, [string]$type, [byte[]]$body, [string]$extra, [bool]$headOnly) {
  $text = @{ 200 = 'OK'; 204 = 'No Content'; 400 = 'Bad Request'; 403 = 'Forbidden'; 404 = 'Not Found'; 405 = 'Method Not Allowed'; 413 = 'Too Large' }[$code]
  if ($null -eq $body) { $body = New-Object byte[] 0 }
  $h = "HTTP/1.1 $code $text`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`nConnection: close`r`n$extra`r`n"
  $hb = $latin.GetBytes($h)
  $s = $client.GetStream()
  $s.Write($hb, 0, $hb.Length)
  if (-not $headOnly -and $body.Length -gt 0) { $s.Write($body, 0, $body.Length) }
  $s.Flush()
}
function Send-Text($client, [int]$code, [string]$msg, [string]$extra) { Send-Reply $client $code 'text/plain; charset=utf-8' ($utf8.GetBytes($msg)) $extra $false }

function Handle($client, [string]$head, [byte[]]$body) {
  $lines = $head -split "`r`n"
  $first = $lines[0] -split ' '
  if ($first.Count -lt 2) { Send-Text $client 400 'bad request' ''; return }
  $method = $first[0]; $target = $first[1]
  $hdr = @{}
  foreach ($l in $lines[1..($lines.Count - 1)]) { $i = $l.IndexOf(':'); if ($i -gt 0) { $hdr[$l.Substring(0, $i).Trim().ToLower()] = $l.Substring($i + 1).Trim() } }
  # 이 컴퓨터 주소로 온 요청만 받음 (다른 이름으로 들어오는 요청 막기)
  $hostName = [string]$hdr['host']
  if ($hostName -ne "localhost:$Port" -and $hostName -ne "127.0.0.1:$Port") { Send-Text $client 403 'forbidden' ''; return }
  $path = $target; $query = ''
  $q = $target.IndexOf('?'); if ($q -ge 0) { $path = $target.Substring(0, $q); $query = $target.Substring($q + 1) }
  $cors = "Access-Control-Allow-Origin: *`r`nAccess-Control-Allow-Methods: POST, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type`r`nAccess-Control-Allow-Private-Network: true`r`n"

  if ($path -eq '/_alive') { Send-Text $client 200 ("hogaeng-chamsem`n" + $Folder) ''; return }
  if ($path -eq '/_stop') {
    if ($method -eq 'POST' -and $Key -and $query -eq "key=$Key") { Send-Text $client 200 'bye' ''; $client.Close(); $listener.Stop(); exit 0 }
    Send-Text $client 403 'forbidden' ''; return
  }
  if ($path -eq '/_move') {
    # 파일로 열던 때 이 컴퓨터 크롬에 저장해 둔 설정(고객대장 연결 등)을 한 번만 새 주소로 넘겨줌. 열쇠는 「참셈 열기」가 만든 것.
    if ($method -eq 'OPTIONS') { Send-Reply $client 204 'text/plain' $null $cors $false; return }
    if ($method -eq 'POST') {
      $done = ($movedFile -and (Test-Path -LiteralPath $movedFile))
      if (-not $Key -or $query -ne "key=$Key" -or $done) { Send-Text $client 403 'forbidden' $cors; return }
      $script:moved = $body
      Send-Reply $client 204 'text/plain' $null $cors $false; return
    }
    if ($method -eq 'GET') {
      $origin = [string]$hdr['origin']; $site = [string]$hdr['sec-fetch-site']
      if (($origin -and $origin -ne "http://localhost:$Port") -or ($site -and $site -ne 'same-origin')) { Send-Text $client 403 'forbidden' ''; return }
      $out = $script:moved
      if ($null -eq $out) { $out = $utf8.GetBytes('{}') }
      else {
        $script:moved = $null
        if ($movedFile) { try { [IO.File]::WriteAllText($movedFile, (Get-Date).ToString('yyyy-MM-dd HH:mm'), $utf8) } catch {} }
      }
      Send-Reply $client 200 'application/json; charset=utf-8' $out '' $false; return
    }
    Send-Text $client 405 'method' ''; return
  }

  if ($method -ne 'GET' -and $method -ne 'HEAD') { Send-Text $client 405 'method' ''; return }
  try { $rel = [Uri]::UnescapeDataString($path) } catch { Send-Text $client 400 'bad path' ''; return }
  if ($rel -eq '/') { $rel = '/상담.html' }
  if ($rel.Contains('..') -or $rel.Contains(':') -or $rel.Contains('\') -or $rel.Contains([char]0)) { Send-Text $client 403 'forbidden' ''; return }
  $full = [IO.Path]::GetFullPath((Join-Path $root ($rel.TrimStart('/').Replace('/', $sep))))
  if (-not $full.StartsWith($root + $sep)) { Send-Text $client 403 'forbidden' ''; return }
  if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { Send-Text $client 404 'not found' ''; return }
  $type = $mime[[IO.Path]::GetExtension($full).ToLower()]
  if (-not $type) { $type = 'application/octet-stream' }
  Send-Reply $client 200 $type ([IO.File]::ReadAllBytes($full)) '' ($method -eq 'HEAD')
}

$clients = New-Object System.Collections.ArrayList
$chunk = New-Object byte[] 65536
while ($true) {
  $did = $false
  while ($listener.Pending()) {
    $c = $listener.AcceptTcpClient(); $c.NoDelay = $true; $c.SendTimeout = 15000
    [void]$clients.Add(@{ c = $c; t = [DateTime]::UtcNow; buf = (New-Object IO.MemoryStream); headEnd = -1; need = 0 })
    $did = $true
  }
  foreach ($k in @($clients)) {
    $c = $k.c; $close = $false
    try {
      if ($c.Available -gt 0) {
        $did = $true; $k.t = [DateTime]::UtcNow
        $s = $c.GetStream()
        while ($c.Available -gt 0) { $n = $s.Read($chunk, 0, $chunk.Length); if ($n -le 0) { break }; $k.buf.Write($chunk, 0, $n) }
        if ($k.buf.Length -gt 60MB) { Send-Text $c 413 'too large' ''; $close = $true }
        else {
          if ($k.headEnd -lt 0) {
            $look = [Math]::Min([int]$k.buf.Length, 65536)
            $i = $latin.GetString($k.buf.GetBuffer(), 0, $look).IndexOf("`r`n`r`n")
            if ($i -ge 0) {
              $k.headEnd = $i
              $m = [regex]::Match($latin.GetString($k.buf.GetBuffer(), 0, $i), '(?im)^content-length:\s*(\d+)')
              if ($m.Success) { $k.need = [int]$m.Groups[1].Value }
            } elseif ($k.buf.Length -ge 65536) { Send-Text $c 400 'bad request' ''; $close = $true }
          }
          if (-not $close -and $k.headEnd -ge 0 -and $k.buf.Length -ge ($k.headEnd + 4 + $k.need)) {
            $all = $k.buf.ToArray()
            $head = $utf8.GetString($all, 0, $k.headEnd)
            $body = New-Object byte[] $k.need
            if ($k.need -gt 0) { [Array]::Copy($all, $k.headEnd + 4, $body, 0, $k.need) }
            Handle $c $head $body
            $close = $true
          }
        }
      } elseif (([DateTime]::UtcNow - $k.t).TotalSeconds -gt 15) { $close = $true }
    } catch { $close = $true }
    if ($close) { try { $c.Close() } catch {}; $clients.Remove($k) }
  }
  if (-not $did) { Start-Sleep -Milliseconds 15 }
}
