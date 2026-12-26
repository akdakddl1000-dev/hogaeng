# 호갱약방 참셈 — 최신판 받기
# 「최신판으로_바꾸기.bat」을 더블클릭하면 이 파일이 돕니다.
#  1) 저장소가 공개라 토큰 없이 받습니다 (2026-12-26). 저장소를 비공개로 바꾸면 그때만 읽기 토큰을 묻고, 이 컴퓨터(%APPDATA%\hogaeng)에만 저장합니다
#  2) GitHub에서 main 최신판 zip을 받아 이 폴더에 덮어씁니다
#  3) 매장 데이터(브라우저에 저장한 단가표, 「호갱약방 단가표」 폴더)는 건드리지 않습니다
param([string]$Folder, [string]$Zip, [switch]$Open, [switch]$NoAsk)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # 진행 막대를 그리면 윈도우 파워셸 5.1에서 받기가 몇 배 느려짐
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
$repo = 'akdakddl1000-dev/hogaeng'
$Folder = (Resolve-Path -LiteralPath $Folder).Path

function Done([string]$msg, [int]$rc) { Write-Host ''; Write-Host $msg; if ($script:OpenMode) { Open-Chamsem; exit 0 }; exit $rc }

if (-not (Test-Path -LiteralPath (Join-Path $Folder 'chamsem'))) {
  Done "✘ 이 파일이 참셈 폴더(chamsem 폴더가 있는 곳) 안에 있지 않습니다: $Folder" 1
}

# ── 한글 파일 이름이 깨지지 않게 UTF-8로 풀기 + 인터넷에서 받은 표시(차단) 풀기 (11-27 고침) ──
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Expand-Utf8([string]$zipPath, [string]$dest) {
  [IO.Compression.ZipFile]::ExtractToDirectory($zipPath, $dest, [Text.Encoding]::UTF8)
  Get-ChildItem -LiteralPath $dest -Recurse -File | Unblock-File -ErrorAction SilentlyContinue
}
function Copy-Into([string]$srcDir) {
  if (-not (Test-Path -LiteralPath (Join-Path $srcDir 'chamsem\참셈.html'))) { Done '✘ 받은 파일이 이상합니다 (참셈.html 없음) — 바꾸지 않았습니다.' 1 }
  # 덮어쓰기 — 지금 돌고 있는 .bat 파일만 빼고 (돌고 있는 동안 바뀌면 cmd가 꼬입니다)
  robocopy $srcDir $Folder /E /XF '최신판으로_바꾸기.bat' 'ZIP_update.bat' 'open_chamsem.bat' /R:2 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { Done "✘ 파일 복사 실패 (robocopy $LASTEXITCODE) — 참셈 창을 모두 닫고 다시 해 주십시오." 1 }
}


# ── 「참셈 열기」 (베타 11-27): 바탕화면 아이콘 하나로 → GitHub에서 최신판을 받고(12-26: 토큰·ZIP 없이) → 크롬으로 참셈을 엶. 못 받으면 내려받은 새 ZIP, 그것도 없으면 지금 판으로 ──
# 2026-12-23: 파일(file://)로 열면 크롬이 마이크 허용을 기억하지 못해 「말로 하기」가 매번 묻습니다.
#   그래서 이 컴퓨터 안에서만 여는 작은 서버(tools\serve.ps1)를 숨은 창으로 띄우고 http://localhost 주소로 엽니다.
#   서버가 안 뜨면 예전처럼 파일로 엽니다 (그때는 말로 하기만 매번 묻고 나머지는 그대로).
function Get-Text([string]$url, [string]$method) {
  $wc = New-Object Net.WebClient
  try { $wc.Proxy = $null; $wc.Encoding = [Text.Encoding]::UTF8; if ($method -eq 'POST') { return $wc.UploadString($url, '') } else { return $wc.DownloadString($url) } }
  catch { return $null } finally { $wc.Dispose() }
}
function Start-Server {
  try {
    $serve = Join-Path $Folder 'tools\serve.ps1'
    if (-not (Test-Path -LiteralPath $serve)) { return $null }
    $port = 8787
    $sd = Join-Path $env:APPDATA 'hogaeng'
    New-Item -ItemType Directory -Force -Path $sd | Out-Null
    $infoFile = Join-Path $sd 'serve.json'
    $info = $null
    if (Test-Path -LiteralPath $infoFile) { try { $info = Get-Content -LiteralPath $infoFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch {} }
    $alive = Get-Text "http://localhost:$port/_alive" 'GET'
    if ($alive -and -not $alive.StartsWith('hogaeng-chamsem')) { return $null }   # 다른 프로그램이 그 번호를 쓰고 있음 → 파일로 엶
    if ($alive -and (($alive -split "`n")[1] -ne $Folder -or -not $info -or -not $info.key)) {
      # 다른 폴더를 내주고 있는 예전 서버 → 끄고 다시 띄움 (열쇠를 모르면 끌 수 없으니 파일로 엶)
      if (-not $info -or -not $info.key) { return $null }
      [void](Get-Text ("http://localhost:$port/_stop?key=" + $info.key) 'POST')
      Start-Sleep -Milliseconds 400
      $alive = Get-Text "http://localhost:$port/_alive" 'GET'
      if ($alive) { return $null }
    }
    if (-not $alive) {
      $key = [guid]::NewGuid().ToString('N')
      [IO.File]::WriteAllText($infoFile, (ConvertTo-Json @{ port = $port; key = $key; folder = $Folder }), (New-Object Text.UTF8Encoding($false)))
      $args2 = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $serve + '" -Folder "' + $Folder + '" -Port ' + $port + ' -Key ' + $key + ' -StateDir "' + $sd + '"'
      Start-Process -FilePath 'powershell' -ArgumentList $args2 -WindowStyle Hidden -WorkingDirectory $env:TEMP
      $alive = $null
      for ($i = 0; $i -lt 24 -and -not $alive; $i++) { Start-Sleep -Milliseconds 250; $alive = Get-Text "http://localhost:$port/_alive" 'GET' }
      if (-not $alive -or -not $alive.StartsWith('hogaeng-chamsem')) { return $null }
      $info = @{ port = $port; key = $key }
    }
    return @{ port = $port; key = [string]$info.key; moved = (Test-Path -LiteralPath (Join-Path $sd 'moved.txt')) }
  } catch { return $null }
}
function Open-Chamsem {
  $page = Join-Path $Folder 'chamsem\참셈.html'
  $srv = Start-Server
  if ($srv -and $srv.moved) { $page = "http://localhost:$($srv.port)/상담.html" }
  elseif ($srv) { $page = ([Uri](Join-Path $Folder 'chamsem\옮기기.html')).AbsoluteUri + "#$($srv.port).$($srv.key)" }   # 처음 한 번: 파일로 열던 때의 설정을 새 주소로 옮기고 넘어감
  else { Write-Host '이 컴퓨터 안 주소로 열지 못해 예전처럼 파일로 엽니다 (말로 하기만 매번 허용을 묻습니다).' }
  $chromes = @((Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
               (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
               (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'))
  $chrome = $chromes | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
  if ($chrome) { Start-Process -FilePath $chrome -ArgumentList ('"' + $page + '"') } else { Start-Process -FilePath $page }
}
function Ensure-Shortcut {
  try {
    $desk = [Environment]::GetFolderPath('Desktop')
    $lnkPath = Join-Path $desk '참셈 열기.lnk'
    $bat = Join-Path $Folder 'open_chamsem.bat'
    if ((Test-Path -LiteralPath $lnkPath) -or -not (Test-Path -LiteralPath $bat)) { return }
    $ws = New-Object -ComObject WScript.Shell
    $lnk = $ws.CreateShortcut($lnkPath)
    $lnk.TargetPath = $bat
    $lnk.WorkingDirectory = $Folder
    $lnk.WindowStyle = 7
    $lnk.Description = '호갱약방 참셈 열기 (최신판 받고 열기)'
    $lnk.Save()
    Write-Host '✔ 바탕화면에 「참셈 열기」 아이콘을 만들었습니다. 다음부터 그 아이콘만 누르십시오.'
  } catch { Write-Host ('바탕화면 아이콘을 못 만들었습니다: ' + $_.Exception.Message) }
}
if ($Open) {
  $script:OpenMode = $true
  Ensure-Shortcut
  $stateDir = Join-Path $env:APPDATA 'hogaeng'
  New-Item -ItemType Directory -Force -Path $stateDir | Out-Null
  $applied = Join-Path $stateDir 'zip_applied.txt'
  $fresh = $false
  try {
    Write-Host 'GitHub에서 최신판 확인 중…'
    & powershell -NoProfile -ExecutionPolicy Bypass -File $PSCommandPath -Folder $Folder -NoAsk | Out-Host
    $fresh = ($LASTEXITCODE -eq 0)
  } catch { Write-Host ('GitHub에서 받지 못했습니다: ' + $_.Exception.Message) }
  try {
    $cands = @()
    foreach ($d in @((Join-Path $env:USERPROFILE 'Downloads'), [Environment]::GetFolderPath('Desktop'))) {
      if ($d -and (Test-Path -LiteralPath $d)) { $cands += Get-ChildItem -LiteralPath $d -Filter 'hogaeng*.zip' -File -ErrorAction SilentlyContinue }
    }
    $z = $cands | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $last = if (Test-Path -LiteralPath $applied) { (Get-Content -LiteralPath $applied -Raw).Trim() } else { '' }
    # GitHub에서 받았으면 예전에 내려받은 ZIP은 쓴 것으로 적어 둠 (다음에 인터넷이 안 될 때 옛 ZIP으로 되돌아가지 않게)
    if ($fresh -and $z) { Set-Content -LiteralPath $applied -Value "$($z.Name)|$($z.LastWriteTime.Ticks)" -Encoding ASCII }
    if (-not $fresh -and $z -and ("$($z.Name)|$($z.LastWriteTime.Ticks)" -ne $last)) {
      Write-Host ('새 ZIP으로 바꾸는 중… ' + $z.Name)
      $tmp = Join-Path $env:TEMP ('hogaeng_' + [guid]::NewGuid().ToString('N'))
      New-Item -ItemType Directory -Path $tmp | Out-Null
      try {
        Expand-Utf8 $z.FullName $tmp
        $src = Get-ChildItem -LiteralPath $tmp -Directory | Select-Object -First 1
        Copy-Into $src.FullName
        $when = $z.LastWriteTime.ToString('yyyy-MM-dd HH:mm')
        $ver = "// 최신판 받기가 쓰는 파일 — 고치지 마십시오`r`nvar 받은판 = {sha:""zip"", 날:""$when"", 제목:" + (ConvertTo-Json ('ZIP ' + $z.Name)) + ", 받은때:""" + (Get-Date).ToString('yyyy-MM-dd HH:mm') + """};`r`n"
        [IO.File]::WriteAllText((Join-Path $Folder 'chamsem\판.js'), $ver, (New-Object Text.UTF8Encoding($false)))
        Set-Content -LiteralPath $applied -Value "$($z.Name)|$($z.LastWriteTime.Ticks)" -Encoding ASCII
      } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
    }
  } catch { Write-Host ('최신판 받기를 건너뜁니다 (지금 판으로 엽니다): ' + $_.Exception.Message) }
  Open-Chamsem
  exit 0
}

# ── ZIP 방식 (토큰 없이): GitHub → Code → Download ZIP 으로 받은 파일을 씀 ──
if ($Zip) {
  $cands = @()
  foreach ($d in @((Join-Path $env:USERPROFILE 'Downloads'), [Environment]::GetFolderPath('Desktop'), $Folder)) {
    if ($d -and (Test-Path -LiteralPath $d)) { $cands += Get-ChildItem -LiteralPath $d -Filter 'hogaeng*.zip' -File -ErrorAction SilentlyContinue }
  }
  $z = $cands | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $z) { Done '✘ 받은 ZIP이 없습니다. 크롬에서 GitHub 저장소 hogaeng → 초록 「Code」 → 「Download ZIP」을 누른 뒤 다시 더블클릭하십시오.' 1 }
  Write-Host ('ZIP으로 바꾸는 중… ' + $z.FullName)
  $tmp = Join-Path $env:TEMP ('hogaeng_' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $tmp | Out-Null
  try {
    Expand-Utf8 $z.FullName $tmp
    $src = Get-ChildItem -LiteralPath $tmp -Directory | Select-Object -First 1
    Copy-Into $src.FullName
    $when = $z.LastWriteTime.ToString('yyyy-MM-dd HH:mm')
    $verFile = Join-Path $Folder 'chamsem\판.js'
    $ver = "// 최신판 받기가 쓰는 파일 — 고치지 마십시오`r`nvar 받은판 = {sha:""zip"", 날:""$when"", 제목:" + (ConvertTo-Json ('ZIP ' + $z.Name)) + ", 받은때:""" + (Get-Date).ToString('yyyy-MM-dd HH:mm') + """};`r`n"
    [IO.File]::WriteAllText($verFile, $ver, (New-Object Text.UTF8Encoding($false)))
  } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
  Done "✔ ZIP($($z.Name), $when)으로 바꿨습니다.`n   열려 있는 참셈 창은 F5(새로고침)를 눌러 주십시오." 0
}

$tokenDir = Join-Path $env:APPDATA 'hogaeng'
$tokenFile = Join-Path $tokenDir 'github_token.txt'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
function Get-Headers([string]$tok) {
  $x = @{ 'User-Agent' = 'hogaeng-updater'; Accept = 'application/vnd.github+json' }
  if ($tok) { $x['Authorization'] = "Bearer $tok" }
  return $x
}
$token = ''
if (Test-Path -LiteralPath $tokenFile) { $token = ([string](Get-Content -LiteralPath $tokenFile -Raw)).Trim() }

Write-Host '최신판 확인 중…'
$c = $null
$code = 0
foreach ($try in @($token, '') | Select-Object -Unique) {
  # 넣어 둔 토큰이 기한이 지났어도 토큰 없이 한 번 더 (공개 저장소)
  try { $c = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/commits/main" -Headers (Get-Headers $try) -UseBasicParsing -TimeoutSec 15; $token = $try; break }
  catch { $code = 0; try { $code = [int]$_.Exception.Response.StatusCode } catch {}; $why = $_.Exception.Message }
}
if (-not $c) {
  if ($code -eq 403 -or $code -eq 429) { Done '✘ GitHub가 잠깐 막았습니다. 한 시간쯤 뒤에 다시 해 주십시오.' 1 }
  if ($code -ne 401 -and $code -ne 404) { Done ('✘ 인터넷 연결을 확인해 주십시오: ' + $why) 1 }
  if ($NoAsk) { Done "✘ GitHub에서 받을 수 없습니다 ($code)." 1 }
  Write-Host '저장소가 비공개입니다. GitHub 읽기 토큰을 붙여넣고 Enter를 누르십시오.'
  Write-Host '(GitHub → Settings → Developer settings → Fine-grained tokens · 저장소 hogaeng만 · Contents 읽기만)'
  $token = ([string](Read-Host '토큰')).Trim()
  if (-not $token) { Done '✘ 토큰이 비어 있어 멈춥니다.' 1 }
  try { $c = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/commits/main" -Headers (Get-Headers $token) -UseBasicParsing -TimeoutSec 15 }
  catch { Done '✘ GitHub 토큰이 맞지 않거나 기한이 지났습니다. 다시 더블클릭하면 새 토큰을 묻습니다.' 1 }
  New-Item -ItemType Directory -Force -Path $tokenDir | Out-Null
  Set-Content -LiteralPath $tokenFile -Value $token -Encoding ASCII
}
$sha = $c.sha.Substring(0, 7)
$when = ([datetime]$c.commit.committer.date).ToLocalTime().ToString('yyyy-MM-dd HH:mm')
$title = ($c.commit.message -split "`n")[0]

$verFile = Join-Path $Folder 'chamsem\판.js'
if (Test-Path -LiteralPath $verFile) {
  $cur = Get-Content -LiteralPath $verFile -Raw -Encoding UTF8
  if ($cur -match [regex]::Escape("""$sha""")) { Done "✔ 이미 최신판입니다 ($when · $sha · $title)" 0 }
}

$tmp = Join-Path $env:TEMP ('hogaeng_' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  Write-Host "받는 중… ($when · $sha)"
  $zip = Join-Path $tmp 'main.zip'
  $from = if ($token) { "https://api.github.com/repos/$repo/zipball/$($c.sha)" } else { "https://codeload.github.com/$repo/zip/$($c.sha)" }
  Invoke-WebRequest -Uri $from -Headers (Get-Headers $token) -OutFile $zip -UseBasicParsing
  Expand-Utf8 $zip $tmp
  $src = Get-ChildItem -LiteralPath $tmp -Directory | Select-Object -First 1
  Copy-Into $src.FullName
  $ver = "// 최신판 받기가 쓰는 파일 — 고치지 마십시오`r`nvar 받은판 = {sha:""$sha"", 날:""$when"", 제목:" + (ConvertTo-Json $title) + ", 받은때:""" + (Get-Date).ToString('yyyy-MM-dd HH:mm') + """};`r`n"
  [IO.File]::WriteAllText($verFile, $ver, (New-Object Text.UTF8Encoding($false)))
} finally {
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Done "✔ 최신판으로 바꿨습니다: $when · $sha · $title`n   열려 있는 참셈 창은 F5(새로고침)를 눌러 주십시오." 0
