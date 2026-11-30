/**
 * Akang的博客 - 轻量构建脚本（零依赖）
 *
 * 命令：
 *   node build.js            构建全部文章 -> posts.json
 *   node build.js new "标题"  新建一篇文章模板（并构建）
 *   node build.js rm <标题或文件名>  删除文章（并构建）
 *   node build.js serve [端口]       构建并启动本地预览（默认 4000）
 */
const fs = require('fs');
const path = require('path');
const http = require('http');

const POSTS_DIR = path.join(__dirname, 'posts');
const OUTPUT = path.join(__dirname, 'posts.json');

/* ================= Markdown 解析 ================= */

const escHTML = (s) => s.replace(/[&<>]/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;'
}[c]));

function inline(s) {
  return s
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function mdToHtml(src) {
  const codeBlocks = [];
  // 先抽出围栏代码块，避免内部语法被误解析
  src = src.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const attr = lang ? ` data-lang="${lang}"` : '';
    codeBlocks.push(`<pre${attr}><code>${escHTML(code.replace(/\n$/, ''))}</code></pre>`);
    return `\u0000CODE${codeBlocks.length - 1}\u0000`;
  });

  const lines = escHTML(src).split('\n');
  const out = [];
  let para = [];
  let listType = null; // 'ul' | 'ol'

  const flushPara = () => {
    if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
  };
  const closeList = () => {
    if (listType) { out.push(`</${listType}>`); listType = null; }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^\u0000CODE\d+\u0000$/.test(line.trim())) {
      flushPara(); closeList();
      out.push(line.trim());
      continue;
    }
    if (!line.trim()) { flushPara(); closeList(); continue; }

    let m;
    if ((m = line.match(/^(#{1,4})\s+(.+)$/))) {
      flushPara(); closeList();
      const level = m[1].length;
      const id = m[2].trim().replace(/\s+/g, '-');
      out.push(`<h${level} id="${id}">${inline(m[2].trim())}</h${level}>`);
    } else if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      flushPara(); closeList();
      out.push('<hr>');
    } else if ((m = line.match(/^(?:&gt;|>)\s?(.*)$/))) {
      flushPara(); closeList();
      out.push(`<blockquote>${inline(m[1])}</blockquote>`);
    } else if ((m = line.match(/^[-*]\s+(.+)$/))) {
      flushPara();
      if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = line.match(/^\d+\.\s+(.+)$/))) {
      flushPara();
      if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
      out.push(`<li>${inline(m[1])}</li>`);
    } else {
      closeList();
      para.push(line.trim());
    }
  }
  flushPara(); closeList();
  return out.join('\n').replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeBlocks[+i]);
}

const stripTags = (s) => s.replace(/<[^>]+>/g, '');

/* ================= 文章解析 ================= */

function parseFrontMatter(content) {
  const meta = {};
  const m = content.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return { meta, body: content };
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) continue;
    let [, key, val] = kv;
    if (/^\[.*\]$/.test(val.trim())) {
      meta[key] = val.trim().slice(1, -1).split(',').map(s => s.trim()).filter(Boolean);
    } else {
      meta[key] = val.trim();
    }
  }
  return { meta, body: content.slice(m[0].length) };
}

function loadPosts() {
  if (!fs.existsSync(POSTS_DIR)) fs.mkdirSync(POSTS_DIR);
  const posts = [];
  for (const file of fs.readdirSync(POSTS_DIR)) {
    if (!file.endsWith('.md')) continue;
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
    const { meta, body } = parseFrontMatter(raw);
    if (!meta.title) continue;
    const html = mdToHtml(body);
    const plain = stripTags(html);
    const firstPara = plain.split('\n').find(l => l.trim());
    posts.push({
      id: path.basename(file, '.md'),
      title: meta.title,
      date: meta.date || '1970-01-01',
      category: meta.category || '未分类',
      tags: Array.isArray(meta.tags) ? meta.tags : (meta.tags ? [meta.tags] : []),
      cover: meta.cover || 'cover-1',
      icon: meta.icon || '📝',
      minutes: Math.max(1, Math.round(plain.replace(/\s/g, '').length / 400)),
      excerpt: (meta.excerpt || (firstPara || '')).slice(0, 80),
      html
    });
  }
  posts.sort((a, b) =>
    a.date === b.date ? (a.id < b.id ? 1 : -1) : (a.date < b.date ? 1 : -1));
  return posts;
}

/* ================= 命令实现 ================= */

function build() {
  const posts = loadPosts();
  fs.writeFileSync(OUTPUT, JSON.stringify(posts, null, 2), 'utf8');
  console.log(`构建完成：${posts.length} 篇文章 -> posts.json`);
}

function newPost(title) {
  if (!title) { console.error('用法：node build.js new "文章标题"'); process.exit(1); }
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const file = path.join(POSTS_DIR, `post-${stamp}.md`);
  fs.writeFileSync(file, `---
title: ${title}
date: ${date}
category: 随笔
tags: [随笔]
cover: cover-1
icon: ✍️
---

在这里开始写你的正文（Markdown 语法）。
`, 'utf8');
  console.log(`已创建：posts/${path.basename(file)}`);
  build();
}

function removePost(keyword) {
  if (!keyword) { console.error('用法：node build.js rm <文章标题或文件名>'); process.exit(1); }
  const target = fs.readdirSync(POSTS_DIR).find(f => {
    if (!f.endsWith('.md')) return false;
    if (f.includes(keyword)) return true;
    const { meta } = parseFrontMatter(fs.readFileSync(path.join(POSTS_DIR, f), 'utf8'));
    return meta.title === keyword;
  });
  if (!target) { console.error(`未找到匹配的文章：${keyword}`); process.exit(1); }
  fs.unlinkSync(path.join(POSTS_DIR, target));
  console.log(`已删除：posts/${target}`);
  build();
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8'
};

function serve(port = 4000) {
  build();
  http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(__dirname, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(__dirname) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('404 Not Found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  }).listen(port, () => {
    console.log(`预览地址：http://localhost:${port}`);
  });
}

/* ================= 入口 ================= */

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'new') newPost(args.join(' '));
else if (cmd === 'rm') removePost(args.join(' '));
else if (cmd === 'serve') serve(Number(args[0]) || 4000);
else build();
