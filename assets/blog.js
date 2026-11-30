/* Akang的博客 - 共享脚本：主题切换 + 文章数据渲染 */

/* ===== 主题切换 ===== */
function initTheme() {
  const toggle = document.getElementById('themeToggle');
  const root = document.documentElement;
  const apply = (dark) => {
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    toggle.textContent = dark ? '☀️' : '🌙';
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  };
  apply(localStorage.getItem('theme') === 'dark');
  toggle.addEventListener('click', () => {
    apply(root.getAttribute('data-theme') !== 'dark');
  });
}

/* ===== 工具 ===== */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

function fmtDate(d) {
  const [y, m, day] = d.split('-');
  return `${y}-${m}-${day}`;
}

async function getPosts() {
  const res = await fetch('posts.json');
  const posts = await res.json();
  return posts.sort((a, b) =>
    a.date === b.date ? (a.id < b.id ? 1 : -1) : (a.date < b.date ? 1 : -1));
}

/* ===== 文章卡片 ===== */
function cardHTML(p) {
  return `
  <article class="post-card">
    <div class="post-cover ${p.cover}">${p.icon}</div>
    <div class="post-meta">${fmtDate(p.date)} · ${p.minutes} 分钟阅读</div>
    <h3><a href="article.html?id=${encodeURIComponent(p.id)}">${esc(p.title)}</a></h3>
    <p>${esc(p.excerpt)}</p>
    <div class="post-tags">
      <a href="categories.html?cat=${encodeURIComponent(p.category)}"><span>${esc(p.category)}</span></a>
      ${p.tags.map(t => `<a href="tags.html?tag=${encodeURIComponent(t)}"><span># ${esc(t)}</span></a>`).join('')}
    </div>
  </article>`;
}

/* ===== 首页列表（加载更多） ===== */
async function renderHomeList(pageSize) {
  const listEl = document.getElementById('postList');
  const btnWrap = document.getElementById('loadMoreWrap');
  if (!listEl) return;
  const posts = await getPosts();
  if (!posts.length) {
    listEl.innerHTML = '<div class="empty-tip">还没有文章，快去写第一篇吧！</div>';
    return;
  }
  let shown = 0;
  const render = () => {
    const next = posts.slice(shown, shown + pageSize);
    listEl.insertAdjacentHTML('beforeend', next.map(cardHTML).join(''));
    shown += next.length;
    btnWrap.style.display = shown >= posts.length ? 'none' : 'block';
  };
  render();
  document.getElementById('loadMoreBtn')?.addEventListener('click', render);
}

/* ===== 标签页 / 分类页 / 归档页的文章行 ===== */
function rowHTML(p) {
  return `
  <div class="post-row">
    <time>${fmtDate(p.date)}</time>
    <a href="article.html?id=${encodeURIComponent(p.id)}">${esc(p.title)}</a>
    <span class="row-cat">${esc(p.category)}</span>
  </div>`;
}

/* ===== 阅读进度条 ===== */
function initProgressBar() {
  const bar = document.getElementById('progressBar');
  if (!bar) return;
  let ticking = false;
  const update = () => {
    const el = document.documentElement;
    const max = el.scrollHeight - el.clientHeight;
    bar.style.width = (max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0) + '%';
    ticking = false;
  };
  const onScroll = () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  };
  document.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', update);
  update();
}

/* ===== 自动生成目录 + 滚动高亮 ===== */
function initTOC() {
  const tocEl = document.getElementById('toc');
  const listEl = document.getElementById('tocList');
  if (!tocEl || !listEl) return;

  const heads = [...document.querySelectorAll('.article-content h2, .article-content h3')];
  if (heads.length < 2) { tocEl.style.display = 'none'; return; }

  listEl.innerHTML = heads.map((h, i) => {
    if (!h.id) h.id = 'sec-' + i;
    const cls = h.tagName === 'H3' ? ' class="lv3"' : '';
    return `<li${cls}><a href="#${encodeURIComponent(h.id)}">${esc(h.textContent)}</a></li>`;
  }).join('');

  const links = [...listEl.querySelectorAll('a')];
  const spy = () => {
    let cur = 0;
    heads.forEach((h, i) => { if (h.getBoundingClientRect().top <= 120) cur = i; });
    links.forEach((a, i) => a.classList.toggle('active', i === cur));
  };
  document.addEventListener('scroll', () => requestAnimationFrame(spy), { passive: true });
  spy();
}

/* ===== 代码块：语言标签 + 一键复制 ===== */
function initCodeCopy() {
  document.querySelectorAll('.article-content pre').forEach((pre) => {
    const lang = pre.dataset.lang;
    if (lang) {
      const label = document.createElement('span');
      label.className = 'code-lang';
      label.textContent = lang;
      pre.appendChild(label);
    }

    const btn = document.createElement('button');
    btn.className = 'copy-btn';
    btn.type = 'button';
    btn.textContent = '复制';
    btn.addEventListener('click', async () => {
      const code = pre.querySelector('code')?.textContent ?? '';
      try {
        await navigator.clipboard.writeText(code);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = code;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      btn.textContent = '已复制';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = '复制';
        btn.classList.remove('copied');
      }, 1500);
    });
    pre.appendChild(btn);
  });
}
