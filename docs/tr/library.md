# TypeScript kütüphanesi referansı

İstatistik kütüphanesi `src/istat/index.ts` üzerinden dışa aktarılır. Hem düz adlandırılmış dışa aktarımlar hem de modül ad alanları sunar.

```ts
import { mean, descriptive, regression } from "./src/istat";

mean([1, 2, 3]);                     // 2
descriptive.median([1, 2, 3]);       // 2
regression.linearRegression([1, 2, 3], [3, 5, 7]).predict(4); // 9
```

Ortak girdi türü `Data`'dır; sayılardan oluşan salt okunur bir dizidir (`readonly number[]`). Fonksiyonlar girdilerini doğrular ve geçersiz veride hata fırlatır.

## Tanımlayıcı istatistikler

Dışa aktarımlar: `mean`, `median`, `variance`, `stdev`, `quantile`, `summary`, `histogram`, `mode`, `skewness`, `kurtosis`, `zscore` ve `covarianceMatrix`.

- `variance(data, sample = true)` ve `stdev(data, sample = true)` varsayılan olarak örnek istatistiklerini kullanır. Popülasyon varyansı veya standart sapması için `false` geçin.
- `quantile(data, p, options?)`, `[0, 1]` aralığında bir `p` kabul eder; enterpolasyon yöntemi varsayılan olarak `linear`'dır. Diğer yöntemler `lower`, `higher`, `nearest` ve `midpoint`'tir.
- `histogram(data, options?)`, `{ x0, x1, count }` biçiminde `Bin[]` değerleri döndürür. `options.bins` bir kutu sayısı veya `"sturges"`, `"freedman-diaconis"`, `"scott"` ya da `"sqrt"` kabul eder. Sınırlar `min` ve `max` ile ayarlanabilir.
- `summary(data)` sayı, minimum, maksimum, toplam, ortalama, varyans, standart sapma ve medyan döndürür.
- `mode(data)` en yüksek frekansa sahip tüm değerleri artan sırada döndürür.
- `skewness(data)` popülasyon standardize edilmiş üçüncü merkezi momenti döndürür; `kurtosis(data)` fazla popülasyon basıklığını döndürür (normal dağılım = 0).
- `zscore(data)` değerleri popülasyon ortalaması ve standart sapmasıyla standartlaştırır. Sabit girdi, standart sapması sıfır olduğu için reddedilir.
- `covarianceMatrix(observations, sample = true)` her satırı bir gözlem, her sütunu bir değişken olarak ele alır.

```ts
import { histogram, mean, quantile, summary } from "./src/istat";

const data = [1, 2, 2, 3, 4];
mean(data);                           // 2.4
quantile(data, 0.5);                  // 2
summary(data);
histogram(data, { bins: "sqrt" });
```

## Matris ve lineer cebir

`matrix` ad alanı ve düz dışa aktarımlar `transpose`, `matmul`, `dot`, `identity`, `diagonal`, `trace`, `determinant`, `inverse`, `solve` ve `matrixPower` sağlar. Matrisler sonlu sayılardan oluşan dikdörtgen dizilerdir. `matmul` 1-B/2-B dizi semantiğini izler: vektör × vektör skaler üretir, matris × vektör vektör üretir, vektör × matris vektör üretir. `solve(A, b)`, `A * x = b` sistemini çözer; `inverse` ve `matrixPower` kare matris gerektirir. Tekil sistemler `RangeError` fırlatır.

```ts
import { determinant, inverse, matmul, solve, transpose } from "./src/istat";

const a = [[3, 1], [1, 2]];
matmul(a, [2, 3]);            // [9, 8]
solve(a, [9, 8]);              // [2, 3]
determinant(a);                // 5
inverse(a);
transpose(a);
```

## Olasılık dağılımları

`probability` ad alanı ve düz dışa aktarımlar olasılık yoğunluğu (`Pdf`) ve kümülatif dağılım (`Cdf`) fonksiyonları sağlar:

- `normalPdf(x, mean = 0, standardDeviation = 1)` ve `normalCdf(...)`
- `binomialPmf(k, trials, probability)` ve `binomialCdf(...)`
- `poissonPmf(k, rate)` ve `poissonCdf(...)`
- `uniformPdf(x, min = 0, max = 1)` ve `uniformCdf(...)`

Kesikli dağılım sayıları tamsayı olmalıdır, olasılıklar `[0, 1]` aralığındadır ve dağılım parametreleri doğrulanır. `normalCdf` hata fonksiyonuna sayısal bir yaklaşım kullanır.

Uygulama `src/istat/probability/` altında dağılıma göre ayrılmıştır: `normal.ts`, `binomial.ts`, `poisson.ts`, `uniform.ts` ve `special.ts` içindeki ortak sayısal yardımcılar. Klasörün `index.ts` dosyası mevcut düz ve ad alanı dışa aktarımlarını korur.

```ts
import { binomialPmf, normalCdf, poissonPmf, uniformCdf } from "./src/istat";

normalCdf(0);                 // yaklaşık 0.5
binomialPmf(2, 5, 0.5);      // 0.3125
poissonPmf(2, 3);             // yaklaşık 0.22404
uniformCdf(0.25, 0, 2);      // 0.125
```

## Korelasyon ve regresyon

Dışa aktarımlar: `covariance`, `pearson`, `spearman`, `linearRegression` ve `polynomialRegression`.

İki serili fonksiyonlar eşit uzunlukta girdiler gerektirir. `covariance(x, y, sample = true)` varsayılan olarak örnek kovaryansını kullanır. Doğrusal ve polinom regresyon, `r2` değeri ve `predict(x)` yöntemi olan model nesneleri döndürür. Doğrusal regresyon ayrıca `slope` ve `intercept` döndürür; polinom regresyon katsayıları sabit terimden yukarıya doğru sıralı döndürür.

```ts
import { linearRegression, pearson, polynomialRegression } from "./src/istat";

const x = [1, 2, 3, 4];
const y = [3, 5, 7, 9];

pearson(x, y);                       // 1
linearRegression(x, y).predict(5);   // 11
polynomialRegression(x, y, 1).r2;   // 1
```

## Veri içe ve dışa aktarma

`io` ad alanı ve düz dışa aktarımlar `readData`, `readCsv`, `readXlsx`, `readJson`, `writeData`, `writeCsv`, `writeXlsx`, `writeJson` ve `column` sağlar. Göreli yollar `process.cwd()` üzerinden çözülür. `readData` ve `writeData` CSV, XLSX/XLS veya JSON biçimini dosya uzantısından çıkarır. CSV ve elektronik tablo okuyucuları varsayılan olarak ilk satırı başlık kabul ederek satır kayıtları döndürür; bunun yerine diziler almak için `header` argümanına `false` geçin. `readXlsx` isteğe bağlı bir çalışma sayfası adı veya sıfır tabanlı indeks kabul eder (varsayılan: ilk sayfa). `column(rows, key)` bir kayıt alanını adıyla veya bir dizi satırı sütununu 1 tabanlı sayısal indeksle çıkarır.

```ts
import { column, mean, readData, writeData } from "./src/istat";

const rows = readData("examples/measurements.csv");
mean(column(rows, "score") as number[]); // 15.65
writeData("clean.csv", rows);
```

Yazıcılar bir kayıt dizisini, bir satır dizisini veya tek bir kaydı kabul eder. Kayıt anahtarları, `header` `false` olmadıkça başlık satırını oluşturur. `writeXlsx(path, data, { sheet: "Scores" })` çalışma sayfası adını seçer. Her yazıcı `Saved <FORMAT> to <path>` biçiminde bir onay metni döndürür.

`readJson(path)` ayrıştırılmış JSON değerini döndürür. Dosya erişimi, desteklenmeyen uzantılar, geçersiz JSON ve eksik sütunlar hata fırlatır.

## Eksik veri

Eksik veri yardımcıları `number`, `null` veya `undefined` değerleri içeren vektörleri kabul eder; sayısal olmayan hücreler eksik sayılır.

- `isnan(value)` yalnızca `NaN` için `true` döndürür; `isna(value)` ayrıca `null` ve `undefined` değerlerini eksik sayar. Her ikisi de vektörlerde ve matrislerde öğe bazında çalışır.
- `dropna(data)` eksik girişleri veya eksik giriş içeren matris satırlarını kaldırır.
- `fillna(data, value)` eksik girişleri `value` ile değiştirir.
- `nancount`, `nanmean`, `nanmedian`, `nansum`, `nanmin`, `nanmax`, `nanvariance` / `nanvar`, `nanstdev` / `nanstd` ve `nanquantile` eksik girişleri yok sayar.

```ts
import { dropna, fillna, nanmean, isna } from "./src/istat";

const values = [2, Number.NaN, 4, 6];
isna(values);        // [false, true, false, false]
dropna(values);      // [2, 4, 6]
fillna(values, 0);   // [2, 0, 4, 6]
nanmean(values);     // 4
```

Geçerli değer kalmadığında `nanmean`, `nanmedian`, `nanvariance`, `nanstdev` ve `nanquantile` `NaN` döndürür; `nansum` `0` döndürür; `nanmin` ve `nanmax` `RangeError` fırlatır.

## Zamanlama ve kıyaslama

`time` ad alanı ve düz dışa aktarımlar `now`, `tic`, `toc` ve `benchmark` sağlar. `now()` ve `tic()` milisaniye cinsinden monoton yüksek çözünürlüklü zaman damgaları döndürür; `toc(start)` geçen saniyeleri döndürür. `benchmark(callback, iterations = 100, warmup = 1)` senkron bir geri çağırmayı tekrar tekrar çağırır ve toplam, ortalama, medyan, minimum ve maksimum milisaniyeler ile saniyedeki işlem sayısını içeren bir `BenchmarkResult` döndürür. Isınma çağrıları ölçümlere dahil edilmez ve geri çağırma hataları yayılır.

```ts
import { benchmark, mean, time } from "./src/istat";

const result = time.benchmark(() => mean([1, 2, 3]), 1000, 10);
result.meanMs;
```

## Akış (streaming)

`MeanAccumulator` ve `VarianceAccumulator`, değerler geldikçe istatistikleri günceller. İkisi de `add(value)` ve `count` sunar; `add` yöntemi zincirlenebilir. Herhangi bir değer eklenmeden önce `MeanAccumulator.mean` değeri `NaN`'dir.

`VarianceAccumulator(sample = true)`; `mean`, `variance` ve `stdev` sunar. Tek geçişli yardımcılar `meanStream(iterable)` ve `varianceStream(iterable, sample = true)` herhangi bir `Iterable<number>` kabul eder.

```ts
import { MeanAccumulator, VarianceAccumulator } from "./src/istat";

const mean = new MeanAccumulator().add(10).add(20).add(30).mean; // 20
const variance = new VarianceAccumulator(false);
[2, 4, 4, 4, 5, 5, 7, 9].forEach((value) => variance.add(value));
variance.variance; // 4 (popülasyon varyansı)
```

## Sıralama ve seçim

- `numericSort(data, ascending = true)` sıralanmış bir kopya döndürür ve girdiyi değiştirmez.
- `quickselect(array, k)`, sıfır tabanlı `k` için `k`'ıncı en küçük öğeyi döndürür. Verilen diziyi değiştirebilir.

## SVG grafikler

`histogramToSvg(bins, options?)`, `lineToSvg(points, options?)`, `barToSvg(labels, values, options?)` ve `scatterToSvg(points, options?)` bağımsız SVG metinleri döndürür. Çizgi ve saçılım noktaları `[x, y]` demetleridir. Çubuk değerleri negatif olabilir ve sıfıra göre çizilir. `SvgChartOptions`; `width`, `height`, `padding`, `title`, `xLabel`, `yLabel`, `fill`, `stroke` ve `fontSize` destekler.

```ts
import { barToSvg, histogram, histogramToSvg, lineToSvg } from "./src/istat";

const bins = histogram([1, 2, 2, 3, 4], { bins: 4 });
const svg = histogramToSvg(bins, {
  title: "Distribution",
  xLabel: "Value",
  yLabel: "Count",
});

lineToSvg([[1, 3], [2, 5], [3, 4]], { title: "Trend" });
barToSvg(["A", "B", "C"], [4, 7, 2], { title: "Counts" });
```

## Ad alanları ve türler

Giriş noktası `descriptive`, `correlation`, `regression`, `streaming`, `sorting`, `internal`, `render`, `matrix`, `probability`, `io` ve `time` ad alanlarını dışa aktarır. Ayrıca `Data`, `Bin`, `BenchmarkResult`, `DescriptiveSummary`, `LinearRegressionResult` ve `PolynomialRegressionResult` dahil olmak üzere genel fonksiyonları ve türleri yeniden dışa aktarır.

Uygulama modülleri `src/istat/` altında düzenlenmiştir; ilgili `index.ts` dosyaları karşılık gelen ad alanı dışa aktarımlarını tanımlar.

## Ek istatistik yöntemleri

Kütüphane `anovaOneWay`, `chiSquareTest`, `chiSquareIndependence`,
`mannWhitneyU`, `bootstrapCI`, `normalQuantile`, `regressionDiagnostics`,
`normalQQPoints`, `residualPlotToSvg` ve `qqPlotToSvg` fonksiyonlarını dışa aktarır.

```ts
import { anovaOneWay, bootstrapCI, median, regressionDiagnostics, residualPlotToSvg } from "./src/istat";
anovaOneWay([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
bootstrapCI([1, 2, 4, 8], median, { resamples: 2000, level: 0.95, seed: 42, method: "percentile" });
regressionDiagnostics([1, 2, 3, 4], [1, 3, 2, 5]);
residualPlotToSvg([1, 2, 3, 4], [1, 3, 2, 5], { theme: "dark" });
```

Kütüphanenin bootstrap fonksiyonu, dildeki sıralı argümanlar yerine
`BootstrapOptions` nesnesi kabul eder. Özel rastgele sayı kaynağı için [0, 1)
aralığında değer döndüren `random: () => number` kullanılabilir; `random` ve
`seed` birlikte verilmez. `anova` takma adı ile `plotResiduals`/`plotQQ` adları
dile aittir; TypeScript tarafında `anovaOneWay` ve SVG fonksiyonlarını kullanın.
İmzalar, sonuç alanları, varsayımlar ve sınırlar için
[dil referansına](language.md#ek-çıkarım-yöntemleri-ve-tanılama) bakın.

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
