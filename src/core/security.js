const Security = (() => {
  let config, locked = false, pending, lastActivity = Date.now(), timer, installed = false;
  let failures = 0, retryAt = 0, checking = false;
  const encode = text => new TextEncoder().encode(text);
  const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
  const bytes = text => Uint8Array.from(text.match(/../g) || [], value => parseInt(value,16));
  async function key(password, salt) {
    const material = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2', salt:encode(salt), iterations:600000, hash:'SHA-256'},
      material, {name:'HMAC', hash:'SHA-256', length:256}, false, ['sign','verify']);
  }
  async function hashPassword(password, salt) {
    return 'pbkdf2-v1:' + hex(await crypto.subtle.sign('HMAC', await key(password,salt), encode('Warehouse MS password verification')));
  }
  async function verify(password, settings) {
    if (checking || Date.now() < retryAt) return false;
    checking = true;
    try {
      let valid = false;
      if (settings.hash.startsWith('pbkdf2-v1:')) {
        valid = await crypto.subtle.verify('HMAC', await key(password,settings.salt), bytes(settings.hash.slice(10)), encode('Warehouse MS password verification'));
      } else {
        // Compatibility verification only. Successful unlock upgrades the record.
        const text = settings.salt + ':' + password;
        let actual;
        if (settings.hash.startsWith('w')) {
          let legacy = 0;
          for (let i=0;i<text.length;i++) legacy = ((legacy<<5)-legacy+text.charCodeAt(i))|0;
          actual = 'w' + Math.abs(legacy).toString(16);
        } else actual = hex(await crypto.subtle.digest('SHA-256', encode(text)));
        let difference = actual.length ^ settings.hash.length;
        for (let i=0;i<Math.max(actual.length,settings.hash.length);i++) difference |= (actual.charCodeAt(i)||0) ^ (settings.hash.charCodeAt(i)||0);
        valid = difference === 0;
      }
      if (valid) { failures=0; retryAt=0; }
      else { failures++; retryAt=Date.now()+Math.min(30000,1000*2**Math.min(failures,5)); }
      return valid;
    } finally { checking=false; }
  }
  function conceal(value) {
    locked=value;
    document.body.classList.toggle('lock-active',value);
    for (const id of ['app','modal-overlay','print-slip-container']) {
      const element=document.getElementById(id);
      if(element) {element.inert=value; element.setAttribute('aria-hidden',String(value));}
    }
  }
  async function lockNow(startup=false) {
    if (pending) return pending;
    config=await DB.getAppLockSettings();
    if (pending) return pending;
    if (!config.enabled || !config.hash) {
      if (!startup) {App.navigate('master-settings'); App.showToast('Set a password to enable locking.', 'warning');}
      return;
    }
    conceal(true);
    const overlay=document.getElementById('lock-overlay');
    overlay.replaceChildren();
    const card=document.createElement('div'); card.className='lock-screen-card';
    const title=document.createElement('h2'); title.textContent='Warehouse MS is locked';
    const input=document.createElement('input'); input.type='password'; input.id='lock-input'; input.autocomplete='current-password';
    input.setAttribute('aria-label','Password');
    const status=document.createElement('p'); status.setAttribute('role','status');
    const button=document.createElement('button'); button.id='lock-submit'; button.textContent='Unlock'; button.className='btn btn-primary';
    card.append(title,input,status,button); overlay.append(card); overlay.classList.add('show'); input.focus();
    pending=new Promise(resolve=>{
      const attempt=async()=>{
        if(button.disabled) return;
        button.disabled=true;
        try {
          const password=input.value; input.value='';
          if (!await verify(password,config)) {status.textContent='Unable to unlock. Check the password and wait a few seconds before retrying.'; return;}
          if (!config.hash.startsWith('pbkdf2-v1:')) {
            config={...config,salt:App.randomHex(16)};
            config.hash=await hashPassword(password,config.salt);
            await DB.saveAppLockSettings(config);
          }
          overlay.classList.remove('show'); overlay.replaceChildren(); conceal(false);
          pending=null; lastActivity=Date.now(); resolve();
        } catch { status.textContent='Unlock unavailable. Keep the app open and retry.'; }
        finally {button.disabled=false;}
      };
      button.onclick=attempt;
      input.onkeydown=event=>{if(event.key==='Enter') attempt();};
    });
    return pending;
  }
  function check(activity=false) {
    if(locked || !config?.enabled) return;
    if(Date.now()-lastActivity >= (config.idle_minutes || 10)*60000) {void lockNow(); return;}
    if(activity) lastActivity=Date.now();
  }
  async function refresh() {
    config=await DB.getAppLockSettings(); lastActivity=Date.now();
    clearInterval(timer); timer=setInterval(()=>check(),1000);
    if(installed) return;
    installed=true;
    for(const event of ['pointerdown','mousemove','keydown','wheel','touchstart']) document.addEventListener(event,()=>check(true),{capture:true,passive:true});
    window.addEventListener('focus',()=>check());
    document.addEventListener('visibilitychange',()=>check());
  }
  async function authorize() {
    const settings=await DB.getAppLockSettings();
    if(!settings.enabled) return true;
    const password=document.getElementById('ms-lock-current').value;
    document.getElementById('ms-lock-current').value='';
    if(!await verify(password,settings)) {App.showToast('Current password required. Wait a few seconds before retrying.', 'error'); return false;}
    return true;
  }
  return {hashPassword,verify,lockNow,refresh,authorize,get locked(){return locked;}};
})();
