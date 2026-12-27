/* Run with: npm install --no-save playwright; npx playwright install chromium webkit;
   python3 -m http.server 8000 (from repo root); node tests/mobile-layout.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
fs.mkdirSync('layout-screenshots',{recursive:true});
const { chromium, webkit } = require('playwright');
const base = process.env.TEST_URL || 'http://127.0.0.1:8000';
const sizes = [320, 375, 390, 430, 768, 1280];
async function dimensions(page) {
  return page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    art: [...document.querySelectorAll('.feature-image,.week-art,.series-art')].filter(e=>e.getClientRects().length).map(e=>{
      const box=e.getBoundingClientRect(), img=e.querySelector('img'), r=img?.getBoundingClientRect();
      return {width:box.width,height:box.height,imgWidth:r?.width,imgHeight:r?.height,loaded:img?.complete&&img.naturalWidth>0,series:e.classList.contains('series-art'),thumb:e.classList.contains('week-art')};
    }),
    archiveHeight:document.querySelector('.series summary')?.getBoundingClientRect().height,
    buttons:[...document.querySelectorAll('.fd-actions>*')].map(e=>({text:e.textContent.trim(),w:e.clientWidth,s:e.scrollWidth}))
  }));
}
async function check(browserType) {
  const browser=await browserType.launch({headless:true,...(process.env.LOCAL_CHROMIUM&&browserType.name()==='chromium'?{executablePath:process.env.LOCAL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
  try {
    for (const width of sizes) {
      const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,hasTouch:width<660,colorScheme:'light',serviceWorkers:'block'});
      await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
      await page.goto(base+'/',{waitUntil:'domcontentloaded'});
      await page.locator('.fd-dock').waitFor();
      await page.evaluate(()=>document.fonts.ready);
      assert.ok(await page.evaluate(()=>document.fonts.check('700 24px Foundery Display')), 'publication font unavailable');
      const formURLs=['https://thefounderychurch.churchcenter.com/people/forms/1045720','https://thefounderychurch.churchcenter.com/people/forms/1012707'];
      assert.deepEqual(await page.locator('.connect-links a').evaluateAll(links=>links.map(a=>a.href)),formURLs);
      assert.ok(await page.locator('.connect-links a').evaluateAll(links=>links.every(a=>a.target==='_blank'&&a.clientHeight>=44&&a.scrollWidth<=a.clientWidth+1)), 'connect links too small or overflowing');
      await page.locator('[data-fd=more]').click();
      assert.deepEqual(await page.locator('.fd-content a[href*="churchcenter.com"]').evaluateAll(links=>links.map(a=>a.href)),formURLs);
      await page.locator('.fd-close').click();
      assert.ok(await page.locator('#home-view').isVisible());
      assert.ok(!(await page.locator('#series').isVisible()));
      assert.ok(await page.locator('#install-app').isVisible());
      if(width===390||width===1280){
        await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
        await page.screenshot({path:'layout-screenshots/'+browserType.name()+'-home-'+width+'.png'});
      }
      if(width===390){
        await page.locator('#install-app').click();
        await page.getByRole('heading',{name:'Add to home screen'}).waitFor();
        assert.equal(await page.locator('.fd-install-steps li').count(),3);
        await page.screenshot({path:'layout-screenshots/'+browserType.name()+'-install-390.png'});
        await page.locator('.fd-close').click();
        await page.locator('[data-fd=watch]').click();
        assert.ok(await page.locator('#watch-library').isVisible());
        assert.ok(!(await page.locator('#home-view').isVisible()));
        assert.equal(await page.locator('.watch-row:visible').count(),5);
        assert.equal(await page.locator('.watch-row:visible').first().getAttribute('href'),'./a-time-to-build/#watch');
        await page.screenshot({path:'layout-screenshots/'+browserType.name()+'-watch-390.png'});
      }
      await page.locator('[data-fd=series]').click();
      assert.ok(await page.locator('#series').isVisible());
      assert.ok(!(await page.locator('#home-view').isVisible()));
      await page.locator('.series summary').evaluate(el=>el.scrollIntoView());
      await page.waitForFunction(()=>{const img=document.querySelector('.series-art img');return img.complete&&img.naturalWidth>0;});
      let d=await dimensions(page);
      assert.ok(d.scrollWidth<=d.width+1,`horizontal overflow at ${width}: ${JSON.stringify(d)}`);
      assert.ok(d.archiveHeight<170,`series summary too tall: ${d.archiveHeight} at ${width}`);
      const archive=d.art.find(a=>a.series);
      assert.ok(archive.loaded&&Math.abs(archive.width/archive.height-1.6)<.05,`series artwork wrong ratio at ${width}: ${JSON.stringify(archive)}`);
      assert.ok(Math.abs(archive.height-archive.imgHeight)<2,`image stretches outside frame at ${width}`);
      await page.locator('.series summary').click();
      assert.equal(await page.locator('.weeks article:visible').count(),5);
      for (const image of await page.locator('.weeks .week-art img').all()) {await image.scrollIntoViewIfNeeded();await image.evaluate(img=>{img.loading='eager';});}
      await page.waitForFunction(()=>[...document.querySelectorAll('.weeks .week-art img')].every(img=>img.complete&&img.naturalWidth>0));
      d=await dimensions(page);
      assert.ok(d.scrollWidth<=d.width+1,`expanded archive overflows at ${width}`);
      for (const a of d.art.filter(a=>a.thumb||a.series)) assert.ok(a.height<110&&Math.abs(a.height-a.imgHeight)<2,`stretched thumbnail at ${width}: ${JSON.stringify(a)}`);
      assert.ok(d.buttons.every(b=>b.s<=b.w+2),`dock label clipped at ${width}`);
      if (width===1280) {await page.locator('.series summary').click();await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:'layout-screenshots/'+browserType.name()+'-messages-1280.png'});}
      if (width===390) {
        await page.locator('.series summary').scrollIntoViewIfNeeded();await page.screenshot({path:'layout-screenshots/'+browserType.name()+'-archive-390.png'});
        await page.locator('.series summary').click();await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:'layout-screenshots/'+browserType.name()+'-messages-390.png'});
        await page.locator('#search').fill('Wonder');
        assert.equal(await page.locator('.week:visible').count(),1);
        await page.locator('#search').fill('');
        await page.locator('.library-head h2').click(); // dismiss input focus; dock returns when not typing
        await page.locator('[data-fd=mynotes]').click();
        await page.getByRole('heading',{name:'My notebook'}).waitFor();
        await page.locator('.fd-close').click();
        await page.locator('.fd-actions a[href="#main"]').click();
        assert.ok(await page.locator('#home-view').isVisible());
        await page.goBack();
        assert.ok(await page.locator('#series').isVisible());
      }
      await page.goto(base+'/a-time-to-build/',{waitUntil:'domcontentloaded'});
      await page.locator('.fd-dock').waitFor();
      assert.equal(await page.locator('article[id^="point-"]').count(),13);
      assert.equal(await page.locator('textarea[data-note]').count(),27);
      assert.equal(await page.locator('#watch iframe').getAttribute('src'),'https://www.youtube-nocookie.com/embed/2qc929sUvnI?playsinline=1');
      assert.equal(await page.locator('#watch a[href*="youtube.com/live/"]').getAttribute('href'),'https://www.youtube.com/live/2qc929sUvnI');
      assert.equal(await page.locator('#slide-jump option').count(),39);
      assert.ok(await page.locator('.companion-actions a[href="#sermon-slides"]').count());
      if(width===390){
        const image=page.locator('#sermon-slide-image');
        // Verify all slide assets, including repeated artwork, are served locally.
        for(let slide=1;slide<=39;slide++){const response=await page.request.get(base+'/a-time-to-build/slides/'+slide+'.webp');assert.ok(response.ok(),'Slide '+slide+' missing: '+response.status());}
        await page.waitForFunction(()=>document.querySelector('#sermon-slide-image')?.naturalWidth===1920);
        await page.locator('#slide-next').click();
        await page.waitForFunction(()=>document.querySelector('#sermon-slide-image')?.complete&&document.querySelector('#sermon-slide-image')?.naturalWidth===1920&&document.querySelector('#sermon-slide-image')?.src.endsWith('/2.webp'));
        assert.equal(await page.locator('#slide-count').innerText(),'2 of 39');
        await page.locator('#slide-jump').selectOption({value:'38'});
        assert.equal(await page.locator('#slide-jump').inputValue(),'38');
        assert.equal(await image.getAttribute('src'),'slides/39.webp');
        await image.evaluate(async img=>{await img.decode();if(img.naturalWidth!==1920)throw Error('Unexpected slide dimensions '+img.naturalWidth)});
        assert.equal(await page.locator('#slide-count').innerText(),'39 of 39');
        assert.ok(await page.locator('#slide-next').isDisabled());
        await page.locator('#slide-prev').click();
        assert.equal(await page.locator('#slide-count').innerText(),'38 of 39');
        await page.locator('#slide-gallery summary').click();
        assert.equal(await page.locator('#slide-thumbs button').count(),39);
        await page.locator('#slide-thumbs button').first().click();
        assert.equal(await page.locator('#slide-count').innerText(),'1 of 39');
        await page.locator('#slide-gallery summary').click();
      }
      await page.locator('[data-fd=more]').click();
      assert.deepEqual(await page.locator('.fd-content a[href*="churchcenter.com"]').evaluateAll(links=>links.map(a=>a.href)),formURLs);
      await page.locator('.fd-close').click();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),`sermon guide overflow at ${width}`);
      if(width===390){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'layout-screenshots/'+browserType.name()+'-sermon-390.png'});await page.locator('#point-1').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await page.screenshot({path:'layout-screenshots/'+browserType.name()+'-point-390.png'});}
      await page.close();
      console.log(`PASS ${browserType.name()} ${width}px`);
    }
  } finally {await browser.close();}
}
(async()=>{await check(chromium);if(!process.env.LOCAL_CHROMIUM)await check(webkit);})().catch(e=>{console.error(e);process.exit(1);});
