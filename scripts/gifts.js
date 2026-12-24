const giftNames = ['Kırmızı kar tanesi','Yeşil çam','Altın yıldız','Lavanta kalp',
  'Altın çan','Baston şeker','Yılbaşı çorabı','Zencefilli kurabiye','Kardan adam','Kadife kurdele','Kutup yıldızı','Kristal kar tanesi'];

const giftShapes = [
  // Bell
  `<circle cx="32" cy="55" r="6" fill="#93522a"/>
   <path fill="#cc862a" d="M9 52Q17 45 17 33C17 10 47 10 47 33Q47 45 55 52Z"/>
   <path fill="#ffd777" d="M15 49Q22 41 21 30Q23 19 33 19Q26 27 30 49Z"/>
   <rect x="7" y="48" width="50" height="6" rx="3" fill="#ffcf69" stroke="#bd7226"/>
   <path fill="#b33b3a" d="M32 13Q8 -1 17 22L32 17Q56 31 48 9Z"/><circle cx="32" cy="15" r="5" fill="#e5634e"/>`,
  // Candy cane
  `<path d="M18 54L33 19C39 5 58 14 49 29" fill="none" stroke="#fff6dc" stroke-width="13" stroke-linecap="round"/>
   <path d="M18 54L33 19C39 5 58 14 49 29" fill="none" stroke="#c3393e" stroke-width="13" stroke-dasharray="6 6"/>
   <path d="M14 30L26 35L43 32L39 44L26 38L12 41Z" fill="#397654"/><circle cx="26" cy="36" r="5" fill="#e6b153"/>`,
  // Stocking
  `<path d="M24 14H49V43C49 51 31 60 20 60C3 60 4 40 19 39L24 36Z" fill="#ba3840"/>
   <path fill="#fff3d4" d="M17 39Q3 44 12 57L23 50ZM49 37Q38 38 40 51Q51 48 49 37"/>
   <rect x="19" y="10" width="35" height="13" rx="5" fill="#fff3d4"/>
   <path fill="#ebba65" d="M35 25L37 31L44 31L39 35L41 41L35 37L29 41L31 35L26 31L33 31Z"/>`,
  // Gingerbread
  `<path fill="#c88042" stroke="#955426" stroke-width="2" d="M24 28A12 12 0 1 1 40 28L51 25Q61 25 56 35L43 40L50 51Q51 62 41 59L32 49L23 59Q12 62 14 51L21 40L8 35Q3 25 13 25Z"/>
   <g fill="#573223"><circle cx="28" cy="16" r="1.8"/><circle cx="36" cy="16" r="1.8"/></g>
   <path d="M27 21Q32 26 37 21M16 26L13 36M48 26L51 36M16 49L25 55M48 49L39 55" fill="none" stroke="#fff1cf" stroke-width="3"/>
   <circle cx="32" cy="34" r="3" fill="#b82939"/><circle cx="32" cy="42" r="3" fill="#377151"/>`,
  // Snowman
  `<circle cx="32" cy="44" r="17" fill="#fff5df"/><circle cx="32" cy="23" r="13" fill="#fffaf1"/>
   <path fill="#294d43" d="M15 18V13H22V4H42V13H49V18Z"/>
   <path d="M19 32L45 31L46 37H42L49 49L41 51L35 38H19Z" fill="#c63b45"/>
   <g fill="#423333"><circle cx="27" cy="22" r="2"/><circle cx="37" cy="22" r="2"/><circle cx="31" cy="44" r="2"/><circle cx="31" cy="52" r="2"/></g>
   <path fill="#e17c27" d="M31 24L44 27L31 29Z"/>`,
  // Velvet ribbon
  `<path fill="#a02032" d="M27 22L9 59L21 53L27 60L32 29L41 60L46 52L58 57L37 22Z"/>
   <path fill="#cf3945" d="M32 20Q1 -5 5 24Q1 49 32 28Q63 49 59 24Q63 -5 32 20Z"/>
   <path fill="#901d2e" d="M31 25Q4 12 11 30ZM33 25Q60 12 53 30Z"/>
   <rect x="26" y="16" width="12" height="16" rx="5" fill="#edb650"/>`,
  // Star
  `<path fill="#ffda73" stroke="#c38b31" d="M32 5L40 23L60 25L45 39L50 59L32 48L14 59L19 39L4 25L24 23Z"/>
   <path fill="#db8e30" d="M32 33V5L40 23ZM32 33L60 25L45 39ZM32 33L50 59L32 48ZM32 33L14 59L19 39ZM32 33L4 25L24 23Z"/>`,
  // Snowflake
  `<g stroke="#fffaff" stroke-width="4" fill="none" stroke-linecap="round">
   ${Array.from({length:6},(_,i)=>`<path transform="rotate(${i*60} 32 34)" d="M32 8V34M24 14L32 21L40 14M23 29L32 23L41 29"/>`).join('')}</g>
   <circle cx="32" cy="34" r="6" fill="#95c9d9" stroke="#fff" stroke-width="2"/>`
];

function giftIcon(kind) {
  if (kind < 4) return `<span class="bauble bauble-${kind}" aria-hidden="true"></span>`;
  return `<svg class="bauble shaped" aria-hidden="true" viewBox="0 0 64 64">
    <ellipse cx="32" cy="9" rx="4" ry="8" stroke="#cc953c" stroke-width="2" fill="none"/>
    ${giftShapes[kind-4]}</svg>`;
}


// Shared by public forest visits and unlisted invitation links.
function giftComposer(request) {
  const modal = document.createElement('dialog');
  modal.id = 'gift-compose';
  modal.setAttribute('aria-labelledby','compose-heading');
  modal.innerHTML = `
    <button class="close" aria-label="Kapat">×</button>
    <h2 id="compose-heading">Bir hediye <em>bırak</em></h2>
    <p id="random-gift-note" hidden>
      <span aria-hidden="true">✦</span>
      <span>Hediyen ve notun Dilek Ormanı’nda <strong>rastgele seçilen bir ağaca</strong> gidecek. Gönderdikten sonra ağacın adını göreceksin.</span>
    </p>
    <form method="dialog">
      <fieldset><legend>Bir yılbaşı süsü seç</legend>
        <div class="baubles">${giftNames.map((name,i)=>`<label title="${name}">
          <input type="radio" name="kind" aria-label="${name}" value="${i}" ${i===0?'checked':''}>
          ${giftIcon(i)}</label>`).join('')}
        </div>
      </fieldset>
      <label>İsmin veya rumuzun <span>(isteğe bağlı)</span><input name="sender" maxlength="30" autocomplete="off" placeholder="İsimsiz"></label>
      <label>Hediye notun<textarea name="note" rows="3" required maxlength="180" placeholder="Yeni yılda sana…"></textarea></label>
      <small>En fazla 180 karakter. İsmini ve notunu sadece ağaç sahibi görebilir. İletişim bilgisi yazma.</small>
      <p role="status"></p>
      <button class="primary pill">Hediyemi gönder</button>
    </form>`;
  document.body.append(modal);
  const form = modal.querySelector('form');
  const status = modal.querySelector('[role=status]');
  const close = modal.querySelector('.close');
  const randomNote = modal.querySelector('#random-gift-note');
  const submit = form.querySelector('button');
  close.onclick = () => modal.close();
  modal.oncancel = e => { if (close.disabled) e.preventDefault(); };
  modal.onclose = () => { form.reset(); status.textContent = ''; };
  return (target,done) => {
    const random = target.random === true;
    randomNote.hidden = !random;
    submit.textContent = random ? 'Rastgele bir ağaca gönder' : 'Hediyemi gönder';
    if (random) modal.setAttribute('aria-describedby', randomNote.id);
    else modal.removeAttribute('aria-describedby');
    form.onsubmit = async event => {
      event.preventDefault();
      if (close.disabled) return;
      close.disabled = submit.disabled = true;
      status.textContent = 'Hediyen hazırlanıyor…';
      try {
        const result = await request('gift',{...target,sender:form.elements.sender.value.trim(),kind:Number(form.elements.kind.value),note:form.elements.note.value.trim()});
        modal.close();
        done(result);
      } catch (error) {
        status.textContent = error.message;
      } finally { close.disabled = submit.disabled = false; }
    };
    modal.showModal();
  };
}
