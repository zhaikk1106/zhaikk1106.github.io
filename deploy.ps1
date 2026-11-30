# 一键部署到 GitHub Pages
# 用法： .\deploy.ps1            （按提示输入 GitHub 用户名）
#        .\deploy.ps1 -User 名字  （直接指定用户名）
param([string]$User)

if (-not $User) {
  $User = Read-Host "请输入你的 GitHub 用户名"
}
$User = $User.Trim()
if (-not $User) {
  Write-Host "用户名不能为空" -ForegroundColor Red
  exit 1
}

$repo = "$User.github.io"
$url  = "https://github.com/$User/$repo.git"

# 若检测到本地代理端口，则本次推送走代理（不改动全局 git 配置）
$proxyArgs = @()
if (Get-NetTCPConnection -LocalPort 7890 -State Listen -ErrorAction SilentlyContinue) {
  $proxyArgs = @("-c", "http.proxy=http://127.0.0.1:7890", "-c", "https.proxy=http://127.0.0.1:7890")
  Write-Host "检测到本地代理 127.0.0.1:7890，将通过代理连接 GitHub" -ForegroundColor DarkGray
}

Write-Host "==> 1/3 构建文章数据" -ForegroundColor Cyan
node build.js
if ($LASTEXITCODE -ne 0) { Write-Host "构建失败" -ForegroundColor Red; exit 1 }

Write-Host "==> 2/3 配置远程仓库 $url" -ForegroundColor Cyan
$existing = git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0 -and $existing) {
  git remote set-url origin $url
} else {
  git remote add origin $url
}

Write-Host "==> 3/3 提交并推送" -ForegroundColor Cyan
git add -A
if (git status --porcelain) {
  $stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
  git commit -m "更新博客内容 $stamp" --quiet
}
git @proxyArgs push -u origin main
if ($LASTEXITCODE -ne 0) {
  Write-Host "推送失败：请确认仓库 https://github.com/$User/$repo 已创建，并已完成 GitHub 登录" -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "推送成功！" -ForegroundColor Green
Write-Host "首次部署请到 Settings -> Pages，把 Source 设为 GitHub Actions"
Write-Host "站点地址：https://$repo"
