(() => {
  // Live Server only serves static files. Use the app origin for private cookies.
  if (location.protocol === 'file:' || location.port === '5500') {
    const page = location.pathname.split('/').pop();
    location.replace('http://' + (location.hostname || '127.0.0.1') + ':3000/' + page + location.hash);
    return;
  }
  const $ = id => document.getElementById(id);
  let timeout;
  function info(text) {
    clearTimeout(timeout);
    const status = $('status');
    const modal = document.querySelector('dialog[open]');
    (modal || document.querySelector('main')).append(status);
    status.textContent = text;
    timeout = setTimeout(() => { status.textContent = ''; }, 6500);
  }

  async function request(action, data = {}) {
    const response = await fetch('/api/' + action, {
      method:'POST', headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify(data), cache:'no-store'
    });
    const result = await response.json();
    if (response.status === 401 && ['mine','save','remove-tree','link','claim'].includes(action)) {
      location.reload();
    }
    if (!response.ok) throw new Error(result.error);
    return result;
  }

  async function run(btn, task) {
    btn.disabled = true;
    btn.setAttribute('aria-busy','true');
    const label = btn.textContent;
    if (!btn.classList.contains('tree')) btn.textContent = 'Biraz bekle…';
    info('');
    try {

      await task();
    } catch (error) {
      info(error instanceof TypeError || error instanceof SyntaxError ? 'Bağlantı kurulamadı. Lütfen tekrar dene.' : error.message);
    } finally {
      if (!btn.classList.contains('tree')) btn.textContent = label;
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  }

  document.querySelectorAll('.close').forEach(button => {
    button.onclick = () => button.closest('dialog').close();
  });

  const plant = $('plant');
  const fields = plant.elements;
  let design = initialDesign();
  let brush = 1;
  let shareOrigin;
  const invitation = location.hash.startsWith('#davet=');
  const accountChanges = 'BroadcastChannel' in window ? new BroadcastChannel('winter-account') : null;
  if (accountChanges) accountChanges.onmessage = () => location.reload();
  let state;

  let editingAccount;
  let registering = false;
  const panel = $('membership');


  async function session() {
    state = await request('session');
    document.dispatchEvent(new CustomEvent('member-state',{detail:state}));
    $('controller').textContent = (state.ready ? '' : 'Yerel deneme sürümü. Gerçek kişisel veri girme. ') +
      'Veri sorumlusu: ' + (state.controller || 'Henüz belirtilmedi') + '. Başvuru: ' + (state.contact || 'Henüz belirtilmedi');

  }
  function account(mode) {
    const signed = !!state.alias;
    const privacy = mode === 'gizlilik';
    registering = mode === 'uye';
    $('member-heading').textContent = privacy ? 'Gizlilik' : signed ? 'Hesabım' : registering ? 'Üye ol' : 'Giriş yap';
    $('member-intro').textContent = privacy ? 'Dilek Kasabası' : signed ? 'Rumuzun: ' + state.alias :
      state.blocked || (registering ? 'Önerilen rumuzu değiştirebilirsin. Gerçek adını kullanma. 3–24 karakter, ilk karakter harf olmalı.' :
        'Kendi dilek ağacını oluşturmak veya düzenlemek için giriş yap.');
    $('credentials').hidden = $('switch-mode').hidden = signed || privacy || !!state.blocked;
    $('manage').hidden = !signed || privacy;
    $('privacy').open = privacy;

    $('alias').value = registering ? state.suggestion : '';
    $('password').value = '';
    $('password').autocomplete = registering ? 'new-password' : 'current-password';
    $('authenticate').textContent = registering ? 'Üye ol' : 'Giriş yap';
    $('switch-mode').textContent = registering ? 'Hesabın var mı? Giriş yap' : 'İlk kez mi geldin? Üye ol';
    if (!panel.open) panel.showModal();
  }
  panel.onclose = () => {
    $('credentials').reset();
    $('erase').reset();
    $('manage').querySelector('details').open = false;
    $('member-intro').textContent = '';
  };

  function caption(title,note) {
    $('tree-title').textContent = title || 'Dilek Ağacım';
    $('tree-note').textContent = note || 'Yeni yılın ilk dileği senin olsun.';
  }
  const historyStack = [];
  function remember() {
    historyStack.push([...design.balls]);
    if (historyStack.length > 50) historyStack.shift();
    $('undo-art').disabled = false;
  }
  $('undo-art').onclick = () => {
    if (historyStack.length) design.balls = historyStack.pop();
    $('undo-art').disabled = !historyStack.length;
    draw();
  };
  const compose = giftComposer(request);
  let savedTree;
  let giftVersion = 0;
  let placing = false;
  function finishPlacement() {
    $('branch-picker').hidden = true;
    mode(false);
  }
  $('cancel-hang').onclick = finishPlacement;

  async function setBranch(gifts,gift,branch) {
    if (placing) return;
    placing = true;
    $('cancel-hang').disabled = $('unhang').disabled = $('hang').disabled = true;
    try {
      await request('hang-gift',{id:gift.id,branch});
      $('gift-letter').close();
      savedTree.hung ??= {};
      delete savedTree.hung[gift.branch];
      if (branch !== null) savedTree.hung[branch] = gift.kind;
      gift.branch = branch;
      renderGifts(gifts);
      finishPlacement();
      info(branch === null ? 'Süs indirildi. Notun hediyelerinde duruyor.' : 'Hediyen ağacına asıldı.');
    } catch (error) {
      if (!$('branch-picker').hidden) finishPlacement();
      info(error.message);
    } finally {
      placing = false;
      $('cancel-hang').disabled = $('unhang').disabled = $('hang').disabled = false;
    }
  }

  function giftActions(gift,gifts) {
    $('gift-icon').innerHTML = giftIcon(gift.kind);
    $('unhang').hidden = gift.branch == null;
    $('unhang').onclick = () => setBranch(gifts,gift,null);
    $('hang').textContent = gift.branch == null ? 'Ağaca as' : 'Yerini değiştir';
    $('hang').onclick = () => {
      if (Object.keys(savedTree.hung || {}).length >= design.balls.length)
        return info('Bütün dallarda hediye var. Önce bir hediyeyi ağaçtan indir.');
      $('gift-letter').close();
      giftVersion++;
      $('branch-picker').hidden = false;
      $('edit-tree').hidden = $('inbox').hidden = true;
      paintTree($('art'),savedTree,i => setBranch(gifts,gift,i));
      $('art').classList.add('picking');
      $('art').querySelector('button:enabled')?.focus({preventScroll:true});
      $('stage').scrollIntoView({block:'center'});
    };
  }
  function renderGifts(gifts) {
    const fresh = gifts.filter(g => !g.opened).length;
    document.dispatchEvent(new CustomEvent('gift-status',{detail:fresh > 0}));
    $('gift-count').textContent = gifts.length ? gifts.length + ' hediye · ' +
      (fresh ? fresh + ' açılmamış' : 'Hepsi açıldı') : 'Henüz hediye yok';
    const buttons = gifts.map((gift,i) => {
      const button = document.createElement('button');
      button.className = 'present' + (gift.opened ? ' opened' : '');
      const label = gift.branch != null ? 'Ağaçta' : gift.opened ? 'Açıldı' : 'Yeni';
      const name = document.createElement('bdi');
      name.className = 'sender-name';
      name.textContent = gift.sender || 'İsimsiz';
      button.setAttribute('aria-label',(i+1) + '. hediye, ' + name.textContent + ', ' + giftNames[gift.kind] + ', ' + label);
      button.innerHTML = giftIcon(gift.kind);
      button.prepend(name);
      button.append(label);
      button.onclick = async () => {
        if ($('gift-letter').open) return;
        button.disabled = true;
        try {
          const {note,sender} = await request('open-gift',{id:gift.id});
          $('gift-message').textContent = note || 'Bu hediye not özelliği eklenmeden önce bırakılmış.';
          $('gift-sender').textContent = '— ' + (sender || 'İsimsiz');
          giftActions(gift,gifts);
          $('gift-letter').showModal();
          giftVersion++;
          gift.opened = true;
          renderGifts(gifts);
        } catch (error) { info(error.message); }
        finally { button.disabled = false; }
      };
      return button;
    });
    $('gifts-left').replaceChildren(...buttons.filter((_,i) => i % 2 === 0));
    $('gifts-right').replaceChildren(...buttons.filter((_,i) => i % 2 === 1));
  }
  $('gift-letter').onclose = () => { $('gift-message').textContent = ''; $('gift-sender').textContent = ''; };
  async function refreshGifts() {
    if ($('inbox').hidden) return;
    const version = ++giftVersion;
    try {
      const {gifts} = await request('gifts');
      if (version === giftVersion) {
        savedTree.hung = Object.fromEntries(gifts.filter(g => g.branch != null).map(g => [g.branch,g.kind]));
        paintTree($('art'),savedTree);
        renderGifts(gifts);
      }
    } catch (error) { if (version === giftVersion) info(error.message); }
  }
  $('refresh-gifts').onclick = refreshGifts;
  document.addEventListener('visibilitychange',() => { if (!document.hidden) refreshGifts(); });

  function mode(editing) {
    giftVersion++;
    plant.hidden = $('decor').hidden = !editing;
    $('edit-tree').hidden = !savedTree;
    $('edit-tree').textContent = editing ? 'Düzenlemeden vazgeç' : 'Ağacımı düzenle';
    $('edit-tree').setAttribute('aria-expanded',String(editing));
    $('sharing').hidden = $('inbox').hidden = editing;
    $('remove-tree').hidden = !savedTree;
    $('studio-title').innerHTML = editing ? 'Ağaç <em>Atölyesi</em>' : 'Dilek <em>Ağacım</em>';
    if (editing) draw();
    else {
      $('stage').className = 'stage scene'+(savedTree.design?.scene ?? 0);
      paintTree($('art'),savedTree);
      caption(savedTree.title,savedTree.note);
      refreshGifts();
    }
  }
  $('edit-tree').onclick = () => {
    if (!plant.hidden) return restore(savedTree);
    mode(true);
    if (matchMedia('(max-width:780px)').matches) $('stage').scrollIntoView();
  };

  function draw() {
    $('stage').className = 'stage scene'+design.scene;
    paintTree($('art'),{style:fields.style.selectedIndex % paletteSize,design,hung:savedTree?.hung},i => {
      remember();
      design.balls[i] = design.balls[i] === brush ? 0 : brush;
    });
  }
  function link(key) {
    $('create-link').hidden = !!key;
    $('link-tools').hidden = !key;
    $('url').value = key ? shareOrigin + '/agacim.html#davet=' + key : '';
    $('local').textContent = shareOrigin.startsWith('http:') ?
      (shareOrigin === location.origin ? 'Yerel bağlantı yalnızca bu bilgisayarda çalışır.' : 'Bu bağlantı aynı Wi-Fi ağında, sunucu açıkken çalışır.') : '';
  }
  async function loadTree() {
    const result = await request('mine');
    const tree = result.tree;
    shareOrigin = result.shareOrigin;
    editingAccount = state.alias;
    $('claim').hidden = !result.legacy;
    link(tree?.share_key);
    restore(tree);
  }
  function restore(tree) {
    savedTree = tree;
    if (!tree) document.dispatchEvent(new CustomEvent('gift-status',{detail:false}));
    $('tree-owner').textContent = '@' + state.alias;
    $('tree-owner').hidden = false;
    design = tree?.design ? {...tree.design,balls:[...tree.design.balls]} : initialDesign();
    fields.title.value = tree?.title ?? '';
    fields.note.value = tree?.note ?? '';
    fields.style.selectedIndex = treeTone(tree);
    for (const name of ['lights','scene','top']) fields[name].selectedIndex = design[name];
    fields.shared.checked = tree?.shared ?? false;

    $('gate').hidden = $('enter').hidden = true;

    historyStack.length = 0;
    $('undo-art').disabled = true;
    caption(fields.title.value,fields.note.value);
    mode(!tree);
  }

  document.addEventListener('member-action',e => {
    if (invitation) location.assign('agacim.html#'+e.detail);
    else session().then(() => account(e.detail)).catch(error => info(error.message));
  });
  $('enter').onclick = async () => { if (!state) return location.reload(); account('giris'); };

  $('switch-mode').onclick = () => account(registering ? 'giris' : 'uye');
  $('credentials').onsubmit = event => {
    event.preventDefault();
    const payload = { alias:$('alias').value, password:$('password').value };
    const creating = registering;
    run(event.submitter, async () => {
      await request(creating ? 'register' : 'login',payload);
      $('password').value = '';
      await session();
      if (!state.alias) return info('Oturum açılamadı. Çerez ayarlarını kontrol et.');
      $('gate').hidden = $('enter').hidden = true;
      await loadTree();
      panel.close();
      if (creating) info('Rumuzunu kaydet: ' + state.alias);
      accountChanges?.postMessage('changed');
    });
  };
  $('go-tree').onclick = () => { panel.close(); };
  async function leave(path,body) {
    await request(path,body);
    accountChanges?.postMessage('changed');
    location.reload();
  }
  $('logout').onclick = () => run($('logout'),() => leave('logout'));
  $('erase').onsubmit = event => {
    event.preventDefault();
    run(event.submitter,() => leave('delete-account',{password:$('confirm-password').value}));
  };
  $('claim').onclick = () => {
    if (confirm('Bu tarayıcıdaki eski ağacını hesabına taşıyıp ziyarete kapatmak istiyor musun?'))
      run($('claim'),async () => { await request('claim',{account:editingAccount}); await loadTree(); });
  };
  $('remove-tree').onclick = () => {
    if (confirm('Ağacın ve notun kalıcı olarak silinsin mi?'))
      run($('remove-tree'),async () => {
        await request('remove-tree',{account:editingAccount});
        await loadTree();
        info('Ağacın silindi.');
      });
  };
  const tools = $('tools');
  ornamentNames.slice(1).forEach((name,i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',name);
    button.title = name;
    button.innerHTML = '<span class="ornament o'+(i+1)+'"></span>';
    button.setAttribute('aria-pressed',i===0);
    button.onclick = () => {
      brush = i+1;
      for (const item of tools.children) item.setAttribute('aria-pressed',item === button);
    };
    tools.append(button);
  });
  $('clear').onclick = () => { remember(); design.balls.fill(0); draw(); };
  $('shuffle').onclick = () => { remember(); design.balls = design.balls.map(() => 1+Math.floor(Math.random()*6)); draw(); };
  plant.oninput = () => caption(fields.title.value,fields.note.value);
  plant.onchange = e => {
    if (e.target.tagName !== 'SELECT') return;
    design.pastel = fields.style.selectedIndex >= paletteSize;
    for (const name of ['lights','scene','top']) design[name] = fields[name].selectedIndex;
    draw();
  };
  plant.onsubmit = event => {
    event.preventDefault();
    const data = {account:editingAccount,title:fields.title.value,note:fields.note.value,
      style:fields.style.selectedIndex % paletteSize,shared:fields.shared.checked,design};
    run($('save'),async () => {
      await request('save',data);
      await loadTree();
      info(data.shared ? 'Kaydedildi. Ağacın ormanda görünüyor.' : 'Kaydedildi. Ağacın ormanda listelenmiyor.');
      $('stage').scrollIntoView({block:'start'});
    });
  };
  for (const id of ['create-link','disable-link']) {
    $(id).onclick = () => run($(id),async () => {
      const {key} = await request('link',{account:editingAccount,enabled:id==='create-link'});
      link(key);
      info(key ? 'Bağlantın hazır.' : 'Eski bağlantı kapatıldı.');
    });
  }
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('url').value); info('Bağlantı kopyalandı.'); }
    catch { $('url').select(); info('Seçili bağlantıyı kopyalayabilirsin.'); }
  };
  $('send-link').hidden = !navigator.share;
  $('send-link').onclick = async () => {
    try { await navigator.share({title:'Dilek Ağacım',url:$('url').value}); }
    catch (error) { if (error.name !== 'AbortError') info('Bağlantıyı kopyalayarak paylaşabilirsin.'); }
  };
  document.addEventListener('session-checked',event => {
    if (!invitation && state && state.alias !== event.detail.alias) location.reload();
  });
  window.addEventListener('hashchange',() => location.reload());
  window.addEventListener('pageshow',event => {
    if (event.persisted) location.reload();
  });
  function showWorkshop() {
    $('tree-loading').hidden = true;
    $('workshop').hidden = false;
  }
  async function initialize() {
    try {
      if (invitation) {
        $('enter').hidden = true;
        $('stage').hidden = true;
        $('own').hidden = false;
        $('studio-title').textContent = 'Sana bir dilek var';
        $('gate').textContent = 'Ağaç hazırlanıyor…';
        const {tree} = await request('invite',{key:location.hash.slice(7)});
        $('stage').hidden = false;
        caption(tree.title,tree.note);
        $('stage').className = 'stage scene'+(tree.design?.scene ?? 0);
        paintTree($('art'),tree);
        $('gate').hidden = false;
        $('gate').textContent = 'Bu dilek ağacı seninle paylaşıldı.';
        $('invite-gift').hidden = false;
        $('invite-gift').onclick = () => compose({key:location.hash.slice(7)},() => {
          $('invite-gift').hidden = true;
          $('gate').textContent = 'Hediyen ve notun ağaca bırakıldı.';
        });
        return showWorkshop();
      }
      const mode = location.hash.slice(1);
      if (mode) history.replaceState(null,'',location.pathname);
      await session();
      if (state.alias) await loadTree();
      else {
        paintTree($('art'),{style:0});
        $('gate').hidden = $('enter').hidden = false;
      }
      if (!state.alias || mode === 'hesap' || mode === 'gizlilik') account(mode);
    } catch (error) {
      $('tree-loading').textContent = invitation ? error.message : 'Ağacın yüklenemedi. Lütfen tekrar dene.';
      $('tree-retry').hidden = false;
      return;
    }
    showWorkshop();
  }
  $('tree-retry').onclick = () => location.reload();
  document.addEventListener('DOMContentLoaded',initialize);
})();
