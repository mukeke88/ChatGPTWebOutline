// Optional integration check: npm install --no-save playwright, then node tests/browser.cjs.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent(`<style>body{font:16px sans-serif;margin:60px 380px 60px 200px;background:#fafbf9}h2{margin-top:40px}p{line-height:2}</style>
      <main><button id="outside">网页按钮</button><div data-message-author-role="user"><h1>如何让长回答更容易阅读？</h1></div>
      <article data-message-author-role="assistant"><h1>构建更清晰的阅读体验</h1><p>通过章节建立整体感，再深入每个细节。</p><h2>1. 整体结构</h2><p>阅读大纲让长篇内容更容易理解。</p><h3>从标题开始</h3><p>用层级组织信息。</p><h2>2. 阅读与定位</h2><p>点击章节可以直接跳转。</p><pre><code>## 代码里的标题</code></pre></article></main>`);
    await page.evaluate(() => {
      window.chrome = { storage: { local: {
        get: async () => ({ readingOutline: { open: true, pinned: true } }),
        set: async (value) => { window.savedOutline = value; }
      } } };
      document.querySelector('#outside').addEventListener('click', event => {
        event.stopPropagation();
        event.currentTarget.dataset.clicked = 'true';
      });
    });
    for (const file of ['outline.js', 'extract.js', 'content.js']) await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '../extension', file), 'utf8') });
    const host = page.locator('#chatgpt-reading-outline');
    const links = host.locator('.link');
    const selector = host.locator('select');
    const autoCurrent = selector.locator('.auto-current');
    const tooltip = host.locator('.prompt-tooltip');
    await links.first().waitFor();
    await host.locator('.expand').click();
    assert.equal(await links.count(), 4);
    assert.equal(await host.locator('select option').nth(1).textContent(), '1. 如何让长回答更容易阅读？');
    await autoCurrent.waitFor({ state: 'visible' });
    assert.equal(await autoCurrent.innerText(), '1. 如何让长回答更容易阅读？');
    await host.locator('.toggle').nth(1).click();
    assert.equal(await links.count(), 3);
    await page.evaluate(() => {
      const section = document.createElement('h2');
      section.textContent = '3. 实时更新';
      document.querySelector('article').append(section);
    });
    await page.waitForFunction(() => document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('.count').textContent === '5 个章节');
    assert.equal(await links.count(), 4, 'streaming update preserves collapsed child');
    await host.locator('.expand').click();
    assert.equal(await links.count(), 5);
    await host.locator('.collapse').click();
    assert.equal(await links.count(), 1);
    await host.locator('.expand').click();
    assert.equal(await host.locator('.panel').isVisible(), true, 'panel controls keep it open');
    const outside = page.locator('#outside');
    const pin = host.getByRole('button', { name: '固定显示' });
    assert.equal(await pin.getAttribute('aria-pressed'), 'true', 'saved pin state is restored');
    await outside.click();
    assert.equal(await host.locator('.panel').isVisible(), true, 'outside click keeps a pinned panel open');
    await pin.click();
    assert.equal(await pin.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await page.evaluate(() => savedOutline.readingOutline), { open: true, pinned: false });
    await outside.click();
    assert.equal(await host.locator('.panel').isVisible(), false);
    assert.equal(await outside.getAttribute('data-clicked'), 'true');
    assert.equal(await outside.evaluate(button => document.activeElement === button), true);
    assert.deepEqual(await page.evaluate(() => savedOutline.readingOutline), { open: false, pinned: false });
    const launcher = host.getByRole('button', { name: '展开阅读面板' });
    assert.equal(await launcher.textContent(), '');
    await launcher.click();
    await pin.click();
    assert.equal(await pin.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await page.evaluate(() => savedOutline.readingOutline), { open: true, pinned: true });
    await pin.click();
    await links.last().click();
    await host.locator('.close').click();
    assert.equal(await page.evaluate(() => savedOutline.readingOutline.open), false);
    await host.locator('.launcher').click();
    await page.evaluate(() => {
      const prompt = document.createElement('div');
      prompt.dataset.turn = 'user';
      prompt.innerHTML = '<h5>你说：</h5><div data-user-message-bubble>可以举一个例子吗？</div>';
      const answer = document.createElement('article');
      answer.dataset.messageAuthorRole = 'assistant';
      answer.innerHTML = '<h2>另一条回答</h2><h4>跳级的子标题</h4>';
      document.querySelector('main').append(prompt, answer);
    });
    await page.waitForFunction(() => document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('select').options.length === 3);
    const options = await host.locator('select option').evaluateAll(nodes => nodes.map(node => node.value));
    assert.equal(await host.locator('select option').nth(2).textContent(), '2. 可以举一个例子吗？');
    await page.evaluate(() => {
      for (const answer of document.querySelectorAll('article')) answer.style.minHeight = '1000px';
    });
    await selector.hover();
    await tooltip.waitFor({ state: 'visible' });
    assert.equal(await tooltip.textContent(), '如何让长回答更容易阅读？');
    await page.evaluate(() => document.querySelectorAll('article')[1].scrollIntoView());
    await page.waitForFunction(() => document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('.auto-current').innerText === '2. 可以举一个例子吗？');
    assert.equal(await selector.inputValue(), 'auto');
    assert.equal(await tooltip.textContent(), '可以举一个例子吗？');
    await page.evaluate(() => {
      for (const answer of document.querySelectorAll('article')) answer.style.minHeight = '';
      window.scrollTo(0, 0);
    });
    await host.locator('select').selectOption(options[2]);
    assert.equal(await links.count(), 2);
    await page.evaluate(() => {
      document.querySelector('[data-user-message-bubble]').firstChild.data = '可以举一个更短的例子吗？';
    });
    await page.waitForFunction(() => document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('select').selectedOptions[0].text === '2. 可以举一个更短的例子吗？');
    assert.equal(await host.locator('select').inputValue(), options[2]);
    await page.evaluate(() => { document.querySelectorAll('article')[1].innerHTML = '<p>没有标题的回答</p>'; });
    await page.waitForFunction(() => document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('.count').textContent === '1 个段落');
    assert.match(await links.first().textContent(), /没有标题的回答/);
    await host.locator('select').selectOption(options[1]);
    await host.locator('.expand').click();
    assert.equal(await links.count(), 5);
    await page.screenshot({ path: path.join(__dirname, '../preview.png') });
    // Regression cases for real-world wrappers and answers without semantic headings.
    const cases = [
      { html: '<div data-turn-key="shared"><div data-chatgpt-search-unit-key="turn:user"><button data-user-message-bubble><h2>不要提取的问题</h2></button></div><div data-chatgpt-search-unit-key="turn:assistant"><div data-markdown-text-style="assistant-message"><h2>新版正文标题</h2><h3>新版子标题</h3></div></div></div>', texts: ['新版正文标题', '新版子标题'], mode: '实时更新' },
      { html: '<ol data-conversation-transcript><li data-message-role="user"><h2>另一个问题</h2></li><li data-message-role="assistant"><h2>新版列表容器</h2></li></ol>', texts: ['新版列表容器'], mode: '实时更新' },
      { html: '<div data-turn-key="shared"><div data-user-message-bubble><div class="abcMarkdownRoot123"><h2>用户正文</h2></div></div><div class="abcMarkdownRoot456"><h2>新版样式容器</h2></div></div>', texts: ['新版样式容器'], mode: '实时更新' },
      { html: '<div data-markdown-text-style="assistant-message"><h2>独立回答正文</h2></div>', texts: ['独立回答正文'], mode: '实时更新' },
      { html: '<article data-message-author-role="assistant" style="display:contents"><div class="markdown"><h2>透明容器中的标题</h2><h3>子标题</h3></div></article>', texts: ['透明容器中的标题', '子标题'], mode: '实时更新' },
      { html: '<article data-turn="assistant"><div class="markdown"><h2>另一种回答容器</h2></div></article>', texts: ['另一种回答容器'], mode: '实时更新' },
      { html: '<article><div class="markdown"><p><strong>第一部分</strong></p><p>内容正文</p><p><b>第二部分</b></p></div></article>', texts: ['第一部分', '第二部分'], mode: '实时更新' },
      { html: '<article data-message-author-role="assistant"><p>没有标题，也要能阅读定位。</p><ul><li>列表第一项<p>嵌套段落不能重复</p></li><li>列表第二项</li></ul></article>', texts: ['1. 没有标题，也要能阅读定位。', '2. 列表第一项嵌套段落不能重复', '3. 列表第二项'], mode: '段落导航' },
      { html: '<article data-message-author-role="user"><div class="markdown"><h2>用户标题</h2></div></article><article data-message-author-role="assistant"><div role="heading" aria-level="2">无障碍标题</div><h2 hidden>隐藏标题</h2><pre><h2>代码标题</h2></pre></article>', texts: ['无障碍标题'], mode: '实时更新' },
      { html: '<article data-message-author-role="assistant" style="display:none"><h2>旧分支</h2></article><article data-message-author-role="assistant"><h2>可见分支</h2></article>', texts: ['可见分支'], mode: '实时更新' },
      { html: '<article data-turn="assistant"><h2>ChatGPT said:<span>ChatGPT</span></h2><h2>正文标题</h2><h2>ChatGPT said:ChatGPT</h2></article>', texts: ['Intro', '正文标题', 'ChatGPT said:ChatGPT'], mode: '实时更新' },
      { html: '<article data-turn="assistant"><p>ChatGPT said: ChatGPT</p><p>回答正文</p></article>', texts: ['Intro', '2. 回答正文'], mode: '段落导航' }
    ];
    for (const [index, fixture] of cases.entries()) {
      await page.evaluate(html => { document.querySelector('main').innerHTML = html; }, fixture.html);
      await page.waitForFunction(expected => {
        const root = document.querySelector('#chatgpt-reading-outline').shadowRoot;
        return JSON.stringify([...root.querySelectorAll('.link')].map(node => node.textContent)) === JSON.stringify(expected);
      }, fixture.texts);
      assert.match(await host.locator('.status').textContent(), new RegExp(fixture.mode));
      assert.equal(await host.locator('select option').count(), 2, 'one answer without nested duplicates');
      if (index === 0) assert.equal(await host.locator('select option').nth(1).textContent(), '1. 不要提取的问题');
      if (index === 3) assert.equal(await host.locator('select option').nth(1).textContent(), '1. 提问文本不可用');
    }
    await page.evaluate(() => {
      document.querySelector('main').innerHTML = `<article data-message-author-role="assistant">
        <h1>部署学习笔记</h1>
        <h1>00. 全局认识</h1>
        <h2>0.1 系统架构</h2>
        <h1><strong>8093</strong></h1><h1>JDK 17</h1><h1>6 类</h1>
        <div role="heading" aria-level="1">8 组</div>
        <h2>0.2 数据来源分类</h2><h2>0.3 部署学习路线</h2>
        <h1>05. 验证启动与业务链路</h1>
        <h2>5.7 验证响应</h2><h1>200 OK</h1>
        <h2>5.8 使用 Request ID 关联日志</h2><h2>5.9 常见故障排查手册</h2>
        <h1>07. 部署实操检查清单</h1><h1>0%</h1>
        <h1>200 OK 响应规范</h1>
        <h1>JDK 17</h1>
      </article>`;
    });
    await host.locator('.chapters > li').filter({ hasText: '05. 验证启动与业务链路' }).waitFor();
    await host.locator('.expand').click();
    const readChapterTree = () => host.locator('.chapters > li').evaluateAll(items => items.map(item => ({
      text: item.querySelector(':scope > .row > .link').textContent,
      children: [...item.querySelectorAll(':scope > ul > li > .row > .link')].map(link => link.textContent)
    })));
    assert.deepEqual(await readChapterTree(), [
      { text: '部署学习笔记', children: [] },
      { text: '00. 全局认识', children: ['0.1 系统架构', '0.2 数据来源分类', '0.3 部署学习路线'] },
      { text: '05. 验证启动与业务链路', children: ['5.7 验证响应', '5.8 使用 Request ID 关联日志', '5.9 常见故障排查手册'] },
      { text: '07. 部署实操检查清单', children: [] },
      { text: '200 OK 响应规范', children: [] },
      { text: 'JDK 17', children: [] }
    ]);
    await page.evaluate(() => {
      document.querySelector('main').innerHTML = `<article data-message-author-role="assistant">
        <h1>CDSF 供应商与车企统一取数服务</h1>
        <h2>00. 项目概览</h2>
        <h2>Ubuntu</h2><h2>Java 17</h2><h2>MySQL 8</h2><h2>systemd</h2>
        <h3>0.1 系统架构</h3><h3>0.2 核心参数速查</h3>
        <h2>05. 验收两类企业的加密取数</h2>
        <h3>5.3 两类企业请求示例</h3><h2>erp</h2><h1>1</h1>
        <h3>5.4 完整加密取数验收脚本</h3>
        <h2>08. 最终上线验收清单</h2><h1>0%</h1>
        <h2>附录：后续问题导航</h2><h2>Ubuntu</h2>
      </article>`;
    });
    await host.locator('.chapters > li').filter({ hasText: 'CDSF 供应商与车企统一取数服务' }).waitFor();
    await host.locator('.expand').click();
    assert.deepEqual(await readChapterTree(), [{
      text: 'CDSF 供应商与车企统一取数服务',
      children: ['00. 项目概览', '05. 验收两类企业的加密取数', '08. 最终上线验收清单', '附录：后续问题导航', 'Ubuntu']
    }]);
    const sectionTitles = chapter => host.locator('.chapters > li > ul > li')
      .filter({ hasText: chapter }).locator(':scope > ul > li > .row > .link').allTextContents();
    assert.deepEqual(await sectionTitles('00. 项目概览'), ['0.1 系统架构', '0.2 核心参数速查']);
    assert.deepEqual(await sectionTitles('05. 验收两类企业的加密取数'), ['5.3 两类企业请求示例', '5.4 完整加密取数验收脚本']);
    await page.evaluate(() => {
      document.querySelector('main').innerHTML = `<article data-message-author-role="assistant">
        <h1>外部权威数据服务 · 部署学习笔记</h1>
        <h2>03 | 从模板生成部署配置</h2>
        <h3>3.4 AES 与 SM4 的区别</h3>
        <h2>AES-256-GCM</h2><h1>256 bit</h1>
        <h2>SM4</h2><div role="heading" aria-level="1">128 bit</div>
        <h3>3.5 生成配置主密钥</h3><h3>3.6 执行配置加密</h3><h3>3.7 前台启动测试</h3>
        <h2>04｜安装为 Ubuntu systemd 服务</h2>
        <h3>4.6 理解 Linux 文件权限</h3><h1>0640</h1>
        <h3>4.7 创建主密钥环境文件</h3><h3>4.8 理解 systemd unit 文件</h3>
      </article>`;
    });
    await host.locator('.chapters > li').filter({ hasText: '外部权威数据服务 · 部署学习笔记' }).waitFor();
    await host.locator('.expand').click();
    assert.deepEqual(await readChapterTree(), [{
      text: '外部权威数据服务 · 部署学习笔记',
      children: ['03 | 从模板生成部署配置', '04｜安装为 Ubuntu systemd 服务']
    }]);
    assert.deepEqual(await sectionTitles('03 | 从模板生成部署配置'), [
      '3.4 AES 与 SM4 的区别', '3.5 生成配置主密钥', '3.6 执行配置加密', '3.7 前台启动测试'
    ]);
    assert.deepEqual(await sectionTitles('04｜安装为 Ubuntu systemd 服务'), [
      '4.6 理解 Linux 文件权限', '4.7 创建主密钥环境文件', '4.8 理解 systemd unit 文件'
    ]);
    await page.evaluate(() => { document.querySelector('main').innerHTML = '<article data-message-author-role="assistant"><pre><code>代码不应变成段落导航</code></pre><button>复制</button></article>'; });
    await host.locator('.empty').waitFor();
    assert.equal(await links.count(), 0);
    assert.match(await host.locator('.status').textContent(), /已识别 1 条回答/);
    await page.evaluate(() => { document.querySelector('main').innerHTML = ''; });
    await host.locator('.empty').waitFor();
    await page.waitForFunction(() => document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('.status').textContent.includes('未找到回答'));
    assert.match(await host.locator('.status').textContent(), /未找到回答/);
    await host.locator('.diagnostic').click();
    const report = JSON.parse(await host.locator('textarea').inputValue());
    assert.equal(report.version, '1.0.2');
    assert.equal(report.answers, 0);
    assert.ok(report.selectors['[data-chatgpt-search-unit-key$=":assistant"]']);
    assert.ok(!JSON.stringify(report).includes('新版正文标题'));
    // New app shell need not have a main element or the old markdown class at all.
    await page.evaluate(() => {
      document.querySelector('main').outerHTML = '<div data-turn-key="new-shell"><div data-chatgpt-search-unit-key="new:user"><button data-user-message-bubble>问题</button></div><span data-conversation-role="assistant"></span><div data-chatgpt-search-unit-key="new:assistant"><div data-markdown-text-style="assistant-message"><h2>没有 main 也能识别</h2></div></div></div>';
    });
    await page.waitForFunction(() => document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('.link')?.textContent === '没有 main 也能识别');
    assert.equal(await host.locator('select option').count(), 2);
    const longPrompt = `${'问'.repeat(49)}\n${'这里是提问的后续内容。\n'.repeat(45)}最后一行的条件。`;
    await page.evaluate(text => {
      const firstPrompt = document.querySelector('[data-user-message-bubble]');
      firstPrompt.style.whiteSpace = 'pre-wrap';
      firstPrompt.textContent = text;
      firstPrompt.closest('[data-turn-key]').insertAdjacentHTML('afterend',
        '<div data-message-author-role="user" hidden>隐藏的提问</div><article data-turn="assistant"><h2>同一问题的另一条回答</h2></article>');
    }, longPrompt);
    await page.waitForFunction(() => document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('select').options.length === 3);
    assert.deepEqual(await selector.locator('option').allTextContents(), [
      '跟随阅读位置', `1. ${'问'.repeat(48)}…`, `2. ${'问'.repeat(48)}…`
    ]);
    await selector.hover();
    await tooltip.waitFor({ state: 'visible' });
    assert.equal(await tooltip.textContent(), longPrompt);
    await tooltip.hover();
    await page.mouse.wheel(0, 2000);
    await page.waitForFunction(() => {
      const tip = document.querySelector('#chatgpt-reading-outline').shadowRoot.querySelector('.prompt-tooltip');
      return tip.scrollTop > 0;
    });
    await selector.click();
    await selector.locator('option').nth(1).hover();
    await tooltip.waitFor({ state: 'visible' });
    assert.equal(await tooltip.textContent(), longPrompt);
    await selector.locator('option').first().hover();
    await tooltip.waitFor({ state: 'hidden' });
    await selector.locator('option').nth(2).hover();
    await tooltip.waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    await tooltip.waitFor({ state: 'hidden' });
    assert.equal(await host.locator('.panel').isVisible(), true);
    await selector.click();
    await selector.locator('option').nth(2).click();
    assert.equal(await selector.evaluate(select => select.selectedIndex), 2);
    assert.equal(await autoCurrent.isVisible(), false);
    assert.equal(await links.first().textContent(), '同一问题的另一条回答');
    await selector.click();
    await selector.locator('option').nth(2).hover();
    await tooltip.waitFor({ state: 'visible' });
    await page.mouse.click(20, 20);
    await tooltip.waitFor({ state: 'hidden' });
    assert.equal(await host.locator('.panel').isVisible(), false);
    await page.evaluate(() => {
      const answer = document.createElement('article');
      answer.dataset.messageAuthorRole = 'assistant';
      answer.innerHTML = ['甲', '乙', '丙'].map(chapter =>
        `<h2>${chapter}</h2><h3>${chapter}的子节</h3><p style="min-height: 950px">正文</p>`
      ).join('');
      document.querySelector('body').replaceChildren(answer);
      window.scrollTo(0, 0);
    });
    await launcher.click();
    await host.getByRole('button', { name: '展开：丙' }).click();
    assert.equal(await host.getByRole('button', { name: '丙的子节' }).isVisible(), true);
    await page.getByRole('heading', { name: '乙的子节' }).evaluate(heading => heading.scrollIntoView());
    await host.locator('[aria-current="location"]').filter({ hasText: '乙的子节' }).waitFor();
    assert.equal(await host.getByRole('button', { name: '丙的子节' }).count(), 0);
    assert.deepEqual(errors, []);
    console.log('Browser checks passed: interactions, legacy and new-shell containers, shared user/assistant turns, no-main layout, semantic markers, diagnostics, streaming and user/code exclusion.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
