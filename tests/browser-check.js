// Optional local Chromium smoke test. Uses a disposable profile and a fresh app process.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { applicant } = require('./fixture');

async function run() {
  const profile = await mkdtemp(path.join(tmpdir(), 'internconnect-browser-'));
  const server = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: '0' },
    windowsHide: true,
  });
  let browser;
  try {
    const address = String((await once(server.stdout, 'data'))[0]).match(
      /http:\/\/127\.0\.0\.1:\d+/,
    )[0];
    const executable =
      process.env.CHROME_PATH ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe';
    browser = spawn(
      executable,
      [
        '--headless',
        '--disable-gpu',
        '--disable-background-networking',
        '--disable-extensions',
        '--remote-debugging-pipe',
        '--user-data-dir=' + profile,
        'about:blank',
      ],
      {
        stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
        windowsHide: true,
      },
    );
    await once(browser, 'spawn');
    const errors = [];
    let buffer = '',
      id = 0;
    const pending = new Map();
    browser.stdio[4].setEncoding('utf8');
    browser.stdio[4].on('data', (chunk) => {
      buffer += chunk;
      for (let end; (end = buffer.indexOf('\0')) !== -1; ) {
        const message = JSON.parse(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
        if (message.method === 'Runtime.exceptionThrown' ||
            (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') ||
            (message.method === 'Log.entryAdded' && message.params.entry.level === 'error' && message.params.entry.source !== 'network')) {
            errors.push(message.params);
          }
          pending.get(message.id)?.(message);
      }
    });
    function send(method, params = {}, sessionId) {
      const key = ++id;
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pending.delete(key);
          reject(new Error('Timed out: ' + method));
        }, 20000);
        pending.set(key, (msg) => {
          clearTimeout(timeout);
          pending.delete(key);
          msg.error
            ? reject(new Error(msg.error.message))
            : resolve(msg.result);
        });
        browser.stdio[3].write(
          JSON.stringify({ id: key, method, params, sessionId }) + '\0',
        );
      });
    }
    const { targetId } = await send('Target.createTarget', {
      url: 'about:blank',
    });
    const { sessionId } = await send('Target.attachToTarget', {
      targetId,
      flatten: true,
    });
    const command = (method, params) => send(method, params, sessionId);
    async function read(expression) {
      const data = await command('Runtime.evaluate', {
        expression,
        returnByValue: true,
      });
      if (data.exceptionDetails)
        throw new Error(
          data.exceptionDetails.exception?.description ||
            data.exceptionDetails.text,
        );
      return data.result.value;
    }
    async function until(expression) {
      for (let attempt = 0; attempt < 80; attempt++) {
        if (await read(expression)) return;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error('Expected browser state: ' + expression);
    }
    await command('Runtime.enable');
    await command('Log.enable');
    async function visit(route) {
      await command('Page.navigate', {url:address + route});
      await until("document.readyState === 'complete' && location.pathname === " + JSON.stringify(route.split('?')[0]));
    }
    async function fitPages() {
      for (const width of [320,375,425,576,768,992,1200,1440,1920]) {
        await command('Emulation.setDeviceMetricsOverride', {width,height:width >= 992 ? 800 : 850,deviceScaleFactor:1,mobile:false});
        assert.ok(await read('document.documentElement.scrollWidth <= innerWidth'), 'Overflow at '+width+'px on '+await read('location.pathname'));
      }
    }
    await visit('/');
    await fitPages();
    await command('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:1,mobile:false});
    await read("document.querySelector('.navbar-toggler').click()");
    await until("document.querySelector('#menu').classList.contains('show')");
    await read("document.querySelector('.accordion-button').click()");
    await until("document.querySelector('#faq-0').classList.contains('show')");
    const links = await read("Array.from(document.links, a=>a.href)");
    for (const link of new Set(links)) {
      const url = new URL(link);
      const response = await fetch(url);
      assert.equal(response.status,200,url.href);
      if(url.hash) assert.ok((await response.text()).includes('id="'+url.hash.slice(1)+'"'),url.href);
    }
    assert.equal(await read("getComputedStyle(document.querySelector('.intro')).animationName"),'slide-up');
    assert.ok(await read("getComputedStyle(document.querySelector('.tile')).transitionDuration.includes('0.2s')"));
    await command('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-color-scheme',value:'light'}]});
    assert.equal(await read("getComputedStyle(document.querySelector('.intro')).animationName"),'none');
    await visit('/registrations');
    await read("document.querySelector('.dash-body button').click()");
    await until("document.querySelector('#sidebar').classList.contains('show')");
    await read("document.querySelector('#sidebar .btn-close').click()");
    await until("!document.querySelector('#sidebar').classList.contains('show')");
    await fitPages();
    await visit('/register?domain=Cloud%20Computing');
    assert.equal(await read("document.querySelector('#domain').value"),'Cloud Computing');
    await fitPages();
    await visit('/register');
    await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',windowsVirtualKeyCode:9});
    await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',windowsVirtualKeyCode:9});
    assert.equal(await read('document.activeElement.textContent'),'Skip to content');
    assert.equal(await read('document.documentElement.dataset.bsTheme'),'light');
    await read("document.querySelector('#theme').click()");
    const beforeReload = await read('performance.timeOrigin');
    await command('Page.reload',{ignoreCache:true});
    await until("document.readyState === 'complete' && performance.timeOrigin !== " + beforeReload);
    assert.equal(await read('document.documentElement.dataset.bsTheme'),'dark');
    console.log('PASS nine widths, navigation, accordion, offcanvas, section links, motion styles, keyboard skip link, theme persistence and domain preselection');
    await until(
      "document.readyState === 'complete' && !!document.querySelector('#registration')",
    );
    for (const width of [1280, 390]) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      assert.ok(
        await read('document.documentElement.scrollWidth <= innerWidth'),
      );
      const columns = await read(
        "getComputedStyle(document.querySelector('.layout')).gridTemplateColumns.split(' ').length",
      );
      assert.equal(columns, width === 390 ? 1 : 2);
    }
    await read("document.querySelector('[type=submit]').click()");
    assert.equal(await read('document.activeElement.id'), 'fullName');
    await read(
      "document.querySelector('#domain').selectedIndex=1;document.querySelector('#domain').dispatchEvent(new Event('change',{bubbles:true}))",
    );
    assert.ok(
      await read(
        "!document.querySelector('[data-key=focus]').hidden && document.querySelector('progress').value > 0",
      ),
    );
    await read("document.querySelector('#theme').click()");
    assert.ok(
      await read("document.documentElement.hasAttribute('data-theme')"),
    );
    console.log(
      'PASS desktop and mobile layout, invalid focus, conditional focus field, progress and theme',
    );
    await read("window.confirm=()=>true;document.querySelector('[type=reset]').click()");
    await command('Emulation.setScriptExecutionDisabled', { value: true });
    await command('Page.reload', { ignoreCache: true });
    await until(
      "document.readyState === 'complete' && document.querySelector('#completion')?.hidden && document.querySelector('#domain')?.selectedIndex === 0",
    );
    await read("document.querySelector('[type=submit]').click()");
    await until("!!document.querySelector('.alert')");
    const fill =
      'const data=' +
      JSON.stringify(applicant) +
      ';' +
      "for(const el of document.querySelectorAll('form [name]')){const v=data[el.name]; if(v===undefined)continue;" +
      "if(['radio','checkbox'].includes(el.type))el.checked=[].concat(v).includes(el.value);else el.value=v;} document.querySelector('[type=submit]').click()";
    await read(fill);
    await until(
      "location.pathname.startsWith('/success/') && document.querySelector('h1')?.textContent.includes('Alex Morgan')",
    );
    await fitPages();
    await command('Emulation.setScriptExecutionDisabled',{value:false});
    await visit('/registrations');
    await fitPages();
    await command('Emulation.setDeviceMetricsOverride',{width:320,height:540,deviceScaleFactor:1,mobile:false});
    assert.ok(await read("document.querySelector('.table-responsive').scrollWidth > document.querySelector('.table-responsive').clientWidth"));
    assert.equal(await read("document.querySelectorAll('.chart-row b')[1].textContent"),'1');
    await visit('/register');
    const fillStep = async (index,values) => {
      await read(`(()=>{const data=${JSON.stringify(values)};
        for(const el of document.querySelectorAll('#section-${index} [name]')){
          if(el.disabled || !(el.name in data)) continue;
          if(['radio','checkbox'].includes(el.type)) el.checked=[].concat(data[el.name]).includes(el.value);
          else el.value=data[el.name];
          el.dispatchEvent(new Event('input',{bubbles:true}));
        }})()`);
    };
    const profileData={...applicant,email:'second@example.com',fullName:'Zoe Example',displayName:'Zoe'};
    const click=selector=>read('document.querySelector('+JSON.stringify(selector)+').click()');
    const value=selector=>read('document.querySelector('+JSON.stringify(selector)+').textContent');
    for(const route of ['/features','/about','/registration','/dashboard','/']) {
      await visit(route); const origin=await read('performance.timeOrigin');
      await command('Page.reload',{ignoreCache:true});
      await until("document.readyState==='complete' && performance.timeOrigin!=="+origin);
      assert.equal(await read('location.pathname'),route); await fitPages();
    }
    await visit('/register');
    await fillStep(0,profileData);
    assert.match(await value('#preview'),/Zoe/);
    await read("window.confirm=()=>false"); await click('a[href="/dashboard"]');
    assert.equal(await read('location.pathname'),'/register');
    const originTime=await read('performance.timeOrigin');
    await read("window.confirm=()=>true"); await click('a[href="/dashboard"]');
    await until("location.pathname==='/dashboard'"); await read("history.back()");
    await until("location.pathname==='/register' && document.querySelector('#fullName')?.value==='Zoe Example'");
    await read("history.forward()"); await until("document.querySelector('#filters') && location.pathname==='/dashboard'");
    await read("history.back()"); await until("document.querySelector('#fullName')?.value==='Zoe Example'");
    assert.equal(await read('performance.timeOrigin'),originTime);
    await click('#next'); await fillStep(1,profileData); await click('#next');
    await read("domain.value='Cloud Computing';domain.dispatchEvent(new Event('input',{bubbles:true}))");
    assert.ok(await read("!document.querySelector('[data-key=cloudPlatform]').hidden"));
    await fillStep(2,profileData);
    assert.ok(await read("document.querySelector('[data-key=cloudPlatform]').hidden"));
    assert.match(await value('#skillCount'),/2 selected/);
    await read("skillSearch.value='type';skillSearch.dispatchEvent(new Event('input',{bubbles:true}));skillSearch.focus()");
    await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',windowsVirtualKeyCode:9});
    await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',windowsVirtualKeyCode:9});
    assert.ok(await read("document.activeElement.matches('[data-remove]')"));
    assert.ok(await read("document.querySelector('[name=skills][value=CSS]').closest('label').hidden"));
    await read("skillSearch.value='';skillSearch.dispatchEvent(new Event('input',{bubbles:true}))");
    await click('[data-remove=CSS]'); assert.match(await value('#skillCount'),/1 selected/);
    await click('input[name=skills][value=CSS]');
    assert.match(await value('#chars'),new RegExp(String(applicant.motivation.length)));
    await click('#next'); assert.match(await value('#review'),/Zoe Example/);
    await click('[data-edit="1"]'); assert.ok(await read("!document.querySelector('#section-1').hidden"));
    await click('#previous'); await click('#next'); await click('#next'); await click('#next');
    await fillStep(3,{...profileData,password:'weak',confirmation:'different'});
    assert.equal(await value('#strengthLabel'),'Weak'); assert.match(await value('#confirmation-error'),/match/);
    await fillStep(3,profileData); assert.equal(await value('#strengthLabel'),'Strong');
    assert.ok(await read("Array.from(document.querySelectorAll('#checklist li')).every(el=>el.textContent.startsWith(String.fromCharCode(10003)))"));
    await click('.visibility'); assert.equal(await read("document.querySelector('#password').type"),'text');
    await click('.visibility'); assert.equal(await read("document.querySelector('#password').type"),'password');
    assert.equal(await value('#percent'),'100%');
    await click('[type=submit]'); await until("location.pathname.startsWith('/success/') && document.querySelector('.success')");
    await click('a[href="/dashboard"].primary'); await until("!!document.querySelector('#filters')");
    const filter=(name,v)=>read(`(()=>{const el=document.querySelector('#filters [name=${name}]');el.value=${JSON.stringify(v)};el.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    assert.match(await value('#matchCount'),/2 of 2/);
    await filter('size','1'); await filter('sort','name'); await filter('order','asc');
    assert.match(await value('tbody'),/Alex Morgan/);await click('#nextPage');assert.match(await value('tbody'),/Zoe Example/);
    await filter('order','desc');assert.match(await value('tbody'),/Zoe Example/);
    await filter('search','IC-00001');assert.match(await value('#matchCount'),/1 of 2/);
    await filter('experience','Advanced');assert.ok(await read("!document.querySelector('#noMatches').hidden"));
    await click('#filters [type=reset]');await filter('domain','Cloud Computing');assert.match(await value('#matchCount'),/0 of 2/);
    await click('#filters [type=reset]'); await filter('status','Registered'); assert.match(await value('#filteredDomains'),/Frontend Development2/);
    console.log('PASS wizard steps, review editing, preview, conditional fields, skills, password feedback, draft protection, history navigation and dashboard controls');
    assert.deepEqual(errors,[]);
    console.log('PASS receipt and populated dashboard widths, scrollable table, chart and console checks');
    console.log('PASS JavaScript-disabled invalid and valid HTML submissions');
  } finally {
    for (const child of [browser, server])
      if (child?.pid && child.exitCode === null && !child.signalCode) {
        const closed = once(child, 'exit');
        child.kill();
        await closed;
      }
    await rm(profile, {
      recursive: true,
      force: true,
      maxRetries: 4,
      retryDelay: 150,
    });
  }
}
run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
