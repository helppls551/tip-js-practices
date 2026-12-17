param(
    [string] $BaseUrl = 'http://localhost:5505',
    [string] $LogPath
)

$ErrorActionPreference = 'Stop'
$url = $BaseUrl.TrimEnd('/') + '/api/health'
$response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 10
$id = [string]$response.Headers['X-Request-Id']
$body = $response.Content | ConvertFrom-Json
if (-not $id -or $response.StatusCode -ne 200 -or $body.data.status -ne 'ok' -or
    $body.data.uptimeSeconds -le 0 -or $body.data.memoryBytes.rss -le 0) {
    throw 'Missing request id, successful status or health metrics.'
}

"GET $url"
"HTTP $($response.StatusCode)  X-Request-Id: $id"
([string] $response.Content) -replace ',(?="memoryBytes")', ",`n "

$line = $null
for ($attempt = 0; $attempt -lt 10 -and -not $line; $attempt++) {
    if ($LogPath) {
        $logs = Get-Content -LiteralPath $LogPath -Tail 100
    } else {
        $logs = docker compose logs --no-log-prefix --no-color --tail=100 api
        if ($LASTEXITCODE -ne 0) { throw 'Cannot read Docker Compose logs.' }
    }
    $line = $logs | Where-Object { $_.Contains($id) } | Select-Object -Last 1
    if (-not $line) { Start-Sleep -Milliseconds 250 }
}
if (-not $line) { throw "No log entry for request $id." }
$entry = $line | ConvertFrom-Json
if ($entry.requestId -ne $id -or $entry.event -ne 'http_request' -or
    $entry.method -ne 'GET' -or $entry.path -ne '/api/health' -or $entry.status -ne 200) {
    throw 'The log entry does not match the HTTP response.'
}
if ($LogPath) { 'Node.js log' } else { 'docker compose logs api' }
$line -replace ',(?="method"|"timestamp")', ",`n "
