# BACKLOG

- [ ] T1 | Yol haritası Y1 | M | Coder | kabul: docs/YOL-HARITASI.md içindeki Y1 maddesinin tüm istekleri uygulanmış (başlamadan CLAUDE.md, DECISIONS.md ve yol haritası okunur, DECISIONS.md "Olmasın" listesine girilmez); yeni satın alınanlar tools/denge-katalog.ts'te, yeni uğraş ve gelirler tools/denge-oyuncu.ts'te; eski kayıtlar, inciler ve yetenekler korunur; tools/denge-kurallari.ts değişmez, gerekirse yalnız src/data/balance.ts sayıları ayarlanır; 300 satırı aşan dosyalara yalnız küçük yama yapılır, yeni mantık ayrı modüle yazılır; src/changelog.ts sürüm notu var; npm run build ve npm run denge geçer
- [ ] T2 | Yol haritası Y2 | M | Coder | kabul: Y2 maddesinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; sürüm notu eklenmiş; npm run build ve npm run denge geçer
- [ ] T3 | Yol haritası Y3 | M | Coder | kabul: Y3 maddesinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; sürüm notu eklenmiş; npm run build ve npm run denge geçer
- [ ] T4 | Yol haritası Y4 | M | Coder | kabul: Y4 maddesinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; sürüm notu eklenmiş; npm run build ve npm run denge geçer
- [ ] T5 | Yol haritası Y5 | M | Coder | kabul: Y5 maddesinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; sürüm notu eklenmiş; npm run build ve npm run denge geçer
- [ ] T6 | Yol haritası Y6 | M | Coder | kabul: Y6 maddesinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; sürüm notu eklenmiş; npm run build ve npm run denge geçer
- [ ] T7 | Yol haritası Y7 | M | Coder | kabul: Y7 maddesinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; sürüm notu eklenmiş; npm run build ve npm run denge geçer
- [ ] T8 | Yol haritası Y8 | M | Coder | kabul: Y8 maddesinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; sürüm notu eklenmiş; npm run build ve npm run denge geçer
- [ ] T9 | Yol haritası Y9 | M | Coder | kabul: Y9 maddesinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; sürüm notu eklenmiş; npm run build ve npm run denge geçer
- [ ] T10 | Yol haritası Y10 ve Y11 | L | Coder | kabul: Y10 ve Y11 maddelerinin tüm istekleri uygulanmış; T1'deki denge kataloğu/oyuncu, kayıt uyumu, dosya boyutu ve dokunulmaz kural dosyası şartları sağlanır; her iki madde için sürüm notu eklenmiş; npm run build ve npm run denge geçer

ek-kontrol: kayıt, kayit => npm run test:kayit

- [ ] T11 | bitti mi? | S | Coder | kabul: kullanıcının sohbetten yazdığı istek yerine getirildi: bitti mi?
- [ ] T12 | şuanki durum ne? | S | Coder | kabul: kullanıcının sohbetten yazdığı istek yerine getirildi: şuanki durum ne?

## Tur 3
- [ ] T12 | Y2 eksik denetimi | S | Analyst | kabul: docs/YOL-HARITASI.md'deki Y2 maddeleri mevcut kodla tek tek karşılaştırılmış, analiz/T12.md'de her madde "var/eksik" olarak dosya kanıtıyla yazılmış; Y2'ye ait zorunlu denge ölçütleri ve sürüm notu eksikleri de belirtilmiş
- [ ] T13 | Y2 eksiklerini tamamla | M | Coder | kabul: analiz/T12.md'deki eksik Y2 maddeleri küçük yamalarla uygulanmış (yeni satın alınanlar tools/denge-katalog.ts'te, yeni gelirler tools/denge-oyuncu.ts'te), denge yalnızca src/data/balance.ts sayılarıyla ayarlanmış, tools/denge-kurallari.ts değişmemiş, eski kayıtlar korunmuş, sürüm notu eklenmiş; eksik yoksa kod değiştirilmeden bu durum raporlanmış

## Claude incelemesi
- [ ] T14 | İnceleme: T12.md'ye tam Y2 denetim raporunu yaz | S | Coder | kabul: `analiz/T12.md` özet yerine raporun kendisini içeriyor; `docs/YOL-HARITASI.md`'deki her Y2 maddesi ayrı satırda "var/eksik" ve dosya:satır kanıtıyla yazılmış, koda dokunulmamış
- [ ] T15 | İnceleme: T12.md'ye denge ölçütleri, sürüm notu ve risk bölümlerini ekle | S | Coder | kabul: `analiz/T12.md` Y2'ye ait zorunlu denge ölçütlerini, `src/changelog.ts` sürüm notu eksiğini ve özette anılan "Bölüm 5" risklerini (`SUB_MAX`, `classCap`, mini oyun formül taşmaları) dosya kanıtlarıyla içeriyor; var olmayan bölüme veya dosyanın kendisine atıf kalmamış
