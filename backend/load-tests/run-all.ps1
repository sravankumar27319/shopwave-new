param(
  [ValidateSet("smoke", "ramp", "sustained", "spike")]
  [string]$Profile = "smoke",
  [string]$BaseUrl = "http://127.0.0.1:5000"
)

Write-Host "Preparing load test fixtures..."
npx tsx load-tests/setup.ts
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$env:PROFILE = $Profile
$env:BASE_URL = $BaseUrl
$summaryPath = "load-tests/summary-$Profile.json"

Write-Host "Running k6 profile '$Profile' against $BaseUrl..."
k6 run --summary-export=$summaryPath load-tests/scenarios.js
