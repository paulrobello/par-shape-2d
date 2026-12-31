// Run after npm run build. Both routes are rendered from the static export.
import { writeFile } from 'node:fs/promises';
import { launchBrowser, preview } from './preview.mjs';

const browser = await launchBrowser();
try {
  for (const editor of [false, true]) {
    const page = await preview(browser, { options: { viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 } });
    await page.goto('https://preview.invalid/' + (editor ? 'editor/' : ''));
    const button = name => page.getByRole('button', { name, exact: true });
    if (editor) {
      await button('Polygon').click();
      const board = page.locator('canvas');
      await board.click({ position: { x: 320, y: 240 } });
      await board.click({ position: { x: 540, y: 240 } });
      await button('Run').waitFor();
      await page.getByLabel('Name', { exact: true }).fill('Hexagon');
    } else {
      await button('Play').click();
      await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).screws.length > 10);
    }
    await page.mouse.move(4, 4);
    await page.waitForTimeout(900);
    await page.evaluate(async editor => {
      await document.fonts.ready;
      const view = document.querySelector(editor ? '.editor-workspace' : '.game-board');
      const preview = document.createElement('div');
      preview.className = 'preview';
      const copy = document.createElement('section');
      copy.innerHTML = editor
        ? '<img src="/favicon.svg" alt=""><h1><i class="share-screw" aria-hidden="true"></i>Screw<br><em>Sort</em> <small>Shape editor</small></h1><p>Draw a shape. Place screws.<br>See how it moves.</p>'
        : '<img src="/favicon.svg" alt=""><h1><i class="share-screw" aria-hidden="true"></i>Screw<br><em>Sort</em></h1><p>Match the screws.<br>Let the shapes fall.</p>';
      const product = document.createElement('div');
      product.className = editor ? 'tools' : 'puzzle';
      product.appendChild(view);
      preview.append(copy, product);
      document.body.append(preview);
      await copy.querySelector('img').decode();
    }, editor);
    await page.addStyleTag({ content: `
      .preview { position:fixed; inset:0; z-index:10000; overflow:hidden; color:#f3f8ff;
        background:radial-gradient(circle at 80% 36%,#274f6e,transparent 64%),
          radial-gradient(#355273 1.2px, transparent 1.5px) 0 0/25px 25px,#101f35; }
      .preview section { position:absolute; left:76px; top:62px; }
      .preview img { width:96px; height:96px; margin-bottom:28px; }
      .preview h1 { font-size:103px; line-height:1.01; letter-spacing:-.032em; font-weight:780; }
      .preview em { color:#64e5c5; font-style:normal; }
      .preview .share-screw { position:relative; display:inline-block; width:52px; height:52px; margin:0 12px 0 2px; border-radius:50%; vertical-align:middle; background:linear-gradient(145deg,#fff 8%,#b4c9d8 48%,#66849c); box-shadow:inset 0 2px 3px #fff,0 4px 8px #06101f99; transform:rotate(-18deg); }
      .preview .share-screw::before,.preview .share-screw::after { content:''; position:absolute; width:34px; height:8px; top:22px; left:9px; border-radius:3px; background:#263c51; }
      .preview .share-screw::after { transform:rotate(90deg); }
      .preview h1 small { display:block; margin-top:10px; color:#9fb9d5; font-size:28px; font-weight:650; letter-spacing:-.01em; }
      .preview p { font-size:33px; color:#d7e6f4; line-height:1.32; margin-top:30px; }
      .preview .puzzle,.preview .tools { position:absolute; border-radius:26px; overflow:hidden;
        border:3px solid #547392; box-shadow:0 28px 56px #0007; }
      .preview .puzzle { width:555px; top:51px; left:598px; transform:rotate(5deg); }
      .preview .tools { left:554px; top:58px; width:601px; height:520px; background:#152438; }
      .preview .editor-workspace { height:100%; }
      .preview .drawing-surface canvas { height:100% !important; width:100% !important; }
      .preview .drawing-status { display:none; }
      .preview .inspector-sidebar { display:none; }
      .preview .work-area { width:507px; flex:none; }
    ` });
    await page.waitForTimeout(300);
    const output = editor ? 'og-editor.png' : 'og-image.png';
    const png = await page.screenshot({ animations: 'disabled' });
    if (png.length >= 600_000) throw Error(output + ' exceeds 600 KB');
    await writeFile(new URL('../public/' + output, import.meta.url), png);
    console.log(output, png.length);
    await page.close();
  }
} finally {
  await browser.close();
}
