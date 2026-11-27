param([switch]$Remote, [switch]$Replace)

$ErrorActionPreference = 'Stop'
$yearbookPreviousLocation = Get-Location
$yearbookPreviousUsername = [Environment]::GetEnvironmentVariable('ADMIN_USERNAME', 'Process')
$yearbookPreviousPassword = [Environment]::GetEnvironmentVariable('ADMIN_PASSWORD', 'Process')
try {
    Set-Location -LiteralPath $PSScriptRoot
    $env:ADMIN_USERNAME = Read-Host 'Username admin Cloudflare (3-80 karakter)'
    $yearbookSecret = Read-Host 'Password admin Cloudflare (minimal 12 karakter)' -AsSecureString
    $yearbookCredential = [System.Net.NetworkCredential]::new('', $yearbookSecret)
    $env:ADMIN_PASSWORD = $yearbookCredential.Password
    $yearbookArguments = @('scripts/create-cloudflare-admin.mjs')
    if ($Remote) { $yearbookArguments += '--remote' }
    if ($Replace) { $yearbookArguments += '--replace' }
    node @yearbookArguments
    if ($LASTEXITCODE -ne 0) { throw 'Pembuatan admin Cloudflare gagal.' }
} finally {
    [Environment]::SetEnvironmentVariable('ADMIN_USERNAME', $yearbookPreviousUsername, 'Process')
    [Environment]::SetEnvironmentVariable('ADMIN_PASSWORD', $yearbookPreviousPassword, 'Process')
    Set-Location -LiteralPath $yearbookPreviousLocation.Path
    Remove-Variable yearbookCredential,yearbookSecret,yearbookPreviousUsername,yearbookPreviousPassword -ErrorAction SilentlyContinue
}
