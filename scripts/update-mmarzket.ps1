# MMARZKET Manual Update Workflow (Windows PowerShell)
param(
    [switch]$Publish,
    [string]$Symbols = ""
)

$ErrorActionPreference = "Stop"

Write-Host "==> Step 1: Refreshing private local research database..."
if ($Symbols -ne "") {
    pnpm refresh --symbols $Symbols
} else {
    pnpm refresh
}

Write-Host "==> Step 2: Reviewing publication preview diff..."
pnpm preview:update

if ($Publish) {
    Write-Host "==> Step 3: Publishing validated public snapshot atomically..."
    pnpm publish:snapshot
    pnpm validate
    Write-Host "==> Step 4: Building static GitHub Pages bundle..."
    pnpm build:gh-pages
    Write-Host "Done! Review 'git status' before committing and pushing to GitHub."
} else {
    Write-Host "Staged preview ready. Run 'pnpm publish:snapshot' when ready to publish."
}
