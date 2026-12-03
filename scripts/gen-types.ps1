# Menghasilkan src/types/database.ts dari skema Supabase (UTF-8 tanpa BOM).
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$envLine = Select-String -Path ".env.local" -Pattern '^NEXT_PUBLIC_SUPABASE_URL=(.+)$'
if (-not $envLine) { throw "NEXT_PUBLIC_SUPABASE_URL tidak ditemukan di .env.local" }
$ref = ([uri]$envLine.Matches[0].Groups[1].Value.Trim()).Host.Split('.')[0]

$types = (npx supabase gen types typescript --project-id $ref --schema public 2>$null) -join "`n"
if ($types.Length -lt 500 -or $types -notmatch 'export type Database') {
  throw "gen types gagal atau keluaran tidak valid. Jalankan perintahnya manual tanpa 2>`$null untuk melihat error."
}

$header = "/* eslint-disable */`n// Dihasilkan otomatis oleh npm run db:types. Jangan diedit manual.`n"
$full = Join-Path (Get-Location) "src/types/database.ts"
[System.IO.File]::WriteAllText($full, $header + $types + "`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Host "OK  src/types/database.ts ($($types.Length) karakter)"