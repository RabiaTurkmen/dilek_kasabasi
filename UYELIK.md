# Dilek Kasabası üyelik ve ağaç ayarları

Yerel deneme için npm.cmd run db:migrate ve npm.cmd start komutlarını kullan. http://localhost:3000/orman.html#agac adresini aç. Live Server üzerinden başlıyorsan aynı tarayıcıda hep aynı alan adını kullan. localhost ile 127.0.0.1 çerezleri ayrıdır. Yerel denemeler de yapılandırılmış Neon veritabanına gider. Gerçek kişisel veri kullanma.

## Yayın öncesi

- NODE_ENV değerini production yap. Sunucunun önünde HTTPS kullan. Doğrudan HTTP erişimini kapat, Host başlığını koru, izinli alan adını sınırla. Live Server’ı internete açma. Kayıt formlarının içeriğini, çerezleri ve istek gövdelerini loglama. Vekil sunucu kullanılıyorsa istek sınırının aynı bağlantı adresini paylaşan kullanıcıları etkilemesini test et.
- KVKK_CONTROLLER değişkenine veri sorumlusunun yayımlanacak kimliğini, KVKK_CONTACT değişkenine geçerli başvuru kanalını gir. Bunlar kamuya açıktır. Gizli anahtar veya parola koyma. Sunucunun ortam değişkenlerini kullan. Uygulama .env dosyalarını kendiliğinden okumaz.
- orman.html içindeki aydınlatma taslağını fiili işleme amaçlarına, hukuki sebeplere, halka açık paylaşıma, başvuru sürecine ve hizmet sağlayıcılarına göre doğrulat. Alıcıları, saklama ve imha sürelerini, yedekleri, hareketsiz hesapları ve ihlal müdahale sürecini belgele. Yurt dışı aktarımı için KVKK m. 9 kapsamındaki dayanağı ve gerekiyorsa uygun güvenceler ile bildirimleri tamamla. Neon Frankfurt ayarı değişirse metni güncelle. Bu doküman veya ayar tek başına hukuki uygunluk sağlamaz.
- İnceleme tamamlanınca KVKK_REVIEWED değerini 1 yap ve sunucuyu yeniden başlat. HTTP üzerinden yerel ağda parola gönderilmez. Geliştirme istisnası yalnızca yerel bilgisayar içindir.
- Üyelik kapsamı dışındaki eski misafir ağaçlarını, postaneyi, PDF aktarımını, sohbet kayıtlarını ve çerezleri ayrıca değerlendir. Eski ağaçlar kendiliğinden bir üyeye atanmaz. Önceki çerez mevcutsa boş hesaptan aktarım yapılabilir. Aktarılan ağaç özel olur.
- Hesap silme aktif üyeyi ve bağlı ağacı siler. Bağımsız misafir kayıtlarını veya yedekleri silmez. Kişisel notlar görüntülenebilmeleri için okunabilir metin olarak saklanır. Metin filtreleri tüm kişisel verileri tanıyamaz. Rumuz ve parolanı sakla, e-posta ile kurtarma yoktur.

[KVKK aydınlatma yükümlülüğü](https://www.kvkk.gov.tr/Icerik/2033/Aydinlatma-Yukumlulugu-) · [Yurt dışına aktarım](https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim)
