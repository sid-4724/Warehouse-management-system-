"""Browser regression test. Run from repository root with Python Playwright installed."""
from pathlib import Path
import mimetypes
from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(service_workers='block')
    page.add_init_script("window.securityPolicyFailures=[];document.addEventListener('securitypolicyviolation',e=>window.securityPolicyFailures.push(e.effectiveDirective))")
    def serve(route):
        file = Path(route.request.url.split('test.local/')[-1] or 'index.html')
        if file.is_file():
            route.fulfill(body=file.read_bytes(), content_type=mimetypes.guess_type(str(file))[0])
        else:
            route.abort()
    page.route('https://test.local/**', serve)
    page.goto('https://test.local/')
    page.wait_for_selector('#page-inward input')
    assert page.locator('.u-style-1e250fa8cf').first.evaluate('(element) => getComputedStyle(element).justifyContent') == 'flex-end'
    page.evaluate('''async () => {
      const check = (ok, message) => {if (!ok) throw Error(message)};
      await DB.add('parties', {name:'Original'});
      await DB.put('settings', {key:'app_lock', enabled:false, idle_minutes:7});
      const original = await DB.exportAll();
      const same = async () => {
        const current = await DB.exportAll(); delete current._exportDate;
        const expected = {...original}; delete expected._exportDate;
        check(JSON.stringify(current) === JSON.stringify(expected), 'Database changed on failure');
      };
      const invalid = {...original, parties:[{name:123}]};
      await DB.importAllReplace(invalid).then(()=>{throw Error('Accepted invalid field')},()=>{});
      await same();
      const duplicate = {...original, parties:[{party_id:1,name:'One'},{party_id:1,name:'Two'}]};
      await DB.importAllReplace(duplicate).then(()=>{throw Error('Accepted duplicate key')},()=>{});
      await same();
      const recovery = await new Promise((resolve,reject)=>{
        const request=indexedDB.open('WarehouseMS-RestoreRecovery',1);
        request.onsuccess=()=>{const db=request.result; const r=db.transaction('snapshots').objectStore('snapshots').get('before-restore');
          r.onsuccess=()=>{db.close();resolve(r.result)};r.onerror=()=>reject(r.error)};
      });
      check(recovery.parties[0].name === 'Original', 'Recovery snapshot missing');
      const replacement = {...original, parties:[{party_id:1,name:'Restored'}],
        settings:[{key:'app_lock',enabled:true,idle_minutes:1},{key:'business_info',company_name:'Business'}]};
      await DB.importAllReplace(replacement);
      check((await DB.getAll('parties'))[0].name === 'Restored', 'Restore failed');
      check((await DB.getAppLockSettings()).idle_minutes === 7, 'Security settings overwritten');
      check((await DB.getBusinessSettings()).company_name === 'Business', 'Business settings not restored');
      await DB.importAll(replacement);
      check((await DB.getAppLockSettings()).idle_minutes === 7, 'Merge changed security');
    }''')
    assert page.evaluate('''async()=>{
      const writer=(await import('./src/vendor/xlsx.mjs')).default;
      return (await makeWorkbook(await DB.exportAll(),writer).toBlob()).size;
    }''') > 100
    page.evaluate('''async()=>{
      await DB.add('commodities',{commodity_name:'Wheat'});
      await DB.add('warehousing_companies',{company_name:'Company'});
      await DB.add('godowns',{godown_name:'Store',company_id:1});
      const row={party_id:1,company_id:1,godown_id:1,commodity_id:1,date:'2026-01-01',no_of_bags:10,kanta_weight:5,vehicle_no:'<img src=x onerror=alert(1)>'};
      await DB.add('inward',{...row,gate_pass_no:'001'});
      await DB.add('outward',{...row,no_of_bags:1,outward_no:'001'});
      App.navigate('reports');
      window.print=()=>{window.printTestCount=(window.printTestCount||0)+1;document.body.dataset.printCount=String(window.printTestCount)};
    }''')
    for tab, prefix in [('inward-report','rpi'),('outward-report','rpo')]:
        page.locator('#rp-tabs [data-tab="'+tab+'"]').click()
        page.click('#'+prefix+'-generate')
        page.locator('#'+prefix+'-output table').wait_for()
        assert page.locator('#'+prefix+'-output img').count() == 0
        assert '<img src=x onerror=alert(1)>' in page.inner_text('#'+prefix+'-output')
        page.locator('#'+prefix+'-output [data-print-report]').click()
    page.evaluate("App.navigate('inward')")
    page.locator('.print-inw-btn').first.click()
    assert page.locator('#print-slip-container img').count() == 0
    # The slip reads saved business details before invoking print, so wait for
    # the asynchronous click handler rather than sampling immediately.
    page.locator('body[data-print-count="3"]').wait_for()
    page.evaluate('''async () => {
      const check=(ok,message)=>{if(!ok)throw Error(message)};
      const input=document.querySelector('#inw-gate-pass'); input.value='Unsaved entry';
      const salt=App.randomHex(16), hash=await Security.hashPassword('Testing password 123',salt);
      await DB.saveAppLockSettings({enabled:true,salt,hash,idle_minutes:1,hint:''});
      await Security.refresh();
      window.lockTest=Security.lockNow();
    }''')
    page.wait_for_selector('#lock-input')
    assert page.evaluate('document.getElementById("app").inert')
    page.fill('#lock-input','Testing password 123')
    page.click('#lock-submit')
    page.locator('#lock-overlay').wait_for(state='hidden')
    assert page.input_value('#inw-gate-pass') == 'Unsaved entry'
    page.clock.install()
    page.clock.fast_forward(61000)
    page.wait_for_selector('#lock-input')
    page.fill('#lock-input','Testing password 123')
    page.click('#lock-submit')
    page.locator('#lock-overlay').wait_for(state='hidden')
    page.evaluate('''async()=>{
      await DB.add('parties',{name:'<img src=x onerror=alert(1)>', village:'<b>Village</b>'});
      App.navigate('master-parties');
    }''')
    page.wait_for_timeout(400)
    assert page.locator('#page-master-parties img').count() == 0
    assert '<img src=x onerror=alert(1)>' in page.inner_text('#page-master-parties')
    page.evaluate("App.navigate('master-settings')")
    assert 'does not encrypt the register' in page.inner_text('#page-master-settings')
    page.fill('#ms-lock-current','wrong password')
    page.click('#ms-lock-remove')
    page.wait_for_timeout(500)
    assert page.evaluate('(async()=> (await DB.getAppLockSettings()).enabled)()')
    page.clock.fast_forward(5000)
    page.fill('#ms-lock-current','Testing password 123')
    page.fill('#ms-lock-idle-minutes','2')
    page.click('#ms-lock-timeout-save')
    page.wait_for_timeout(600)
    assert page.evaluate('(async()=> (await DB.getAppLockSettings()).idle_minutes)()') == 2
    page.fill('#ms-lock-current','Testing password 123')
    page.fill('#ms-lock-password','Replacement password 456')
    page.fill('#ms-lock-password-confirm','Replacement password 456')
    page.click('#ms-lock-save')
    page.click('#confirm-ok')
    page.wait_for_timeout(800)
    page.fill('#ms-lock-current','Replacement password 456')
    page.click('#ms-lock-remove')
    page.click('#confirm-ok')
    page.wait_for_timeout(500)
    assert not page.evaluate('(async()=> (await DB.getAppLockSettings()).enabled)()')
    page.click('#sidebar-lock-btn')
    assert not page.evaluate('Security.locked')
    page.fill('#ms-lock-password','Newly configured password')
    page.fill('#ms-lock-password-confirm','Newly configured password')
    page.fill('#ms-lock-idle-minutes','1')
    page.click('#ms-lock-save')
    page.click('#confirm-ok')
    page.wait_for_timeout(800)
    page.clock.fast_forward(61000)
    page.wait_for_selector('#lock-input')
    assert page.evaluate('window.securityPolicyFailures') == []
    browser.close()
print('PASS invalid restore, transaction rollback, recovery snapshot, valid restore and protected settings')
