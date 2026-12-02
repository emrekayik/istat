# CLI rehberi

iStat, depo kökünden Bun ile çalıştırılır. Paket betiği argümanları `src/index.ts` dosyasına iletir:

```sh
bun run istat --help
```

CLI'ın dört komutu vardır: `editor`, `eval`, `run` ve `repl`. `istat` komutunu argümansız çalıştırmak REPL'i açar.

## `editor`

Dil, kütüphane ve CLI dokümantasyonunu, çalıştırılabilir iStat örneklerini ve Ace kod editörünü içeren yerel tarayıcı tabanlı iStat Studio'yu başlatır:

```sh
bun run istat editor
```

Editör yalnızca `127.0.0.1` üzerinde sunulur ve CLI ile aynı yorumlayıcıyı kullanır. Bir örnek kategorisi seçin, kodu düzenleyin, ardından **Çalıştır** düğmesine tıklayın veya `Ctrl+Enter` (`macOS`'te `⌘+Enter`) tuşlarına basın. Örnek betikler; yorumlayıcının yerleşik istatistik, matris, olasılık, regresyon, veri içe aktarma, zamanlama, matematik ve grafik fonksiyonlarının çalıştırılabilir gösterimlerini içerir. Her betik çalıştırması yeni bir ortamla başlar. Altındaki etkileşimli konsol, komutlar arasında değişkenleri korur; her seferinde bir ifade girin ve incelemek için `vars`, konsol oturumunu sıfırlamak için `clear` kullanın.

Seçenekler:

| Seçenek | Açıklama |
| --- | --- |
| `-p, --port <number>` | Yerel sunucu portu (varsayılan `4173`; `0` boş bir port seçer) |

## `eval`

Bir dize olarak iletilen ifadeyi veya birden çok deyimi değerlendirir:

```sh
bun run istat eval -i 'x = 1:5; mean(x)'
```

Seçenekler:

| Seçenek | Açıklama |
| --- | --- |
| `-i, --input <code>` | Değerlendirilecek kod |
| `-j, --json` | Girdiyi, son sonucu ve değişkenleri JSON olarak yazdırır |
| `-s, --svg <path>` | Son sonuç SVG işaretlemesiyse SVG olarak kaydeder |

Örneğin, `bun run istat eval -i 'x = [1, 2, 2, 3]; plotHist(x, 4, "Counts")' --svg histogram.svg` grafik ifadesini değerlendirir ve SVG'sini `histogram.svg` dosyasına yazar. `plotLine`, `bar` ve `scatter` de SVG işaretlemesi döndürür; bu nedenle aynı bayrak her grafik türü için çalışır. Kaydedilen işaretleme terminale yazdırılmaz. Son sonuç SVG işaretlemesi değilse iStat bir uyarı yazdırır ve dosya oluşturmaz.

`--json` ile kaydedilen yol bir `svg` alanı olarak eklenir ve kaydetme onayı stderr'e yazılır; böylece stdout geçerli JSON olarak kalır.

## `run`

Bir dosyadan betik çalıştırır:

```sh
bun run istat run examples/analysis.istat
```

Yol konumsal olarak, `-f/--file` ile veya doğrudan `istat` sonrasında iletilebilir:

```sh
bun run istat run -f examples/analysis.istat
bun run istat examples/analysis.istat
```

> `bun run -f examples/analysis.istat` iStat'a ulaşmaz: Bun, `-f` argümanını paket betiğinden önce ayrıştırır ve `Invalid Argument '-f'` hatasıyla çıkar. Yukarıdaki komutlardan birini kullanın (veya Bun'un betik yankısını gizlemek için `bun --silent istat run ...`).

Komut `.istat` ve `.m` dosyalarını kabul eder. Diğer uzantılar uyarı üretir, ancak dosya yine de çalıştırılmaya çalışılır. Sonunda noktalı virgül olmayan deyimler yazdırılır. Sondaki noktalı virgül deyimin normal çıktısını bastırır.

Seçenekler:

| Seçenek | Açıklama |
| --- | --- |
| `-f, --file <path>` | Çalıştırılacak betik dosyası |
| `-s, --svg <path>` | Son sonuç SVG işaretlemesiyse SVG olarak kaydeder |

`eval` komutunda olduğu gibi, kaydedilen SVG işaretlemesi normal çıktıdan çıkarılır ve son sonuç SVG değilse `--svg` dosya yazmak yerine uyarı verir.

## `repl`

Kalıcı bir etkileşimli oturum başlatır:

```sh
bun run istat
bun run istat repl
```

`istat` komutunu komutsuz çalıştırmak REPL'i başlatır; böylece istem hemen kullanılabilir. Bunun yerine komut listesini yazdırmak için `--help` geçin.

Bir terminalde başlatıldığında REPL; oturum başlığı, oturum dökümü, değişken kenar çubuğu, grafik paneli ve düzenlenebilir giriş içeren bir OpenTUI ekranı açar. Başlık değişken, grafik ve komut sayılarını izler; kenar çubuğu mevcut değişkenleri özetler ve her komuttan sonra güncellenir.

Grafik fonksiyonları, `saveSvg` ve `--svg` için SVG işaretlemesi döndürmeye devam ederken grafik panelinde Unicode grafikler olarak doğrudan çizilir. Yeni bir grafik paneli otomatik olarak açar. Panel bir histogram, çizgi grafiği, çubuk grafiği veya saçılım grafiği gösterebilir; döküm metinsel sonucu korur. iStat, oturum boyunca oluşturulan grafikleri saklar; böylece grafik geçmişi tuşlarıyla bunlara geri dönebilirsiniz.

| Tuş | Eylem |
| --- | --- |
| Yukarı / Aşağı | Önceki komutları geri çağırır |
| Page Up / Page Down | Oturum dökümünü kaydırır |
| F2 | Grafik panelini gösterir veya gizler |
| F3 | Değişken kenar çubuğunu gösterir veya gizler |
| F4 | Tam ekran grafik görünümünü açar/kapatır |
| F5 | Geçmişteki sonraki grafiği gösterir |
| F6 | Geçmişteki önceki grafiği gösterir |
| Ctrl+L | Dökümü temizler |
| Ctrl+C | REPL'den çıkar |

Girdi boru hattından geldiğinde veya terminal arayüzü kullanılamadığında REPL, satır odaklı istemi kullanır.

Yerleşik REPL komutları:

| Komut | Açıklama |
| --- | --- |
| `who`, `whos`, `vars` | Geçerli oturumdaki değişkenleri listeler |
| `clear` | Kullanıcı değişkenlerini temizler |
| `help`, `?` | REPL yardımını yazdırır |
| `exit`, `quit` | REPL'den çıkar |

## Çıktı biçimleri

CLI çerçevesi; `--help`, `--version` ve komut hataları gibi yerleşik çıktılarını bir terminalde okunabilir metin, stdout boru hattına bağlıyken JSON olarak biçimlendirir. Açıkça seçmek için genel `--format json|yaml|md|toon` bayrağını geçin. `eval --json` bayrağı ayrıdır: değerlendirme sonucunun kendisini biçimlendirir.

## Hata davranışı

CLI, ayrıştırma ve çalışma zamanı hatalarını bildirir ve başarısız `eval` ve `run` komutları için sıfır olmayan bir durum koduyla çıkar. Eksik girdi, dosya yolu veya betik dosyası, sıfır olmayan durum koduyla açık bir hata olarak bildirilir.

## Betik örneği

```istat
x = 1:10;
y = 2.5 * x + 4;

avg = mean(y)
model = linreg(x, y);
prediction = model.predict(11)
```

Desteklenen sözdizimi ve yerleşik fonksiyonlar için [dil referansına](language.md) bakın.

Studio, kodu beş saniyelik bir son tarihle ayrı worker'larda değerlendirir. Etkin bir betiği veya REPL komutunu iptal etmek için **Durdur** düğmesini kullanın. İptal ve zaman aşımı, o worker'ın oturumunu sıfırlar; diğer oturumlar kullanılabilir kalır. En fazla 32 oturum saklanır ve 30 dakika boyunca boşta kalan oturumlar sona erer. Yorumlayıcı yürütmesi ayrıca döngüler ve fonksiyon çağrıları arasında bir milyon adımlık bir bütçeyi paylaşır, özyinelemeyi 128 çağrıyla ve oluşturulan aralıkları bir milyon öğeyle sınırlar. Büyük tembel `for` aralıkları `break` ile erken durdurulduğunda desteklenmeye devam eder.

Studio'nun **Aç** ve **Kaydet** düğmeleri betik dosyalarını içe aktarır ve indirir. Düzenlemeler tarayıcıda yerel olarak saklanır ve yeniden yüklemede geri yüklenir; bir örnek seçmek editör içeriğini açıkça değiştirir. Grafikler konsolun altında görsel önizlemeler olarak görünür ve en fazla 20 önizleme saklanır.

## Web playground: önizlemeden analiz

Tam ekran playground'da bir CSV, Excel veya JSON dosyasını açın; gezginden
dosya adına tıklayın. Önizlemenin altındaki “Sütunları analiz et” bölümünde
sayısal sütunları seçin; özet istatistik, histogram, kutu, keman veya dağılım
grafiğini çalıştırın. Sütun yanındaki sayılar sonlu sayısal gözlem sayısını ve
toplam satır sayısını gösterir. Boş/metinsel sütunlar seçilemez; sayısal
metinler sayıya çevrilir, boş hücreler sıfır kabul edilmez.

Varsayılan politika eksik/sayısal olmayan gözlemleri atlar ve sayısını bildirir;
“Geçersiz değerde dur” seçeneği seçili verilerde bu değerlerden biri varsa
analizi durdurur. Özet, kutu ve keman grafikleri her sütunu ayrı temizler.
Histogram yalnız bir sütun ister. Dağılım grafiği tam iki sütun ister; liste
sırasıyla ilk sütun X, ikincisi Y'dir ve eksik çiftler birlikte atlanır.
Önizleme yalnız ilk 8 satırı gösterse de analiz tüm satırları kullanır.

Özetler kullanılan satır sayısı, ortalama, medyan, standart sapma, minimum ve
maksimumu verir. Grafikler mevcut grafik geçmişine eklenir ve SVG/PNG/CSV olarak
indirilebilir. Analiz açık kod dosyasını değiştirmez. Dosyalar tarayıcıda kalır.

## Web playground görünüm ve geçmiş ayarları

Editörün üstündeki **Görünüm ve geçmiş** bölümünden açık, koyu veya sistem
temasını, 10–24 px yazı boyutunu ve satır kaydırmayı seçin. Tema analiz çalışma
alanına, editöre ve grafik görünümüne uygulanır; grafik araç çubuğundan tema
ayrıca değiştirilebilir. Sistem seçeneği işletim sistemindeki tema değişimini
izler. Yazı boyutu editör ve REPL'e, satır kaydırma editör ve konsol çıktısına
uygulanır. Tercihler aynı tarayıcıdaki ana sayfa ve tam playground arasında
paylaşılır ve yenilemeden sonra geri yüklenir.

**Komut geçmişini kaydet** son 200 komutu yerel tarayıcı depolamasında tutar;
art arda aynı komutlar tekrarlanmaz. Yukarı/aşağı oklar geçmişte gezinir ve
yarım yazılan komutu korur. Geçmişi kapatmak depolanmış komutları temizler;
oturum içi gezinme çalışmaya devam eder. **Geçmişi temizle** hem oturumdaki hem
depodaki geçmişi siler. Yalnız komut metinleri saklanır; geçmişin geri yüklenmesi
kod çalıştırmaz veya değişkenleri geri getirmez. Tek komut için 10.000, toplam
için 200.000 karakter depolama sınırı uygulanır. Tarayıcı depolamayı engellerse
ayarlar ve geçmiş mevcut oturumda kullanılabilir.

Playground'daki **Dosyalar** düğmesi gezgini açar/kapatır. Telefon genişliğinde
gezgin başlangıçta kapalıdır ve çekmece olarak açılır; ×, dış alana tıklama
veya Escape ile kapatılabilir. **Araçlar** menüsü Referans, Tam ekran ve Sıfırla
komutlarını içerir. Grafik önizlemesi panelin boyutuna uyum sağlar; indirilen
SVG/PNG dosyaları standart dışa aktarma boyutunu korur.

Web REPL çok satırlı kod kabul eder: Enter yeni satır ekler, Ctrl/⌘+Enter veya Çalıştır kodun tamamını çalıştırır. Yukarı/aşağı oklar yalnız ilk/son satırdayken komut geçmişine geçer.

Editör ve REPL yerleşik fonksiyonları ve oturum değişkenlerini tamamlar. Ctrl+Space önerileri açar; REPL’de Tab seçili öneriyi ekler, oklar önerilerde gezinir, Escape kapatır. Fonksiyon çağrısının içinde parametre imzası gösterilir. Enter yeni satır eklemeye devam eder.

**Değişkenler** sekmesi oturumdaki değerlerin türünü, boyutunu ve kısa önizlemesini gösterir. Bir satıra tıklayarak vektör, matris veya kayıt tablosunu inceleyin. Tablo görünümü ilk 50 satır ve 12 sütunla sınırlıdır; gösterilmeyen miktar bildirilir. Çalıştırmalar ve `clear` sonrası panel yenilenir.

REPL’de Ctrl+R veya **Geçmiş** düğmesi kayıtlı/oturum içi komutlarda metin araması açar. Sonuçlar en yeniden eskiye sıralanır; oklarla seçip Enter ile komutu girişe getirin. Seçim kodu çalıştırmaz; Escape aramayı kapatır.

## Notebook görünümü

Editörün üzerindeki **Notebook** düğmesi hücre görünümünü açar. Hücre ekleyin,
yukarı/aşağı taşıyın veya kaldırın; **Editördeki kodu ekle** açık kod dosyasını
yeni bir hücreye kopyalar. Her hücreyi Çalıştır veya Ctrl/⌘+Enter ile, tüm
hücreleri **Tümünü çalıştır** ile sırasıyla çalıştırın. İlk hatalı hücrede toplu
çalıştırma durur. Sonuçlar ve grafikler hücrenin altında kalır; grafikler ayrıca
grafik geçmişine eklenir. Hücreler, editör ve REPL aynı değişken oturumunu
paylaşır; toplu çalıştırma oturumu sıfırlamaz. Köşeli parantezdeki sayı son
çalıştırma sırasını gösterir. Düzenlenen ve takip eden hücrelerin sonuçları
“Eski sonuç” olarak işaretlenir; yeniden çalıştırılana kadar önceki sonuçtur.

Yalnız hücre kodları tarayıcıda saklanır; yenileme kodu otomatik çalıştırmaz,
sonuçları veya değişkenleri geri yüklemez. En fazla 100 hücre, hücre başına
100.000 ve toplam 1.000.000 karakter desteklenir.

## HTML analiz raporu

**HTML raporu ↓** geçerli sayfa oturumunda çalıştırılan kodları, sonuçları ve
grafikleri tek, çevrimdışı açılabilen dosyada toplar. Kod dosyası, REPL,
notebook hücreleri ve önizlemeden yapılan analizler çalıştırma sırasıyla yer
alır. Her sonuç çalıştırıldığı andaki kodla eşleştirilir; açık editör ve
notebook taslakları ayrı bölümde gösterilir. Dışa aktarma kod çalıştırmaz.

Günlük sayfa oturumuna aittir ve tarayıcıda kalıcı saklanmaz; son 100 kayıt ve
toplam yaklaşık 4 milyon karakterle sınırlıdır. Büyük kod/çıktı/grafikler
sınırlandırılır ve raporda belirtilir. Grafikler gömülü resim olarak, kod ve
sonuçlar metin olarak eklenir; rapor analiz kodunu çalıştırmaz ve dış kaynak
yüklemez. Dosya tarayıcıdan indirilir; sunucuya gönderilmez.
