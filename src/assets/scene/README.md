# Sahne Dokuları (T4)

Bu klasör, Balıkhane'nin 3D sahnesi için Gemini (`image-generator` / Nano Banana) ile üretilen döşenebilir (seamless tileable) stilize dokuları ve üretim kayıtlarını içerir.

## Üretim Yöntemi

- **Araç / Model:** Gemini tabanlı `image-generator` (Nano Banana)
- **Stil:** `src/three/scenery.ts` ve `src/three/models.ts` dosyalarındaki low-poly kıyı köyü renk paletiyle uyumlu, el boyaması stilize (hand-painted stylized), üstten ortografik (`flat top-down orthographic`), yönsüz dağınık ışık (`even diffuse lighting`), kenarlarda kesintisiz döşenebilir (`seamless tileable`).
- **Hedef Bütçe:** 4 doku toplam ≤ 1.5 MB (her biri ~350 KB altı JPEG).

## Dokular ve Promptlar

### 1. Arazi Çimi — `terrain-grass.jpg`
- **Üretilen dosya:** `/home/arda/.gemini/antigravity-cli/brain/c7824029-875b-41c3-aea3-dbe87dd66abf/terrain_grass_1797397528960.jpg`
- **Prompt:**
  > Generate a seamless tileable stylized hand-painted 3D game texture for coastal meadow grass terrain. Style: Cozy low-poly 3D fishing village game (like Animal Crossing / Sea of Thieves stylized hand-painted aesthetic). Flat top-down orthographic view, even diffuse lighting, no directional shadows, no borders, seamlessly tileable on all edges. Colors: Warm lush meadow greens (#5fa648, #8fcf63, #4f9440) with very subtle stylized grass blade tufts and tiny warm earth/clover speckles. Clean, readable, not photorealistic.

### 2. Ahşap Kalas — `wood-planks.jpg`
- **Üretilen dosya:** `/home/arda/.gemini/antigravity-cli/brain/c7824029-875b-41c3-aea3-dbe87dd66abf/wood_planks_v2_1797397548355.jpg`
- **Prompt:**
  > Generate a seamless tileable stylized hand-painted 3D game texture for weathered wooden planks (used for fishing piers, crates, and cabin trim). Style: Cozy low-poly 3D fishing village game, stylized hand-painted aesthetic. Flat top-down orthographic view, even diffuse lighting, no directional shadows, no borders, seamlessly tileable horizontally and vertically. Colors: Warm golden-brown and weathered oak wood tones (#9c6936, #a36f3c, #b07a45, #bb8650) with clean stylized wood grain lines, plank gaps, and subtle iron nail dots. Clean, readable, not photorealistic.

### 3. Kıyı Taşı / Arnavut Kaldırımı — `stone-cobble.jpg`
- **Üretilen dosya:** `/home/arda/.gemini/antigravity-cli/brain/c7824029-875b-41c3-aea3-dbe87dd66abf/stone_cobble_texture_1797397527171.jpg`
- **Prompt:**
  > Generate a seamless tileable stylized hand-painted 3D game texture for coastal stone / cobblestone (used for building foundations, paths, and rocky cove areas). Style: Cozy low-poly 3D fishing village game, stylized hand-painted aesthetic. Flat top-down orthographic view, even diffuse lighting, no directional shadows, no borders, seamlessly tileable on all edges. Colors: Cool-neutral coastal grey stones (#6f777c, #8d8a84, #9aa0a4, #a9b1b5) with soft chiseled facets and subtle sandy-warm mortar lines. Clean, readable, not photorealistic.

### 4. Kiremit Çatı — `roof-tiles.jpg`
- **Üretilen dosya:** `/home/arda/.gemini/antigravity-cli/brain/c7824029-875b-41c3-aea3-dbe87dd66abf/roof_tiles_1797397550167.jpg`
- **Prompt:**
  > Generate a seamless tileable stylized hand-painted 3D game texture for terracotta clay roof tiles / shingles (used for coastal village cottages and guild hall roofs). Style: Cozy low-poly 3D fishing village game, stylized hand-painted aesthetic. Flat top-down orthographic view, even diffuse lighting, no directional shadows, no borders, seamlessly tileable on all edges. Colors: Warm Mediterranean terracotta red-orange tones (#a9412f, #c9553d, #d9694f) with clean overlapping curved/scalloped shingle rows and subtle weathered highlights. Clean, readable, not photorealistic.

---

## Eksik Assetler İçin Gemini Üretim Tarifleri (T3)

> **Durum Notu:** Aşağıdaki varlıkların hiçbiri henüz üretilmemiştir (`eksik`). Üretilene kadar sahnede `wall` dokusu `src/three/textures.ts` içinde 1×1 beyaz yedek dokuya düşer; arayüz ikonları ise `src/App.tsx`, `src/ui/Panels.tsx` ve `src/data/balance.ts` içinde emoji olarak gösterilir.

### Eksik Sahne Dokusu

#### 5. Sıvalı Bina Duvarı (`wall`) — `wall-plaster.jpg`
- **Durum:** Üretilmedi (eksik)
- **Dosya adı:** `wall-plaster.jpg`
- **Hedef klasör:** `src/assets/scene/`
- **Boyut ve format:** `1024×1024` px (veya `512×512` px), JPEG (≤ 350 KB), **dikişsiz / kesintisiz döşenebilir (`seamless tileable`)**
- **Not:** `src/three/models.ts` içinde duvarlar `o.wall` rengiyle (`0xf3e6cb`, `0xe6eef2`, `0x9aa0a6`, `0xf1e3c6` vb.) çarpıldığı için doku açık nötr/krem tonda olmalıdır.
- **Kopyalanabilir Gemini Promptu:**
