(() => {
  // Yalnızca aşağıdaki dört alanı düzenle. Yazdıkların herkese açık olacak.
  const profil = {
    adSoyad: "Rabia Türkmen",
    unvan: "Bilgisayar Mühendisi",
    tanitim: "Dilek Kasabası’na uğradığın için teşekkür ederim. Umarım burada kendine ayırdığın birkaç dakika içini ısıtmıştır.",
    linkedin: "https://www.linkedin.com/in/rabia-turkmennn/" // https://www.linkedin.com/in/kullanici-adi/
  };

  const kart = document.createElement('dialog');
  kart.id = 'iletisim';
  kart.setAttribute('aria-labelledby','iletisim-baslik');
  kart.innerHTML = `
    <form method="dialog"><button aria-label="Kapat" autofocus>×</button></form>
    <div class="kart-manzara" aria-hidden="true"></div>
    <div class="kart-muhur" aria-hidden="true"><img src="assets/tree.svg" alt=""></div>
    <div class="kart-metin">
      <div class="kart-etiket">✦ &nbsp; İLETİŞİM &nbsp; ✦</div>
      <h2 id="iletisim-baslik">Kasabadan <em>merhaba!</em></h2>
      <div class="kart-unvan"></div>
      <p></p>
      <a class="kart-link" aria-disabled="true">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <circle cx="4" cy="4" r="2.4"/><path d="M2 8h4v14H2zm7 0h4v2c1-1.6 2.6-2.4 4.5-2.4 3.6 0 4.7 2.5 4.7 6.3V22H18v-7.5c0-2-.5-3.1-2.3-3.1-1.7 0-2.5 1.2-2.5 3.1V22H9z"/>
        </svg>
        <span>LinkedIn · Yakında</span>
      </a>
    </div>`;
  if (profil.adSoyad.trim()) kart.querySelector('h2').textContent = profil.adSoyad.trim();
  kart.querySelector('.kart-unvan').textContent = profil.unvan.trim();
  kart.querySelector('p').textContent = profil.tanitim.trim();
  const link = kart.querySelector('a');
  if (profil.linkedin.trim()) {
    try {
      const url = new URL(profil.linkedin.trim());
      if (url.protocol !== 'https:' || !/^(www\.|tr\.)?linkedin\.com$/.test(url.hostname) ||
          !/^\/in\/[^/]+\/?$/.test(url.pathname) || url.username || url.password || url.port) throw Error();
      link.href = url.origin + url.pathname;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.removeAttribute('aria-disabled');
      link.querySelector('span').textContent = 'LinkedIn’de bağlan ↗';
    } catch {
      console.warn('LinkedIn profil adresini kontrol et. Örnek: https://www.linkedin.com/in/kullanici-adi/');
    }
  }
  document.body.append(kart);
  document.querySelector('[aria-controls="iletisim"]').onclick = () => kart.showModal();
  kart.onclick = event => {
    if (event.target !== kart) return;
    const rect = kart.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) kart.close();
  };
})();
