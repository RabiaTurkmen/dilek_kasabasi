const features = [
  ['tree', 'Dilek Ormanı', 'Ağacını oluştur, dilersen ormana aç ve başkalarının dileklerini keşfet.'],
  ['letters', 'Yılbaşı Postanesi', 'Bir yabancıya mektup bırak ya da sana denk gelen mektubu bir kez oku.'],
  ['gifts', 'Yılbaşı Hediyeleri', 'Sevdiklerine küçük hediyeler hazırla, onları tatlı bir sürprizle mutlu et.'],
  ['book', 'Dilek Defterim', 'Hayallerini yaz, yeni yıl için dileklerini bir araya getir.'],
  ['fireplace', 'Dijital Şömine', 'Şömine başında kendine bir köşe bul, arkadaşlarınla sohbetin tadını çıkar.'],
  ['calendar', 'Yılbaşına Geri Sayım', 'Yeni hayallerle dolu bir yıla kaç gün kaldığını takip et.']
];

const paths = { book:'defter.html', tree:'orman.html', letters:'postane.html', fireplace:'somine.html' };
function featureCard([id, title, description]) {
  return `<article id="${id}">
    <div class="art ${id}" aria-hidden="true"></div>
    <h3>${paths[id] ? `<a href="${paths[id]}">${title}</a>` : title}</h3>
    <p>${description}</p>
  </article>`;
}

function adventPreview() {
  return Array.from({ length: 24 }, (_, i) => `<li><span>${i + 1}</span></li>`).join('');
}

document.querySelector('.cards').innerHTML = features.map(featureCard).join('');
document.querySelector('#advent ol').innerHTML = adventPreview();
