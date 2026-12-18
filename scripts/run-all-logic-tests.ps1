# Runner gộp unit test logic Phase 3–19 — SpaceMotion Web Edition (Phase 16 smoothness + 16b demo fixes + 17).
#
# Chạy toàn bộ test logic bằng MỘT lệnh (từ D:\NCKH4cham0):
#   npm test
# hoặc trực tiếp:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-all-logic-tests.ps1
#
# Mỗi phase biên dịch riêng bằng tsc sang thư mục .tmp-pNtest (giữ đúng cờ từng
# phase đã dùng từ đầu: Phase 3 KHÔNG --strict, Phase 4–13 có --strict), chạy
# bằng node, rồi xóa thư mục tạm. Test nào throw → FAIL, dừng luôn, exit 1.
# Không xóa test để cho pass; không dùng mock thay implementation thật.
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path -Parent $PSScriptRoot)

$phases = @(
  @{ n = '3'; file = 'phase3-logic-test.ts'; strict = $false },
  @{ n = '4'; file = 'phase4-logic-test.ts'; strict = $true },
  @{ n = '5'; file = 'phase5-logic-test.ts'; strict = $true },
  @{ n = '6'; file = 'phase6-logic-test.ts'; strict = $true },
  @{ n = '7'; file = 'phase7-logic-test.ts'; strict = $true },
  @{ n = '8'; file = 'phase8-qa-checks.ts';  strict = $true },
  @{ n = '10'; file = 'phase10-logic-test.ts'; strict = $true },
  @{ n = '11'; file = 'phase11-logic-test.ts'; strict = $true }
  @{ n = '12'; file = 'phase12-logic-test.ts'; strict = $true }
  @{ n = '13'; file = 'phase13-logic-test.ts'; strict = $true }
  @{ n = '14'; file = 'phase14-logic-test.ts'; strict = $true }
  @{ n = '15'; file = 'phase15-logic-test.ts'; strict = $true }
  @{ n = '16'; file = 'phase16-logic-test.ts'; strict = $true }
  @{ n = '16b'; file = 'phase16b-demo-fixes-logic-test.ts'; strict = $true },
  @{ n = '17'; file = 'phase17-logic-test.ts'; strict = $true },
  @{ n = '18'; file = 'phase18-logic-test.ts'; strict = $true },
  @{ n = '19'; file = 'phase19-logic-test.ts'; strict = $true },
  @{ n = '20'; file = 'phase20-logic-test.ts'; strict = $true },
  @{ n = '21'; file = 'phase21-logic-test.ts'; strict = $true },
  @{ n = '22'; file = 'phase22-logic-test.ts'; strict = $true },
  @{ n = '23'; file = 'phase23-logic-test.ts'; strict = $true },
  @{ n = '24'; file = 'phase24-logic-test.ts'; strict = $true }
)

$total = 0
$logicTotal = 0
$failed = $false

foreach ($phase in $phases) {
  $n = $phase.n
  $file = $phase.file
  $tmp = ".tmp-p${n}test"
  $log = ".tmp-p${n}test.log"
  Write-Host ""
  Write-Host "=== Phase $n : scripts/$file ==="
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  Remove-Item -Force $log -ErrorAction SilentlyContinue

  $tscArgs = @(
    "scripts/$file", '--module', 'commonjs', '--moduleResolution', 'node',
    '--target', 'es2022', '--skipLibCheck', '--rootDir', '.', '--outDir', $tmp
  )
  if ($phase.strict) { $tscArgs += '--strict' }
  npx tsc @tscArgs
  if ($LASTEXITCODE -ne 0) {
    Write-Host "PHASE $n TSC FAILED (exit $LASTEXITCODE)"
    $failed = $true
    break
  }
  '{"type":"commonjs"}' | Out-File -FilePath "$tmp\package.json" -Encoding ascii
  node "$tmp\scripts\$($file -replace '\.ts$', '.js')" > $log 2>&1
  $code = $LASTEXITCODE
  Get-Content $log
  if ($code -ne 0) {
    Write-Host "PHASE $n FAILED (node exit $code)"
    $failed = $true
    break
  }
  $m = Select-String -Path $log -Pattern 'PASSED \((\d+) checks\)' | Select-Object -First 1
  if ($null -eq $m) {
    Write-Host "PHASE $n FAILED (không thấy dòng tổng kết PASSED)"
    $failed = $true
    break
  }
  $count = [int]$m.Matches[0].Groups[1].Value
  Write-Host "Phase $n : $count checks PASSED"
  $total += $count
  if ($n -ne '8') { $logicTotal += $count }
}

foreach ($phase in $phases) {
  Remove-Item -Recurse -Force ".tmp-p$($phase.n)test" -ErrorAction SilentlyContinue
  Remove-Item -Force ".tmp-p$($phase.n)test.log" -ErrorAction SilentlyContinue
}

if ($failed) {
  Write-Host ""
  Write-Host 'RESULT: FAILED - xem log phase loi o tren.'
  exit 1
}

Write-Host ''
Write-Host "RESULT: ALL LOGIC TESTS PASSED - tong $total checks (logic Phase 3-7: $logicTotal + QA tinh Phase 8: $($total - $logicTotal))."
exit 0
