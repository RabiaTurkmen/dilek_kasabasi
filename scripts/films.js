(() => {
  const films = [
    ['theholiday', 'The Holiday', 'Iris ve Amanda, Noel tatili için evlerini takas eder. Biri karlı bir İngiliz köyünde, diğeri güneşli Los Angeles’ta aşka yeniden şans verir.'],
    ['abouttime', 'About Time', 'Tim, geçmişe dönebildiğini öğrenince Mary’yle ilk buluşmasını kusursuz kılmaya çalışır. Zamanla sıradan bir günün bile ne kadar kıymetli olduğunu fark eder.'],
    ['13going30', '13 Going on 30', 'Jenna, on üçüncü yaş gününde otuz yaşında olmayı diler. Ertesi sabah hayalindeki hayatın içinde uyanır ama en yakın arkadaşı Matt ortalarda yoktur.'],
    ['10things', '10 Things I Hate About You', 'Bianca’nın biriyle çıkabilmesi için önce ablası Kat’in bir randevuya evet demesi gerekir. İşte tam burada okulun asi çocuğu Patrick devreye girer.'],
    ['letterstojuliet', 'Letters to Juliet', 'Verona’da bir duvarın ardına saklanmış eski bir mektup bulan Sophie, elli yıl önce yarım kalan bir aşkın izini İtalya yollarında sürer.'],
    ['theprososal', 'The Proposal', 'Margaret, sınır dışı edilmemek için asistanı Andrew’la nişanlandığını söyler. İkili, bu küçük yalanı sürdürmek için Alaska’da bir aile buluşmasına katılır.'],
    ['flipped', 'Flipped', 'Juli, yeni komşusu Bryce’a ilk görüşte tutulur. Bryce ise ondan kaçmanın yollarını arar. Aynı çocukluk anılarını bu kez iki taraftan dinliyoruz.'],
    ['thenotebook', 'The Notebook', 'Bir huzurevinde yaşlı bir adam, defterinden bir yaz aşkını okur. Sayfalar çevrildikçe Noah ve Allie’nin birlikte geçirdiği o yaza döneriz.'],
    ['howtolose', 'How to Lose a Guy in 10 Days', 'Andie, yazısı için bir erkeği on günde kendinden soğutmaya çalışır. Seçtiği Ben ise aynı sürede onu kendine âşık edeceğine bahse girmiştir.'],
    ['theprincess', 'The Princess Diaries', 'Kalabalıkta fark edilmemeyi tercih eden Mia, bir gün küçük bir ülkenin tahtına vâris olduğunu öğrenir. Büyükannesinin prenseslik dersleri başlar.'],
    ['27dresses', '27 Dresses', 'Dolabında tam 27 nedime elbisesi biriktiren Jane, kız kardeşiyle gönlünü kaptırdığı adamın düğününü planlamak zorunda kalır.'],
    ['50firstdates', '50 First Dates', 'Lucy her sabah bir önceki günü unutuyor. Henry ise Hawaii’de tanıştığı bu kadına her gün yeniden merhaba demenin başka bir yolunu buluyor.'],
    ['clueless', 'Clueless', 'Beverly Hills’te yaşayan Cher, iki öğretmenini bir araya getirince çöpçatanlığa merak sarar. Kendi kalbini okumaksa sandığından zor çıkar.'],
    ['cindirella', 'A Cinderella Story', 'Sam, internette yazıştığı gizemli arkadaşıyla maskeli baloda buluşur. Gece yarısı geride bıraktığı tek ipucu bir cep telefonudur.'],
    ['shestheman', 'She’s the Man', 'Futbol takımı kapanınca Viola, ikiz kardeşinin yerine geçip erkek takımına katılır. Oda arkadaşı Duke’a gönlünü kaptırınca işler karışır.'],
    ['thevow', 'The Vow', 'Bir kazanın ardından Paige, eşi Leo’yla geçirdiği yılları hatırlamaz. Leo, birlikte kurdukları hayatı ona en başından anlatmaya başlar.'],
    ['shopaholic', 'Confessions of a Shopaholic', 'Rebecca’nın gözü bir vitrindeki yeşil atkıda, aklıysa biriken borçlarında. Tam da bu sırada bir finans dergisinde okurlarına para biriktirmeyi anlatmaya başlar.'],
    ['voicemailsforisabelle', 'Voicemails for Isabelle', 'Jill, kız kardeşi Isabelle’i kaybettikten sonra da ona gününü anlatmaktan vazgeçemez. Komik anılarını ve sırlarını sesli mesajlara sığdırır. Oysa artık hattın diğer ucunda Austin’de yaşayan bir yabancı vardır.'],
    ['nottinghill', 'Notting Hill', 'Londra’da küçük bir seyahat kitabevi işleten William’ın kapısından bir gün film yıldızı Anna Scott girer. Dökülen bir bardak portakal suyu yollarını yeniden kesiştirince ikili, kameraların uzağında birbirini tanımaya başlar.'],
    ['whileyouweresleeping', 'While You Were Sleeping', 'Noel sabahı Lucy, hayatını kurtardığı Peter’ın nişanlısı sanılır. Bir anda kendini kalabalık bir aile sofrasında bulan Lucy’nin kalbi, Peter’ın kardeşi Jack için çarpmaya başlar.']
  ];
  const list = document.querySelector('#film-list');
  const detail = document.querySelector('#film-detail');
  const prev = document.querySelector('#film-prev');
  const next = document.querySelector('#film-next');
  let selected = -1;

  function show(index) {
    selected = index;
    const [id, name, story] = films[index];
    detail.querySelector('img').src = 'assets/film-' + id + '.webp';
    detail.querySelector('h3').textContent = name;
    detail.querySelector('p').textContent = story;
    if (!detail.open) detail.showModal();
    detail.scrollTop = 0;
  }

  list.innerHTML = films.map(([id, name, story]) => `
    <li>
      <button aria-label="${name} afişini büyüt" aria-haspopup="dialog">
        <img loading="lazy" src="assets/film-${id}.webp" alt="${name}">
      </button>
      <h3 lang="en">${name}</h3>
      <p>${story}</p>
    </li>`).join('');
  Array.from(list.children).forEach((card, index) => {
    card.querySelector('button').onclick = () => show(index);
  });

  function pick() {
    const index = Math.floor(Math.random() * (films.length - (selected < 0 ? 0 : 1)));
    show(selected >= 0 && index >= selected ? index + 1 : index);
  }
  document.querySelector('#film-pick').onclick = pick;
  document.querySelector('#film-again').onclick = pick;
  if (!prev || !next) return;

  function updateArrows() {
    prev.disabled = list.scrollLeft < 2;
    next.disabled = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
  }
  function move(direction) {
    const step = list.children[1].offsetLeft - list.children[0].offsetLeft;
    const count = Math.max(1, Math.round(list.clientWidth / step));
    list.scrollBy({left:direction * count * step});
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  list.addEventListener('scroll', updateArrows);
  window.addEventListener('resize', updateArrows);
  updateArrows();
})();
