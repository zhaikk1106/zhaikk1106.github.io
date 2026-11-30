---
title: Hexo 博客搭建踩坑记录
date: 2026-11-02
category: 技术
tags: [Hexo, 教程]
cover: cover-4
icon: 🛠️
---

从环境配置、主题美化到 GitHub Pages 部署，记录搭建过程中遇到的所有坑和解决方案。

## 环境准备

需要安装：

- `Node.js`（建议 LTS 版本）
- `Git`

## 常见坑

### 坑一：仓库名必须是 `用户名.github.io`

否则部署上去页面 404。

### 坑二：SSH 权限问题

报错 `Permission denied (publickey)`，一般是 SSH key 没配好：

```bash
ssh-keygen -t ed25519 -C "your@email.com"
# 然后把公钥添加到 GitHub → Settings → SSH keys
ssh -T git@github.com
```

### 坑三：配置文件格式

`_config.yml` 冒号后面必须有空格：

```yaml
title: 我的博客   # 正确
title:我的博客    # 错误，会解析失败
```

## 部署命令

```bash
hexo clean && hexo generate && hexo deploy
```

改了配置没效果？先 `hexo clean` 再重新生成，九成的诡异问题都能解决。
