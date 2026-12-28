# Dolab mobil tətbiqi (iOS və Android)

Tətbiq saytın öz səhifələrini telefonun içində işlədir ([Capacitor](https://capacitorjs.com)), üstünə telefonun
imkanlarını əlavə edir: kamera, paylaşma, Google ilə təhlükəsiz giriş, "geri" düyməsi, internetsiz xəbərdarlıq.
Məlumat bazası saytla eynidir, ona görə elan, mesaj və profillər hər iki yerdə eyni görünür.

| Fayl | Nə edir |
|---|---|
| `build.mjs` | saytın səhifələrini `www/`-ya yığır (admin panel tətbiqə düşmür) |
| `src/app.js`, `src/app.css` | telefon imkanları və telefon üslubu |
| `test/run.mjs` | məntiq testləri (saxta telefon və saxta baza) |
| `test/*-smoke.sh` | emulyatorda açılış yoxlaması (GitHub Actions) |

```
npm ci            # Node 24+
npm test          # əvvəlcə: npm run build
npm run sync      # sayt dəyişəndən sonra
npx cap open ios  # Xcode (Mac)
npx cap open android
```

**Bir dəfəlik ayar:** Supabase → Authentication → URL Configuration → Redirect URLs siyahısına
`store.dolab.app://auth` əlavə edilməlidir, yoxsa Google ilə giriş tətbiqə qayıtmır.

**Mağazalara göndərməzdən əvvəl qalanlar:** hesabı tətbiqdən silmək, elan/istifadəçi haqqında şikayət və
bloklama, iPhone üçün Apple ilə giriş, push bildirişləri, VIP ödənişi (hazırda tətbiqdə gizlidir).
