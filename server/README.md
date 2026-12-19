# Balıkhane çok oyunculu sunucusu

Tek Node süreci: `/api` (HTTP JSON), `/ws` (WebSocket), istenirse `dist/` statik servisi. İstemci kodu `src/net/` altındadır; varsayılan olarak aynı origin'deki `/api` ve `/ws`'e bağlanır (`npm run build`, sonra `STATIC_DIR=dist npm run server`). Vite ile geliştirirken: `CORS_ORIGIN=http://localhost:5173 npm run server` ve `VITE_SERVER_URL=http://127.0.0.1:4180 npm run dev`.

## Kurulum ve çalıştırma

Node 22.24+ gerekir (`node:sqlite` bayraksız).

```sh
npm ci
npm run server        # http://127.0.0.1:4180
npm run server:dev    # dosya değişince yeniden başlar
npm run server:test   # tip kontrolü + uçtan uca test (geçici DB, rastgele port)
```

## Ortam değişkenleri

| Ad | Varsayılan | Açıklama |
|---|---|---|
| `PORT` | `4180` | dinlenecek port |
| `HOST` | `127.0.0.1` | dinlenecek adres (ağa açmak için Tailscale IP'si) |
| `DB_PATH` | `server/data/balikhane.db` | SQLite dosyası |
| `STATIC_DIR` | boş (kapalı) | örn. `dist`: derlenmiş oyunu aynı porttan sunar |
| `CORS_ORIGIN` | boş (kapalı) | geliştirmede Vite adresi, örn. `http://localhost:5173` |

## Protokol

HTTP (`Authorization: Bearer <token>`, register/login hariç):

| Uç | Gövde |
|---|---|
| `POST /api/register`, `POST /api/login` | `{username, password}` → `{token, user}` |
| `GET /api/worlds` | → `{worlds}` |
| `POST /api/worlds` | `{name, sahipYokkenGirilebilir?}` → `{world}` |
| `POST /api/worlds/join` | `{code}` → `{world}` |
| `PATCH /api/worlds/:id` | `{name?, sahipYokkenGirilebilir?}` (yalnızca sahip) |
| `POST /api/worlds/:id/leave` | → `{deleted}`; sahiplik en eski üyeye geçer, son üyede dünya silinir |

WebSocket `/ws?world=ID&token=T` (401: oturum yok, 403: üye değil ya da sahip yokken kapalı):

- istemci → `{t:'cmd', name, args}`; adlar ve argümanlar `server/commands.ts` beyaz listesinden geçer.
  `build` yalnızca bina id'si alır; `transfer`'in 4. argümanı fonksiyon yerine `'raw'` olabilir.
- istemci → `{t:'pos', p:[x, y, z, yon]}`; ~8 Hz, yalnızca bellekte tutulur.
- istemci → `{t:'boat', action:'board'|'leave'}` veya kaptan için `{t:'boat', action:'steer', x, z}`; iskele, kaptanlık, gövde kapasitesi ve seyir hızı sunucuda doğrulanır.
- sunucu → `{t:'pos', players:[{id, name, hat, p}]}`; alıcı dışındaki oyuncular, en fazla 100 ms'de bir birleştirilerek.
- sunucu → `{t:'snap', shared, players, members, boat, seq, personal?}`; `players` bağlı olanlar, `members` tüm üyeler, `boat` ortak gemi durumu; `personal` girişte ve kullanıcının kendi komutundan sonra gelir.
- sunucu → `{t:'boat', boat, event?}`; `hookRecovered` olayı hareket sırasında yolcu oltasının yem kaybı olmadan toplandığını bildirir.
- sunucu → `{t:'reject', name, reason}`; reason: `gecersiz`, `yetki`, `yalniz-sahip`, `uygulanamadi`, `hata` ve gemi için `dolu`, `iskele-degil`, `kaptan-degil`, `hareket-ediyor`, `gemide-degil`.
- kapanış kodları: `4001` üyelik bitti, `4003` sahip yok, `4004` dünya dolu (8 oyuncu), `1001` sunucu kapanıyor.

`POST /api/feedback` (oturumsuz, yalnız bu yol): `{kind:'hata'|'oneri', text ≤1000, info}` → `feedback/oneriler.jsonl` (`FEEDBACK_DIR` ile değişir, 600 izinli, git'e girmez). Gövde ≤8 KB, IP başına dakikada 3 kabul. Raporları okumak: `npm run geribildirim` (son 20).
Port 4174 şu an `vite preview` ile statik sunuluyor; Bildir düğmesinin sunucuya ulaşması için o portta `HOST=127.0.0.1 PORT=4174 STATIC_DIR=dist npm run server` çalıştırılmalı (statik önizleme yerine). Ulaşılamazsa oyun metni yerelde saklar ve "Kopyala" düğmesi sunar.

Ortak/kişisel alan ayrımı `server/split.ts` başında belgelidir.

## Notlar

- Parolalar scrypt ile, oturum token'ları sha256 ile saklanır. URL'ler loglanmaz; önüne ters vekil konursa `/ws` sorgu dizesindeki token'ı access log'a yazmadığından emin ol.
- Hız sınırı bağlantı IP'sine bakar; ters vekil arkasında herkes aynı IP görünür.
- Bağlı oyuncusu olan dünya 12 sn'de bir ve kapanışta kaydedilir; boş dünya tick almaz, diske yazmaz.

## systemd --user birimi (örnek, etkinleştirilmedi)

`~/.config/systemd/user/balikhane-mp.service` (yolları kendine göre düzelt):

```ini
[Unit]
Description=Balıkhane çok oyunculu sunucusu
After=network.target

[Service]
WorkingDirectory=%h/ardai-projects/balik-oyunu-mp
Environment=PORT=4180
Environment=HOST=127.0.0.1
Environment=DB_PATH=%h/.local/share/balikhane-mp/balikhane.db
Environment=STATIC_DIR=dist
ExecStart=/usr/bin/env node --import tsx server/index.ts
Restart=on-failure
RestartSec=5
MemoryMax=300M

[Install]
WantedBy=default.target
```

```sh
systemctl --user daemon-reload
systemctl --user enable --now balikhane-mp
```

`node` systemd'nin PATH'inde değilse `ExecStart`'a tam yolunu yaz (`command -v node`).
