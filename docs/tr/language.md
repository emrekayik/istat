# iStat dil referansı

iStat, sayısal ifadeleri değerlendirmek ve veri analizi yapmak için kullanılan bir istatistiksel programlama dilidir.

## Değerler ve değişkenler

Dil; sayıları, tırnak içindeki metinleri, boolean değerleri, tanımlayıcıları, vektörleri ve matrisleri destekler:

```istat
rate = 2.5;
enabled = true;
label = "sample";
values = [1, 2, 3];
matrix = [1 2; 3 4];
```

Tek ve çift tırnaklı metinler kabul edilir. Matris satırları noktalı virgül veya satır sonuyla ayrılır; bir satırdaki değerler virgül veya boşlukla ayrılabilir.

## İfadeler

Desteklenen operatörler şunlardır:

- Aritmetik: `+`, `-`, `*`, `/`, `.*`, `./`, `^`, `.^`
- Karşılaştırma: `<`, `<=`, `>`, `>=`, `==`, `!=`, `~=`
- Mantıksal: `&`, `&&`, `|`, `||`
- Tekli: `+`, `-`, `!`, `~`

İfadeleri gruplamak için parantez kullanın. Yerleşik matematik fonksiyonları skaler değerler alır; tekli matematik fonksiyonları dizilerde öğe bazında da çalışır.

Üsler sağdan birleşir: `2^3^2`, `2^(3^2)` (`512`) olur. Üs alma tekli işaretten önce gelir: `-2^2`, `-(2^2)` (`-4`) olur; `4` için `(-2)^2` kullanın. `2^-2` gibi negatif üsler kabul edilir.

## Aralıklar ve indeksleme

Adım bitiş noktasına ulaştığında aralıklar kapsayıcıdır:

```istat
whole = 1:5;       % [1, 2, 3, 4, 5]
odds = 1:2:9;      % [1, 3, 5, 7, 9]
countdown = 5:-1:1;
```

İndeksleme 1 tabanlı konumları kullanır:

```istat
first = whole(1);
alsoFirst = whole[1];
cell = matrix(2, 1);
```

İndeksleme için hem parantezler hem de köşeli parantezler kabul edilir.

## Deyimler ve yorumlar

Deyimler satır sonu veya noktalı virgülle ayrılabilir. Bir atama veya ifadeden sonra gelen noktalı virgül, o deyimin görüntülenen çıktısını bastırır:

```istat
answer = 6 * 7;
answer
```

İkinci deyim görüntülenir; atama görüntülenmez. Desteklenen yorum biçimleri `%`, `//`, `#` ve `/* ... */`'dır.

## Akış kontrolü

Koşullu dallar `if`, isteğe bağlı `elseif`/`else` ve `end` sonlandırıcısını kullanır (`endif` de kabul edilir):

```istat
x = 5;
if x > 0
  result = "positive";
else
  result = "not positive";
end
```

`for` ve `while` döngüleri ile `break` ve `continue` desteklenir. İç içe döngülerde bu deyimler yalnızca en içteki döngüyü etkiler. `for` döngüsü aralıklar üzerinde tembel olarak yinelenir; bu nedenle büyük bir aralığın dizi olarak ayrılması gerekmez; erken durmak için `break` kullanın:

```istat
total = 0;
for i = 1:5
  total = total + i;
end
```

Döngü dışındaki `break` ve `continue` açık bir çalışma zamanı hatası üretir. Döngüler çevredeki betik veya fonksiyon kapsamını paylaşır; fonksiyon çağrıları, döngü değişkenleri dahil, yalıtılmış yerel değişkenler alır.

## Kullanıcı tanımlı fonksiyonlar

Üst düzeyde bir çıktı adı, bir fonksiyon adı ve sıfır veya daha fazla parametreyle fonksiyon tanımlayın:

```istat
centered = center(values);

function result = center(data)
  result = data - mean(data);
end
```

Fonksiyon bildirimleri çağrılarından önce veya sonra yer alabilir ve kendilerini özyinelemeli olarak çağırabilir. Her çağrı kendi yerel değişkenlerini alır; betikteki değişkenlere güvenmek yerine değerleri parametre olarak geçirin. Fonksiyon, bildirilen çıktısını atamalıdır ve çağrılar tam olarak bildirilen sayıda argüman sağlamalıdır. Tanımı kapatmak için `end` veya `endfunction` kullanın. Birden fazla dönüş değeri ve iç içe fonksiyon bildirimleri desteklenmez.

## Yerleşik fonksiyonlar

Yorumlayıcı şunları sağlar:

| Kategori | Fonksiyonlar |
| --- | --- |
| Tanımlayıcı istatistikler | `mean`, `median`, `variance` / `var`, `stdev` / `std`, `quantile`, `summary`, `histogram` / `hist`, `mode`, `skewness`, `kurtosis`, `zscore`, `covarianceMatrix` |
| Eksik veri | `isnan`, `isna`, `dropna`, `fillna`, `nancount`, `nanmean`, `nanmedian`, `nansum`, `nanmin`, `nanmax`, `nanvariance` / `nanvar`, `nanstdev` / `nanstd`, `nanquantile` |
| Korelasyon | `covariance` / `cov`, `pearson` / `corr`, `spearman` |
| Regresyon | `linreg` / `linearRegression`, `polyfit` / `polyreg` |
| Matris ve lineer cebir | `transpose`, `matmul`, `dot`, `eye`, `diag`, `trace`, `det`, `inv`, `solve` |
| Olasılık dağılımları | `normalPdf`, `normalCdf`, `binomialPmf`, `binomialCdf`, `poissonPmf`, `poissonCdf`, `uniformPdf`, `uniformCdf` |
| Sıralama | `sort`, `quickselect` |
| Diziler ve aritmetik | `sum`, `min`, `max`, `length`, `size`, `zeros`, `ones`, `linspace`, `mod`, `rem` |
| Matematik | `sqrt`, `abs`, `sin`, `cos`, `tan`, `log`, `log10`, `log2`, `exp`, `round`, `floor`, `ceil` |
| Zaman ve kıyaslama | `now`, `tic`, `toc`, `benchmark` |
| Grafikler ve çıktı | `plotHist`, `plotLine`, `bar` / `plotBar`, `scatter`, `saveSvg`, `disp` |

Matris işlenenleri için `*` matris çarpımı yapar (iki vektör için nokta çarpımı dahil), `.*` ise öğe bazındadır. `^` kare matris ve tamsayı üs için matris üssüdür. Matris/vektör boyutları uyumlu olmalıdır. İşlemin açık olmasını istediğinizde `matmul`, `dot` ve `transpose` kullanın.

Normal dağılım fonksiyonları isteğe bağlı `mean` ve standart sapma (`sd`) parametrelerini alır. Binom fonksiyonları `(k, trials, probability)`, Poisson fonksiyonları `(k, rate)`, düzgün dağılım fonksiyonları isteğe bağlı alt ve üst sınırları kullanır.

## Veri dosyalarını içe aktarma

`readData(path)` biçimi uzantıdan algılar ve CSV, XLSX/XLS veya JSON okur. Göreli yollar iStat'ın çalıştırıldığı dizinden çözülür. CSV ve elektronik tablo dosyaları varsayılan olarak ilk satırı sütun başlıkları olarak kullanır ve bir kayıt dizisi döndürür:

```istat
rows = readData("measurements.csv");
scores = column(rows, "score");
mean(scores)
```

İlk satırın başlık içerip içermediğini belirtmek için `readCsv(path, header)` veya `readXlsx(path, sheet, header)` kullanın. XLSX dosyaları için `readXlsx` ve `readData`, `sheet` argümanı olarak bir çalışma sayfası adı veya sıfır tabanlı konum kabul eder; varsayılan ilk çalışma sayfasıdır. `readJson(path)` ayrıştırılmış JSON değerini döndürür. `column(rows, key)`, kayıtlardan adlandırılmış bir alanı veya dizi satırlarından bir sütunu çıkarır (sayısal anahtarlar 1 tabanlıdır). Dosya ve ayrıştırma hataları çağırana bildirilir.

## Veri dosyalarını dışa aktarma

`writeData(path, data, header)` çıktı biçimini uzantıdan seçer: `.csv`, `.xlsx`/`.xls` veya `.json`. CSV ve elektronik tablo yazıcıları bir kayıt dizisini, bir satır dizisini veya tek bir kaydı kabul eder; kayıt anahtarları başlık satırı olur. Başlıkları atlamak için üçüncü argüman olarak `false` geçin.

```istat
rows = readData("measurements.csv");
writeData("clean.csv", rows);
writeJson("summary.json", summary(column(rows, "score")));
```

Bir biçimi zorlamak istediğinizde `writeCsv(path, data, header)`, `writeXlsx(path, data, sheet, header)` veya `writeJson(path, data)` kullanın. Her fonksiyon `Saved <FORMAT> to <path>` biçiminde bir onay metni döndürür.

## Eksik veri

Standart sayısal yerleşikler, içe aktarılan `null` ve `undefined` hücreleri asla sıfıra değil `nan` değerine dönüştürür. Eksik gözlemleri dışlamak için `nan*` fonksiyonlarını kullanın veya istatistikleri hesaplamadan önce açık bir değiştirme değeri seçmek için `fillna` kullanın.

`isnan(value)` NaN değerlerini bildirir; `isna(value)` ayrıca `null` ve `undefined` değerlerini eksik sayar. Her ikisi de vektörlerde ve matrislerde öğe bazında çalışır. `dropna(data)` eksik girişleri (veya bir matriste eksik giriş içeren satırları) kaldırır, `fillna(data, value)` ise bunları değiştirir.

`nan*` fonksiyonları eksik değerleri yok sayar: `nancount`, `nanmean`, `nanmedian`, `nansum`, `nanmin`, `nanmax`, `nanvariance` / `nanvar`, `nanstdev` / `nanstd` ve `nanquantile`. Geçerli değer kalmadığında `nanmean`, `nanmedian`, `nanvariance`, `nanstdev` ve `nanquantile` `nan` döndürür; `nansum` `0` döndürür; `nanmin` ve `nanmax` hata fırlatır.

```istat
values = [2, nan, 4, 6];
clean = dropna(values);
filled = fillna(values, 0);
nanmean(values)
```

## Grafikler

`plotHist(data, bins, title)` bir histogram çizer. `plotLine(y)` x için 1 tabanlı indeksleri kullanır; `plotLine(x, y, title)` açık koordinatları kullanır. `bar(values, title)` çubukları `1..n` olarak etiketler; `bar(labels, values, title)` verilen etiketleri kullanır. `scatter(x, y, title)` noktaları çizer. Her grafik fonksiyonu SVG işaretlemesi döndürür; bu nedenle `saveSvg` ve `--svg` ile çalışır ve TUI grafiği geçmişi ve tam ekran görünümü için kaydeder.

```istat
plotLine([1, 2, 3, 4], [3, 1, 4, 2], "Trend");
bar(["A", "B", "C"], [4, 7, 2], "Counts")
```

## Zamanlama ve kıyaslama

`now()` milisaniye cinsinden monoton bir zaman damgası döndürür. Geçen saniyeleri almak için değerini (veya `tic()` tarafından döndürülen değeri) `toc(start)` fonksiyonuna geçirin. `benchmark(functionName, iterations, warmup)` senkron bir fonksiyonu çalıştırır, ısınma çağrılarını istatistiklerinden hariç tutar ve varsayılan olarak 100 ölçülen yineleme ve bir ısınma kullanır. `iterations`, `totalMs`, `meanMs`, `medianMs`, `minMs`, `maxMs` ve `opsPerSecond` döndürür:

```istat
result = benchmark(workload, 100, 5);
result.meanMs

function output = workload()
  output = mean(1:1000);
end
```

Geri çağırma, kullanıcı tanımlı bir fonksiyon adı gibi bir fonksiyon değeri olmalıdır. Kıyaslama geri çağırmaları senkrondur; fırlatılan hatalar çağırana yayılır.

`pi`, `e`, `inf`/`Inf` ve `nan`/`NaN` sabitleri kullanılabilir. Fonksiyon parametreleri, seçenekler ve dönüş türleri için [TypeScript kütüphanesi referansına](library.md) bakın.

## Yorumlayıcı API'si

Ayrıştırıcı ve değerlendirici `src/core/parser.ts` içinde kullanılabilir:

```ts
import { createEnvironment, evaluate, parse } from "./src/core/parser";

const ast = parse("x = 1:5; mean(x)");
const env = createEnvironment();
const result = evaluate("x = 1:5; mean(x)", env);

console.log(ast.type);          // "Program"
console.log(result.lastValue);  // 3
console.log(env.get("x"));      // [1, 2, 3, 4, 5]
```

Değişkenleri aralarında korumak için aynı `Environment` nesnesini ardışık `evaluate` çağrılarına geçirin.

## Tekrarlanabilir rastgele örnekler

`setSeed(seed)` mevcut ortamın rastgele akışını sıfırlar. Tohumlar işaretsiz 32 bit tamsayılardır. `setSeed(42); rnorm(5)` her seferinde aynı örneği üretir; ayrı REPL oturumları bağımsız akışlar tutar. Düzgün ve normal örnekler için `runif`, `runifArray`, `rnormSingle` ve `rnorm` kullanın. TypeScript'te `createRandom(seed)` aynı yöntemlerle bağımsız bir akış döndürür; `setSeed` kütüphanenin varsayılan akışını da kontrol eder. Örnekler bir milyon öğeyle sınırlıdır. Bu üretici simülasyon içindir, kriptografi için değildir.

## Tabloları filtreleme ve gruplama

`filterRows(rows, predicate)`, kullanıcı tanımlı bir fonksiyonun true döndürdüğü kayıtları seçer. `groupBy(rows, "field")`, alan değerine göre anahtarlanmış gruplar döndürür; `groupBy(rows, functionName)` anahtarı bir fonksiyonla hesaplar. İkisi de girdiyi değiştirmez. Grup anahtarları metin, sayı, boolean veya null olur ve metne dönüştürülür.

```istat
rows = readData("examples/records.json");
selected = filterRows(rows, passing);
function keep = passing(row)
  keep = row.score >= 18;
end
```

TypeScript, genel kayıt türleriyle `filterRows` ve `groupBy` dışa aktarır.

## Çoklu doğrusal regresyon

`multireg(X, y)` / `multipleRegression(X, y)`, birden fazla yordayıcı sütunu kullanarak tek bir yanıtı uyarlar. `X` her satırda bir gözlem ve her sütunda bir özellik içerir. Sonuç `intercept`, eğim katsayıları `coefficients`, `r2` ve `predict(row)` içerir. İsteğe bağlı üçüncü argüman `false` orijinden geçen bir uyum sağlar (merkezlenmemiş R² ile). Çözücü ölçeklenmiş Householder QR kullanır ve rankı eksik yordayıcıları reddeder.

```istat
model = multireg([0 0; 1 0; 0 1; 1 1], [1 3 4 6]);
model.predict([3 4]) % 19
```

## Ek çıkarım yöntemleri ve tanılama

```istat
anovaResult = anova([1 2 3; 4 5 6; 7 8 9]);
fit = chiSquareTest([12 18 30], [20 20 20]);
association = chiSquareIndependence([10 20 30; 20 20 20]);
ranks = mannWhitneyU([1 2 3], [4 5 6]);
interval = bootstrapCI([1 2 4 8], median, 2000, 0.95, 42);
diagnostics = regressionDiagnostics([1 2 3 4], [1 3 2 5]);
plotResiduals([1 2 3 4], [1 3 2 5]);
plotQQ(diagnostics.residuals);
```

- `anovaOneWay(groups)` ve `anova(groups)`: Satırları grup kabul eden klasik tek yönlü ANOVA; F istatistiği, p-değeri, grup içi/gruplar arası serbestlik dereceleri ve kareler toplamları, grup ortalamaları/büyüklükleri ile eta-kare etki büyüklüğünü döndürür. Bağımsız gözlem, normal hata ve eşit grup varyansı varsayar. Farklı grup büyüklükleri desteklenir; boş gruplar ve sıfır grup içi varyans reddedilir.
- `chiSquareTest(observed, expected?)`: Pearson uygunluk testi. Beklenen değerler olasılık değil **frekans** olmalıdır; toplamları gözlenen toplamla eşleşmelidir. Varsayılan eşit frekanstır. Serbestlik derecesi k−1'dir; veriden tahmin edilen parametreler için düzeltme yapılmaz.
- `chiSquareIndependence(table, correction=false)`: Kontenjans tablosunda bağımsızlık testi. İsteğe bağlı Yates düzeltmesi yalnız 2×2 tablolar içindir. `cramersV`, düzeltilmemiş Pearson istatistiğinden hesaplanır. Ki-kare girdileri negatif olmayan tam sayı frekanslarıdır; tablo kenar toplamları ve beklenen frekanslar pozitif olmalıdır. Sonuçtaki `minExpected` ve `smallExpectedCount`, 5'in altındaki beklenen frekansları gösterir; seyrek tablolarda asimptotik p-değeri güvenilir olmayabilir.
- `mannWhitneyU(x, y, method="auto", continuity=true)`: İki yönlü bağımsız örneklem sıra testi. İlk örneklem için U, `u2`, p-değeri ve sıra çift serili korelasyonu verir; pozitif `rankBiserial`, x'in daha büyük olma eğilimini gösterir. Dağılımları karşılaştırır; konum farkı yorumu benzer dağılım şekilleri gerektirir. Eşit değer yoksa, küçük örneklem en fazla 8 ve toplam en fazla 60 ise exact hesaplama seçilir; aksi halde eşit değerlere göre düzeltilmiş normal yaklaşım kullanılır. Zorlanan exact yöntemi bu sınırların dışını reddeder.
- `bootstrapCI(data, statistic=mean, resamples=2000, level=0.95, seed?, method="percentile")`: Percentile veya `"basic"` güven aralığı; tahmin, sınırlar, standart hata ve yanlılık döndürür. Medyan veya sonlu skaler üreten kullanıcı fonksiyonu kabul eder. Seed tekrarlanabilirlik sağlar; verilmezse ortamın `setSeed` akışı kullanılır. En az iki sonlu gözlem, 2–100.000 tekrar ve en fazla 10 milyon çekiliş gerekir. Bağımsız gözlemler varsayılır; BCa düzeltmesi uygulanmaz.
- `regressionDiagnostics(x, y)`: Sabit terimli basit doğrusal regresyon; tahminler, artıklar, standartlaştırılmış artıklar, leverage, Cook uzaklığı, artık serbestlik derecesi/standart hatası ve RMSE verir. Sıfır artık varyansında veya leverage=1 olduğunda standartlaştırılmış artık ve Cook uzaklığı NaN'dır.
- `normalQuantile(p, mean=0, sd=1)`: Normal dağılımın ters birikimli fonksiyonu; p=0/1 için negatif/pozitif sonsuz döndürür.
- `plotResiduals(x, y, title?)` ve `plotQQ(data, title?)`: Tahmine karşı artık ve normal Q–Q grafikleri; grafik geçmişinde saklanır. Q–Q grafiği keşif amaçlıdır, normallik testi p-değeri üretmez.

Kaynaklar: [SciPy ANOVA](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.f_oneway.html), [ki-kare](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.chi2_contingency.html), [Mann–Whitney](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.mannwhitneyu.html), [bootstrap](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html), [NIST regresyon tanılama](https://www.itl.nist.gov/div898/software/dataplot/refman1/auxillar/regrdiag.htm).

## Eksik gözlemlerle hesaplama politikası

`mean`, `median` ve `quantile`, NaN/null/undefined gözlem içerdiğinde `nan`
döndürür; eksik gözlemleri atlamak için `nanmean`, `nanmedian`, `nanquantile`
kullanın. Bu kural doğrudan TypeScript çağrıları için de geçerlidir.
`linearRegression` ve `polynomialRegression`, çıkarım yöntemleri ve çoklu
regresyon gibi, tüm gözlemlerin sonlu sayı olmasını gerektirir.
`dropna`, `fillna` ve `nan*` yardımcıları sonsuz değerleri eksik saymaz.

Eşleşmiş x/y verilerini ayrı ayrı `dropna` ile temizlemeyin: gözlem eşleşmeleri
kayabilir. Önce x/y sütunlarını aynı matriste birleştirin, `dropna` ile eksik
hücre içeren satırları kaldırın ve temiz sütunları modele verin. Aynı kural
çoklu regresyonda açıklayıcılar ve yanıt değişkeni için geçerlidir.

## Polinom regresyonun sayısal davranışı

`polynomialRegression(x, y, degree)` (dilde `polyfit` / `polyreg`) için derece,
sıfır veya pozitif bir güvenli tam sayı olmalıdır; en az `degree + 1` gözlem
gerekir. Derece 0 sabit model kurar. Tekil veya sayısal olarak rank kaybeden
modeller hata verir. Çözüm, merkezlenmiş ve ölçeklenmiş x kuvvetlerine uygulanan
Householder QR kullanır. `coefficients`, özgün x'in artan kuvvetleri sırasındadır.
Büyük merkezli x değerlerinde katsayıları elle değerlendirmek basamak kaybına
yol açabilir; `model.predict(x)` normalize edilmiş modeli kullanır. Sayısal
aralığı aşan katsayılar ve tahminler hata verir. Yüksek dereceler yine kötü
koşullu olabilir; ölçekleme bunu tüm modeller için ortadan kaldırmaz.

## Çoklu regresyonda katsayı çıkarımı

`multipleRegression(X, y, includeIntercept=true, level=0.95)`; dilde aynı imza
`multireg` ile de kullanılabilir. Güven düzeyi 0 ile 1 arasında olmalıdır.
Sonuçta `adjustedR2`, `residualDegreesOfFreedom`, `residualStandardError`,
`parameterStatistics` ve `vif` alanları bulunur. `parameterStatistics` sırası,
varsa sabit terim, ardından x1, x2, ... şeklindedir. Her kayıt `term`, `estimate`,
`standardError`, `statistic`, iki yönlü `pValue` ve `confidenceInterval`
(`lower`, `upper`, `level`) içerir. Testin sıfır hipotezi katsayının sıfır olmasıdır.

Standart hatalar klasik OLS hata kovaryansını kullanır; bağımsız, eşit varyanslı
hatalar varsayılır ve küçük örneklemlerde t çıkarımı normal hatalar gerektirir.
Bunlar heteroskedastisiteye dayanıklı standart hatalar değildir. Artık serbestlik
derecesi n−p'dir; p sabit terim dahil parametre sayısıdır. n=p olduğunda model
korunur ancak standart hata, t/p, aralıklar ve düzeltilmiş R² NaN olur.
Sıfır standart hatada t ve p NaN'dır. VIF her açıklayıcı için bir değer içerir;
sabit terimli modelde merkezlenmiş, sabit terimsiz modelde merkezlenmemiş
kareler toplamı kullanılır. Sabit terimin VIF değeri raporlanmaz.

```istat
model = multireg([-1,-1; -1,1; 1,-1; 1,1], [-3,1,-1,7], true, 0.95);
disp(model.parameterStatistics);
disp(model.adjustedR2);
disp(model.vif);
```

Formül referansı: [statsmodels OLS sonuçları](https://www.statsmodels.org/stable/generated/statsmodels.regression.linear_model.OLSResults.html).

## Sıra testleri ve post-hoc karşılaştırmalar

`kruskalWallis(groups)` bağımsız grupları karşılaştırır; her satır bir gruptur,
grup boyları farklı olabilir. `friedmanTest(blocks)` tekrarlı ölçümler içindir:
her satır bağımsız bir denek/blok, her sütun aynı uygulamadır. En az iki tam
blok ve üç uygulama gerekir. Her ikisi eşit değerlere ortalama sıra verir,
eşitlik düzeltmesi uygular; `statistic`, `pValue`, `degreesOfFreedom`,
`meanRanks`, `tieCorrection` döndürür. Kruskal–Wallis ayrıca `groupSizes`,
Friedman `blocks`, `treatments`, `kendallsW` döndürür. Sonlu olmayan değerler,
boş gruplar ve karşılaştırılabilir sıra değişkenliği olmayan veri reddedilir.

`dunnTest(groups, adjustment="holm")` Kruskal–Wallis sonrası eşit değerlere
göre düzeltilmiş Dunn karşılaştırmalarıdır. `friedmanPostHoc(blocks,
adjustment="holm")` Siegel–Castellan normal yaklaşımıdır ve blok içi eşit
değerleri desteklemez; bunları kırmak için veriye yapay gürültü eklemeyin.
`adjustment` yalnız `"holm"` veya `"bonferroni"` olabilir. Sonuç `method`,
`adjustment`, `comparisons` içerir. Her karşılaştırma 1 tabanlı `group1`,
`group2`, mutlak z `statistic`, ham `pValue` ve `adjustedPValue` verir.
Post-hoc fonksiyonları genel testin anlamlılığını otomatik kontrol etmez.

P-değerleri asimptotiktir; küçük örneklemlerde dikkatle yorumlanmalıdır
(Kruskal–Wallis için grup başına en az 5 gözlem, Friedman yaklaşımı için 10'dan
fazla blok ve 6'dan fazla uygulama yaygın rehberlerdir). Gruplar bağımsız,
Friedman blokları kendi aralarında bağımsız olmalıdır. Konum/medyan farkı
yorumu benzer dağılım şekilleri gerektirir; genel test hangi grubun farklı
olduğunu tek başına göstermez.

References: [SciPy Kruskal–Wallis](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.kruskal.html), [SciPy Friedman](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.friedmanchisquare.html), [Siegel–Castellan](https://scikit-posthocs.readthedocs.io/en/latest/generated/scikit_posthocs.posthoc_siegel_friedman.html).

## Kutu ve keman grafikleri

`plotBox(data, labels?, title?)` ve `plotViolin(data, labels?, title?, bandwidth?)`
bir vektör veya her satırı bir grup olan matris kabul eder; grup boyları farklı
olabilir. Etiket sayısı grup sayısıyla eşleşmelidir. Boş ve sonlu olmayan
gruplar reddedilir. Grafik geçmişi, tema, SVG/PNG dışa aktarma desteklenir;
CSV dışa aktarma ham gözlemleri `group,value` sütunlarıyla korur.

`boxSummary(data)`; `count`, `q1`, `median`, `q3`, `lowerWhisker`,
`upperWhisker`, `outliers` döndürür. Çeyrekler type-7 yöntemiyle hesaplanır;
bıyıklar 1.5 IQR sınırları içindeki en uç gözlemlerdir. Violin, Gaussian KDE
ile hesaplanır; varsayılan bant genişliği robust Silverman kuralıdır, sabit
veride pozitif bir yedek değer kullanılır. Her violin eşit maksimum genişliğe
normalize edilir; genişlik grup örneklem sayısını göstermez. KDE kuyrukları
veri aralığının dışına uzanabilir; küçük/sabit örneklemlerde şekil ihtiyatla
yorumlanmalıdır. Ortadaki çizgi IQR, nokta medyandır. Bant genişliği pozitif
sonlu bir sayıyla değiştirilebilir. Terminal görünümü grup özetlerini listeler.

TypeScript karşılıkları: `boxPlotToSvg(groups, labels?, options?)`,
`violinPlotToSvg(groups, labels?, options?)`; groups her zaman grup satırlarıdır.
`options`, standart SVG seçeneklerini ve violin için `bandwidth` alanını kabul eder.
