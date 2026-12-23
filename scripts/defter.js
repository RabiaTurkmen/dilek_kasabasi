(() => {
  const list = document.getElementById('wishes');
  const savePDF = document.getElementById('export');
  const undo = document.getElementById('undo');
  const notice = document.getElementById('notice');
  const key = 'dilek-kasabasi:wishes:v1';
  const warning = 'Tarayıcıya kaydedilemedi. Sayfadan ayrılmadan PDF olarak sakla.';
  let removed;
  let wishes = [];
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) wishes = saved.filter(item => typeof item === 'string');
  } catch {
    notice.textContent = warning;
  }

  function resize(field) {
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
  }

  const actions = document.getElementById('pdf-actions');
  const share = document.getElementById('pdf-share');
  const openPDF = document.getElementById('pdf-open');
  const download = document.getElementById('pdf-download');
  const prepare = document.getElementById('pdf-prepare');
  const info = document.getElementById('pdf-info');
  const preview = document.getElementById('pdf-preview');
  const view = document.getElementById('pdf-view');
  const canvas = view.querySelector('canvas');
  const controls = document.getElementById('pdf-pages');
  const back = document.getElementById('pdf-back');
  const nextPage = document.getElementById('pdf-next');
  const chrome = /Chrome\/|CriOS\/|GSA\//.test(navigator.userAgent);
  let pages = [];
  let pageIndex = 0;
  let pdfURL;
  let revision = 0;

  async function showPage(index) {
    const image = pages[index];
    if (!image) return;
    pageIndex = index;
    try {
      const bitmap = await createImageBitmap(image);
      if (pages[pageIndex] !== image) {
        bitmap.close();
        return;
      }
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap, 0, 0);
      bitmap.close();
      controls.hidden = pages.length === 1;
      back.disabled = index === 0;
      nextPage.disabled = index === pages.length - 1;
      controls.querySelector('span').textContent = (index + 1) + ' / ' + pages.length;
      view.hidden = false;
      preview.textContent = 'Kapat';
      if (index === 0) actions.scrollIntoView({block:'start'});
    } catch {
      notice.textContent = 'Önizleme açılamadı. PDF dosyasını indirebilirsin.';
    }
  }
  back.onclick = () => showPage(pageIndex - 1);
  nextPage.onclick = () => showPage(pageIndex + 1);
  preview.onclick = () => {
    if (view.hidden) return showPage(0);
    view.hidden = true;
    preview.textContent = 'Önizle';
  };

  let expiry;
  const explanation = 'Bağlantı oluşturursan sayfalar 2 dakika boyunca sunucu belleğinde tutulur. Veritabanına kaydedilmez.';
  prepare.onclick = async () => {
    const current = revision;
    const base = location.port === '5500' ? 'http://' + location.hostname + ':3000' : location.origin;
    prepare.disabled = true;
    info.textContent = 'İndirme bağlantısı hazırlanıyor…';
    const form = new FormData();
    pages.forEach(page => form.append('page', page, 'page.jpg'));
    try {
      const response = await fetch(base + '/defter-pdf', {
        method:'POST', body:form, credentials:'omit', redirect:'error', signal:AbortSignal.timeout(30000)
      });
      if (revision !== current) return;
      if (!response.ok) {
        info.textContent = response.status === 413 ? 'Dosya 16 MB sınırını aşıyor. Daha az dilekle tekrar dene.'
          : response.status === 429 ? 'Sunucu şu anda dolu. İki dakika sonra tekrar dene.'
          : 'PDF bağlantısı oluşturulamadı (' + response.status + '). Sunucunun güncel olduğunu kontrol et.';
        return;
      }
      const {path} = await response.json();
      if (revision !== current) return;
      download.href = base + path;
      download.hidden = false;
      prepare.hidden = true;
      info.textContent = 'PDF’yi indir düğmesine dokun. Bağlantı 2 dakika geçerli.';
      expiry = setTimeout(() => {
        download.removeAttribute('href');
        download.hidden = true;
        prepare.hidden = false;
        info.textContent = 'Bağlantının süresi doldu. ' + explanation;
      }, 115000);
    } catch {
      if (revision === current) info.textContent = 'PDF sunucusuna ulaşılamadı. Bağlantını kontrol edip tekrar dene.';
    } finally {
      if (revision === current) prepare.disabled = false;
    }
  };

  function sync() {
    revision++;
    if (!actions.hidden) {
      if (pdfURL) URL.revokeObjectURL(pdfURL);
      openPDF.removeAttribute('href');
      download.removeAttribute('href');
      clearTimeout(expiry);
      info.hidden = true;
      prepare.disabled = false;
      pages = [];
      canvas.width = canvas.height = 0;
      view.hidden = true;
      preview.textContent = 'Önizle';
      pdfURL = null;
      share.onclick = null;
      actions.hidden = true;
      savePDF.hidden = false;
    }
    const entries = [...list.querySelectorAll('textarea')].map(field => field.value.trim()).filter(Boolean);
    savePDF.disabled = entries.length === 0;
    try {
      localStorage.setItem(key, JSON.stringify(entries));
      notice.textContent = entries.length
        ? entries.length + ' dilek yalnızca bu tarayıcıda saklanıyor.'
        : 'Dileklerin yalnızca bu tarayıcıda saklanır.';
    } catch {
      notice.textContent = warning;
    }
  }

  function numberRows() {
    [...list.children].forEach((row, i) => {
      row.querySelector('textarea').setAttribute('aria-label', (i+1) + '. dilek');
      row.querySelector('button').setAttribute('aria-label', (i+1) + '. dileği sil');
    });
  }

  function add(value = '', before = null) {
    const row = document.createElement('li');
    const field = document.createElement('textarea');
    field.rows = 1;
    field.maxLength = 500;
    field.placeholder = 'Bir dilek yaz…';
    field.value = value;
    const copy = document.createElement('div');
    copy.className = 'print-text';
    const remove = document.createElement('button');
    remove.title = 'Dileği sil';
    remove.textContent = '×';
    row.append(field, remove, copy);
    list.insertBefore(row, before);
    function update() {
      copy.textContent = field.value.trim();
      row.classList.toggle('blank', !copy.textContent);
      resize(field);
    }
    update();
    field.oninput = () => { update(); sync(); };
    field.onkeydown = event => {
      if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
      event.preventDefault();
      const next = row.nextElementSibling;
      if (next?.classList.contains('blank')) next.querySelector('textarea').focus();
      else if (field.value.trim()) add('', next).focus();
    };
    remove.onclick = () => {
      if (field.value.trim()) {
        removed = { value:field.value, index:[...list.children].indexOf(row) };
        undo.hidden = false;
      }
      const focus = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      if (focus) focus.querySelector('textarea').focus();
      else add().focus();
      numberRows();
      sync();
    };
    numberRows();
    return field;
  }

  undo.onclick = () => {
    add(removed.value, list.children[removed.index] || null).focus();
    undo.hidden = true;
    sync();
  };
  document.getElementById('add').onclick = () => add().focus();
  savePDF.onclick = async () => {
    if (!navigator.maxTouchPoints && !matchMedia('(pointer: coarse)').matches &&
        !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
      window.print();
      return;
    }
    const current = revision;
    const entries = [...list.querySelectorAll('textarea')].map(field => field.value.trim()).filter(Boolean);
    savePDF.disabled = true;
    notice.textContent = 'PDF hazırlanıyor…';
    try {
      const {pdf, images} = await createWishPDF(entries);
      if (revision !== current) return;
      openPDF.hidden = chrome;
      preview.hidden = !chrome;
      prepare.hidden = info.hidden = !chrome;
      download.hidden = chrome;
      if (chrome) {
        info.textContent = explanation;
        pages = images;
      } else {
        pdfURL = URL.createObjectURL(pdf);
        openPDF.href = download.href = pdfURL;
      }
      actions.hidden = false;
      savePDF.hidden = true;
      share.hidden = true;
      notice.textContent = chrome ? 'Önizleme cihazında hazırlandı.' : 'PDF hazır. Açabilir veya telefonuna indirebilirsin.';
      if (chrome) showPage(0);
      if (!navigator.share || !navigator.canShare) return;
      const files = [new File([pdf], 'Dilek-Defterim.pdf', {type:pdf.type})];
      if (navigator.canShare({files})) {
        if (/CriOS|GSA\//.test(navigator.userAgent)) {
          share.textContent = 'Dosyalara kaydet';
          notice.textContent = 'Paylaşım menüsünden “Dosyalara Kaydet” seçeneğini seçebilirsin.';
        }
        share.hidden = false;
        share.onclick = async () => {
          try {
            await navigator.share({files});
          } catch (error) {
            if (error.name !== 'AbortError') notice.textContent = 'Paylaşım açılamadı. PDF’yi indirip paylaşabilirsin.';
          }
        };
      }
    } catch {
      if (revision === current) notice.textContent = 'PDF hazırlanamadı. Sayfayı yenileyip tekrar dene.';
    } finally {
      if (revision === current) savePDF.disabled = false;
    }
  };
  wishes.forEach(value => add(value));
  while (list.children.length < 4) add();
  savePDF.disabled = !wishes.length;
  const reflow = () => list.querySelectorAll('textarea').forEach(resize);
  window.addEventListener('resize', reflow);
  document.fonts.ready.then(reflow);
})();
