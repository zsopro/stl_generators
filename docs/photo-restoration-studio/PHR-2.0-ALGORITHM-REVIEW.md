# PHR 2.0 – Teljes algoritmus- és technológiai felülvizsgálat

Dátum: 2026-12-27  
Repo: `zsopro/stl_generators`  
Ág: `feature/multicolor-3mf`  
Kapcsolódó terv: `PHR-2.0-ROADMAP.md`, `2.0 szakaszok.md`  
Állapot: **FELÜLVIZSGÁLATI DÖNTÉSTERV – benchmark előtt; implementációt nem igazol**

## 1. Cél és döntési szabály

A felülvizsgálat célja nem a képességek elhagyása, hanem a redundáns megvalósítások, az indokolatlanul önálló felhasználói eszközök és az elavult alapértelmezett útvonalak kiszűrése. A képességkatalógus teljes marad, de nem minden belső műveletből készül külön UI-funkció vagy külön algoritmusimplementáció.

Minden tétel az alábbi besorolások egyikét kapja:

- **A – Alapértelmezett modern útvonal:** ezt kell elsőként prototipizálni és benchmarkolni.
- **B – Speciális/diagnosztikai képesség:** ritka vagy szűk feladatra kell, nem általános alapművelet.
- **C – Belső primitív:** szükséges építőelem, de nem önálló felhasználói funkció.
- **D – Referencia/tartalék:** egyszerű, determinisztikus, gyors vagy jól magyarázható baseline; csak indokolt esetben fut.
- **E – Opcionális tanult/AI-adapter:** külön hozzájárulás, súly/licenc-ellenőrzés, provenance és QA mellett.
- **F – Nem külön fejlesztendő / összevonandó:** a képesség egy modernebb, általánosabb komponens része legyen; külön implementáció csak bizonyított előny esetén.
- **G – Kutatási jelölt:** ígéretes, de még nincs elég bizonyíték a termékbe emeléshez.

A „modern” nem egyenlő azzal, hogy neurális. A determinisztikus módszer megtartandó, ha pontosabb, gyorsabb, kiszámíthatóbb, kisebb erőforrásigényű, auditálhatóbb, vagy egy speciális inputnál a tanult modellnél jobb. Sem algoritmus, sem könyvtár nem kerülhet be pusztán népszerűsége alapján.

## 2. Fontos architekturális szétválasztás

A jelenlegi listában négy eltérő kategória keveredik; ezeket a regiszterben külön kell kezelni:

1. **Felhasználói képesség:** pl. karc eltávolítása, színhelyreállítás, perspektíva-korrekció.
2. **Algoritmus/algoritmuscsalád:** pl. BM3D, Richardson–Lucy, Telea, Retinex.
3. **Alapművelet/primitív:** pl. küszöbölés, konvolúció, morfológia, csatornakeverés, hisztogram.
4. **Futtatókörnyezet/könyvtár/adatkészlet:** pl. OpenCV.js, Photon, ONNX Runtime Web, SIDD.

Egy külső könyvtár nem algoritmus, és nem feltétlenül jobb minőségű megoldás. Az OpenCV.js, Photon és libvips elsősorban végrehajtási/operátorréteg; az ONNX Runtime Web modellruntime; a G'MIC és ImageMagick széles eszköztár; a SIDD és PIPAL adatkészlet/benchmark. Ezeket nem szabad egymással minőségi algoritmusként összehasonlítani.

## 3. Teljes képességcsoportonkénti döntési felülvizsgálat

### 3.1. Bemenet, dekódolás, RAW, szkenner – 2.0-04, 2.0-12

| Meglévő tétel | Döntés | Indoklás / cél |
|---|---|---|
| JPEG, PNG, TIFF, BMP, WebP, HEIF/HEIC, AVIF, GIF | A | Kötelező formátum- és dekóderréteg; nem restauráló algoritmus. |
| JPEG XL, JPEG 2000, OpenEXR, DICOM | B | Csak a célközönség és valós fájltesztek alapján támogatott speciális formátum. |
| RAW/DNG, Bayer/X-Trans | A/B | Fontos, de kamera- és szenzorfüggő; LibRaw/RawSpeed dekóderadapter és demosaic pipeline kell. |
| Bilinear demosaic | D | Gyors baseline/preview, nem általános minőségi alapértelmezés. |
| VNG, AHD, DCB | D/B | Referencia és kamera-specifikus alternatívák; összevetendők korszerűbb demosaic modellekkel. |
| Modern joint denoising+demosaicing (JDD) | A/E | A RAW zaj és CFA mintavételezés együtt kezelendő; 2025-ös valós benchmarkok alapján külön prototípus. |
| Black/white level, white balance, lens shading, hot/dead pixel | A | Fizikai szenzoradatból számítható, determinisztikus korrekciók; nem helyettesítendők általános AI-javítással. |
| Shot/read/Poisson-Gaussian/CFA zajmodellek | A | Diagnosztika és zajcsökkentés feltételei; a modell kalibrációja fontosabb, mint sok külön szűrő. |
| Flat-field, dark-frame, scanline/CCD/CIS korrekció | B | Forrásspecifikus, mérhető szkenner/RAW korrekció; megtartandó. |
| Veszteséges transzkódolás és generációbecslés | B | Proveniencia/diagnosztika, nem javító művelet. |

**Döntés:** nem építünk saját, minden formátumot kezelő dekódert. Adapterréteg + validált formátumlista; RAW esetén LibRaw legyen a teljesebb referenciapont, RawSpeed csak dekódolási/gyorsítási alternatíva. A demosaic választás külön benchmark, mert az egyszerű interpoláció nem egyenértékű a zajtudatos joint megoldással.

### 3.2. Képelemzés, statisztika, frekvencia, él és tartalom – 2.0-05/06

| Meglévő tétel | Döntés | Indoklás / cél |
|---|---|---|
| Hisztogram, percentilis, clipping, variancia, korreláció, entrópia | A/C | Olcsó, determinisztikus diagnosztikai primitívek; maradnak a motorban, nem külön UI-eszközök. |
| Fourier, DCT, wavelet, Laplacian pyramid | B/C | Különböző feladatokhoz eltérő reprezentációk; nem kell mindegyiket minden képen futtatni. |
| Wavelet packet, cepstrum, autocorrelation, phase correlation | B/G | Speciális periodikus zaj, blur, regisztráció és frekvenciaelemzés esetén. |
| GLCM, LBP, Gabor, HOG | D/B | Klasszikus jellemzők; egyszerű baseline vagy célzott textúra/iránydiagnosztika. Ne legyenek párhuzamos, általános „AI nélküli felismerő” termékfunkciók. |
| Sobel, Scharr, Canny, LoG | C/D | Gyors élprimitívek; egymás alternatívái, feladattól függő választással. |
| Phase congruency, ridge/valley, steerable filters | B | Nehezen látható struktúrák, karcok, textúrák és irányok esetén hasznosak. |
| Connected components, watershed, Hough, RANSAC | C/B | Maszkok, geometria és alakfelismerés belső eszközei; nem általános képjavítók. |
| Superpixels, K-means, mean shift, graph cut, GrabCut | D/B | Interaktív szegmentálás és maszkindítás; egyetlen adaptív szegmentáló szolgáltatás mögé rendezendők. |
| SIFT/ORB | D/B | Feature-alapú illesztéshez, többképes regisztrációhoz; nem kell minden pipeline-ban. |
| Arc/landmark/bőr/haj/szem/száj, OCR, horizont/perspektíva | A/B | Tartalomvédelmi és célzott diagnosztikai alrendszerek; confidence és kézi korrekció szükséges. |
| Mélység/réteg becslése | G/E | Bizonytalanságot hordoz; csak külön feladatra, nem tényként kezelve. |

**Döntés:** a Sobel/Canny/LoG, Gabor/HOG/LBP és különböző klaszterezők maradjanak belső alternatívák, de ne legyenek mindegyikből külön felhasználói funkció. A diagnosztikai motor feladat szerint válasszon.

### 3.3. Tónus, fényesség, szín, háttér – 2.0-07

| Meglévő tétel | Döntés | Indoklás / cél |
|---|---|---|
| White/black point, auto-levels, percentile stretch, gamma, tone curve | C/D | Alapvető tónusprimitívek; összevont „Tónus és fény” eszköz, nem külön algoritmusmenü. |
| Globális/lokális kontraszt, CLAHE | A/B | CLAHE hasznos lokális kontrasztjavításra, de halo/noise erősítést mérni kell; nem automatikus minden képen. |
| Rolling Ball background | D/B | Jó háttér/egyenetlen megvilágítás becslő bizonyos képtípusokra; nem univerzális fotórestauráló. |
| Retinex / illumination-reflectance decomposition | A/B | Modern lokális megvilágítási útvonal jelöltje; összevetendő egyszerű háttérbecsléssel és tanult low-light modellekkel. |
| Gray-world, max-RGB, shades-of-gray | D/C | White balance baseline-ok; a felhasználónak nem kell három külön kapcsoló. |
| Chromatic adaptation, ICC, gamut mapping/proofing | A | Színhelyes pipeline alapja; nem helyettesíthető egy neurális színjavítóval. |
| Lab color transfer, histogram matching, referencia-paletta | B | Kontrollált referenciaalapú színezéshez hasznos; bőrtónus és lokális tartalomvédelmi kapu szükséges. |
| Szelektív szín, bőrtónus- és színzaj-védelem | A/B | Felhasználói cél és régióvédelmi képesség; közös maszkoló/színkorrekciós motorral. |
| Delta E 2000, Delta E ITP, CAM16-UCS | C/B | Mérési modellek, nem javító algoritmusok. CIEDE2000 legyen az alap referenciametrika; más modellek csak indokolt HDR/perceptuális esetben. |
| HDR/dual-exposure tone fusion | B | Több expozíciós bemenet esetén, nem egyetlen JPEG-ből hiányzó adat visszanyerésére. |
| Fekete-fehér színezés | E/B | A szemantikai színbecslés nem determinisztikus; klasszikus referencia-paletta csak ott, ahol van forrásbizonyíték. AI külön hozzájárulással. |

**Külön döntés a „kék árnyalat” példára:** a kék/színárnyalat kiválasztása nem külön restauráló algoritmus. Egy általános, színkezelt színkorrekciós eszköz paramétere legyen. A színcsatorna-műveletet nem kell minden árnyalatra külön lefejleszteni.

### 3.4. Zajcsökkentés, szemcse, felülettisztítás – 2.0-08

| Meglévő tétel | Döntés | Indoklás / cél |
|---|---|---|
| Median/adaptive median | D/C | Impulzuszajra és hot pixelre gyors baseline; textúrát károsíthat, ezért nem általános default. |
| Gaussian | C/D | Alap simító primitív/preview; fotórestaurálásnál önálló zajcsökkentőként ritkán első választás. |
| Bilateral/guided filter | A/D | Edge-preserving klasszikus baseline; lokális zaj és textúra esetén hasznos. |
| Non-Local Means | D | Jó klasszikus referenciamódszer, de gyakran költséges; benchmark dönti el, marad-e runtime alternatíva. |
| Wiener denoising | B/D | Ismert zajstatisztika/frekvenciatér esetén; különösen hasznos referencia és speciális zajprofil. |
| Perona–Malik anisotropic diffusion | D/B | Klasszikus alternatíva, de paraméterérzékeny; nem alapértelmezett. |
| TV/TGV | B | Regularizált rekonstrukció, zajcsökkentés és deblur; részletvesztés/„staircasing” ellenőrzendő. |
| Wavelet thresholding | D/B | Nem dobjuk el: gyors és jól kontrollálható frekvenciaalapú baseline, de nem általános legjobb. |
| BM3D/BM4D | A/D | Erős klasszikus, nem tanult referencia; BM3D 2D fotókhoz, BM4D csak valódi térbeli/időbeli adatokhoz. |
| Sparse coding/dictionary learning | G/D | Kutatási/baseline módszer; modern neurális modellekhez mérendő, runtime csak bizonyított előnnyel. |
| Low-rank, WNNM, Robust PCA | B/G | Strukturált zaj, ismétlődő patch-ek és többképes adatok speciális módszerei; nem általános denoiser menü. |
| NAFNet, Restormer, SwinIR, HAT, PromptIR és újabb restoration modellek | E/G | Feladatspecifikus, súlyhash/licenc/ONNX/latency vizsgálat. Egyetlen modell nem válthatja ki az összes klasszikus módszert. |
| Valós RAW joint denoise+demosaic | A/E | Külön prototípus, mert RAW-on a zaj és demosaic kölcsönhatása fontos. |

**Döntés:** az alap benchmarkban BM3D, NLM, guided/bilateral és legalább egy korszerű tanult jelölt szerepeljen. A median, Gaussian, wavelet, Wiener, TV/TGV és diffusion ne legyen mind egyenrangú felhasználói opció; csak feladatspecifikus adapterként maradjanak.

### 3.5. Élesség, deblur, dekonvolúció, optika – 2.0-09

| Meglévő tétel | Döntés | Indoklás / cél |
|---|---|---|
| Unsharp mask, high-pass, Laplacian | C/D | Egyszerű élesítő primitívek; kontrollált kézi finomhangolásra és baseline-ra. Nem valódi deblur. |
| Wiener deconvolution | D/B | Zajmodell és PSF ismeretében gyors baseline. |
| Richardson–Lucy | B/D | Fizikai blur modell mellett hasznos; iterációs zajfelerősítést és ringinget védeni kell. |
| Blind/non-blind deconvolution, PSF estimation | A/B | A valódi deblur feladat kulcsa; diagnosztikával és bizonytalansággal együtt. |
| Regularized inverse filtering, TV/TGV, wavelet/sparsity prior | B | Külön regularizációs alternatívák; összevonandók egy dekonvolúciós keretbe. |
| Motion/defocus/camera-shake, spatially varying deblur | A/B | Külön degradációosztályok; egyetlen általános élesítő nem oldja meg. |
| Edge-aware/multiscale sharpening | A/C | Végső részletkiemelés, csak zaj/deblur után és QA-val. |
| Modern deblur modellek (pl. NAFNet/Restormer-alapú, újabb challenge modellek) | E/G | Külön valós blur benchmarkon vizsgálandók, nem automatikus csere. |
| CA/lens distortion/vignette/rolling shutter | A/B | Kalibrációs/fizikai korrekciók; a kamera/lencse metaadat előny. |
| Halo/ringing/oversharpen detection | A | Kötelező QA-kapu, nem opcionális szépítő funkció. |

**Döntés:** a sharpening és deblurring legyen két külön képesség. A sharpening nem helyettesítheti a dekonvolúciót; a modern modell sem futhat automatikusan, ha nincs elegendő bizonyíték a blur típusára.

### 3.6. Sérülésmaszk, inpainting, textúra- és hiányjavítás – 2.0-10

| Meglévő tétel | Döntés | Indoklás / cél |
|---|---|---|
| Morphology, connected components, distance transform | C | Maszkfeldolgozó primitívek; közös maszk-engine részei. |
| Irányérzékeny karc-/repedésdetektor, uncertainty mask | A/B | Specifikus, fontos klasszikus diagnosztika; valós fotókon precision/recall szükséges. |
| Telea, Navier–Stokes | D | Kis, keskeny sérülések gyors baseline-jai; nagy hiányokra nem megfelelőek. |
| Patch/exemplar inpainting, patch matching | A/D | Ismétlődő textúrák, háttér és lokális minták esetén hasznos; modern patch retrieval összehasonlítandó. |
| Texture synthesis | B | Textúrafolytonosságra, nem szemantikai rekonstrukcióra. |
| Contour continuation, structure tensor, edge-guided | A/B | Karcok és strukturált felületek javításához fontos; együttműködő módszerek, nem mind külön UI-opció. |
| PDE, harmonic, Poisson, biharmonic | D/B | Kis, sima/folytonos régiók és gradient-domain illesztés; nagy hiányokra nem elég. |
| Multi-scale/hierarchical inpainting | A/B | Nagyobb régiók struktúrájának megőrzésére; klasszikus és tanult jelöltekkel összevetendő. |
| Low-rank + sparse / Robust PCA | B/G | Ismétlődő háttér és többképes/strukturált anyag esetén. |
| Poisson blending, gradient-domain, multiband blending | A/B | Varrat és tónusillesztés; egy közös blending-engine válassza a módot. |
| Diffusion/GAN/transformer semantic inpainting | E | Nagy hiányoknál szemantikailag hihető, de kitalált részleteket hozhat létre. Külön AI-engedély, generált régiójelölés és QA kell. |

**Döntés:** az inpainting ne egyetlen algoritmus legyen. Egy közös „sérülésjavító” képesség diagnosztika alapján válasszon: kis karc → irányított/patch módszer; homogén felület → PDE/Poisson; nagy hiány → külön AI/generatív opció vagy kézi szerkesztés. Minden esetben provenance-jelölés.

### 3.7. Geometria, dokumentum, szöveg – 2.0-11

| Meglévő tétel | Döntés | Indoklás / cél |
|---|---|---|
| Feature/intensity registration, homography, optical flow | A/B | Közös regisztrációs motor több illesztési stratégiával. |
| Mesh/nonlinear dewarp, book/page dewarp | A/B | Dokumentum/papír specifikus képesség; egyszerű perspektíva nem helyettesíti. |
| Deskew, keystone, lens correction | C/A | Egyesített geometriai korrekciós eszköz paraméterezett lépései. |
| Background flattening, shadow removal | A/B | Dokumentum-szkenner útvonal; illumination decomposition alternatívával. |
| Bleed-through removal, tintaszétválasztás | B | Kétoldalas vagy színcsatorna-információt igényelhet; nem univerzális. |
| Niblack, Sauvola, Wolf threshold | D/B | Dokumentum-binarizálási baseline-ok és speciális alternatívák. Nem külön általános „threshold” funkciók. |
| OCR-aware preservation | A | Kötelező szöveg-/karaktervédelmi QA. |
| Halftone descreening/moiré | B | Speciális nyomtatott/fénymásolt anyagoknál marad. |

**Külön döntés a küszöbölésről:** a globális threshold önmagában nem érdemel külön, általános fotójavító modult. A binarizálás dokumentumfeldolgozási képesség része; Niblack/Sauvola/Wolf és modern adaptív/neurális dokumentumfeldolgozó módszerek közül benchmark dönt. A threshold mint primitív marad a belső eszköztárban.

### 3.8. Film, negatív, papírkép, szkenner – 2.0-12

| Tétel | Döntés | Indoklás |
|---|---|---|
| Film/negatív invertálás, film base mask | A/B | Forrástípus-specifikus, színmaszk és filmprofil kell. |
| Film grain, emulzió- és színréteg diagnosztika | A/B | Külön fizikai/anyaghiba-diagnosztika; nem sima digitális zajként kezelendő. |
| IR por-/karcdetektálás | B | Csak valódi IR csatornával; RGB képből nem szimulálható. |
| Többszörös szkennelés, regisztráció, exposure fusion | B | Valódi többforrású inputnál. |
| Red-eye, glare, reflection, haze, rain/snow | B | Külön degradációosztályok; adaptív diagnosztika kapcsolja be, nem mindenképpen futó szűrők. |

### 3.9. Minőségértékelés és Golden Corpus – 2.0-13

| Tétel | Döntés | Indoklás / cél |
|---|---|---|
| MSE/MAE/PSNR | C/D | Alap pixelhűség-mérők; önmagukban nem minőségi bírók. |
| SSIM/MS-SSIM | A/C | Struktúra-alapú referenciametrikák. |
| FSIM | D | Kiegészítő metrika, ha a korrelációs teszt igazolja. |
| LPIPS | A/B | Perceptuális full-reference metrika, de generált részletet nem minősíthet eredetinek. |
| BRISQUE/NIQE/PIQE | D | Klasszikus no-reference baseline-ok; domain shift és régi fotók esetén kalibrálandók. |
| MUSIQ/TOPIQ | E/G | Modern tanult NR-IQA jelzők; csak több metrikával és emberi A/B/C-vel együtt. |
| KonIQ/KADID/KADIS/SPAQ/LIVE/FLIVE/TID/PIPAL/BAPPS/PieAPP/IQA-Experts | B | Nem mindegyik kell runtime-ba; feladatspecifikus benchmarkkészletek. Licenc és hozzáférés ellenőrzendő. |
| SIDD/RealBlur/GoPro/RSBlur | B | Valós zaj/blur külső benchmarkok; nem helyettesítik a saját régi-fotó Golden Corpus-t. |
| Delta E 2000 / ITP / CAM16-UCS | C/B | Színmérési eszközök; a célhoz illő modell választandó. |
| Arc/landmark/OCR/geometria/proveniencia kapuk | A | Kritikus tartalomvédelmi ellenőrzések. |
| Emberi A/B/C és szakértői kalibráció | A | Kötelező, mert nincs univerzális automatikus minőségmetrika. |

**Döntés:** nem kell minden IQA-metrikát és datasetet a termékbe építeni. Ezek teszt- és validációs infrastruktúra. A benchmarkban egy kis, jól megindokolt metrikacsomag legyen: PSNR/SSIM (ha van referencia), LPIPS, lokális élesség/textúra, szín-DeltaE, arc/OCR/proveniencia-kapuk, plusz MUSIQ vagy TOPIQ mint nem döntő NR-IQA jelző és emberi A/B/C.

### 3.10. Többképes, HDR, multispektrális és forenzikus – 2.0-15–17

| Tétel | Döntés | Indoklás |
|---|---|---|
| Phase/feature alignment, optical flow, subpixel registration | A/B | Többforrású fúzió alapja; közös regisztrációs motor. |
| Burst denoise/deblur, multi-frame SR | B/G | Valódi azonos jelenetből származó sorozat esetén; mozgás/parallax/ghosting kontroll. |
| HDR/exposure fusion/focus stacking | B | Csak megfelelő bemenetnél. |
| Ghosting/occlusion/outlier rejection/frame contribution map | A/B | Többképes pipeline kötelező biztonsági elemei. |
| VIS/UV/IR, UV fluorescence, raking light, cross-polarization, RTI/PTM | B/G | Speciális felvételi módok; valódi szenzoradat nélkül nem szabad aktiválni vagy szimulálni. |
| JPEG forenzikus jelzések, splice/duplicate texture suspicion | B/G | Gyanújelző, nem bizonyíték; hamis pozitív/negatív és domain shift vizsgálat kell. |
| Region provenance: eredeti/klasszikus/interpolált/átvett/becsült/AI | A | Minden szerkesztési művelethez kötelező forrás- és eredetkövetés. |

### 3.11. AI- és modelljelöltek – 2.0-18

| Jelölt | Döntés | Indoklás / cél |
|---|---|---|
| ONNX Runtime Web | A – runtime jelölt | Modellruntime, nem restauráló algoritmus. WASM CPU a hordozható alap; WebGPU csak képességvizsgálattal. |
| Transformers.js | F/G | Csak támogatott modellekhez; nem általános restoration runtime. |
| UpscalerJS | F/G | ONNX/runtime és modelladapter alternatíva; külön előny nélkül ne legyen párhuzamos kötelező stack. |
| SwinIR | E/G | Feladatspecifikus denoise/SR/blur jelölt; súlylicenc és mobilfutás mérendő. |
| NAFNet | E/G | Erős restauráló baseline több degradációs feladatra; modellváltozat szerint mérendő. |
| HAT | E/G | SR/texture részletezés jelölt, nagyobb erőforrás- és hallucinációs kockázattal. |
| Restormer | E/G | Restoration transformer baseline, denoise/deblur/deraining feladatokra vizsgálandó. |
| PromptIR / all-in-one restoration | E/G | Ismeretlen vagy vegyes degradációkra ígéretes; régi fotó domainen külön validáció kell. |
| Diffusion/GAN/semantic restoration | E | Csak nagy hiány vagy szemantikai rekonstrukció, külön engedéllyel. |
| UniRes / FoundIR / új all-in-one modellek | G/E | 2025-ös kutatási jelöltek komplex degradációra; benchmarkba kerüljenek, de nem automatikus termékfüggőségek. |

**AI-korlát:** a modell által előállított részlet becsült/generált tartalom. A perceptuális javulás nem bizonyítja a történeti képhűséget. AI csak külön kapcsolóval/hozzájárulással, provenance jelöléssel és rollbackkel.

### 3.12. Könyvtárak és futtatókörnyezetek – nem algoritmusok

| Jelölt | Döntés | Tervezett szerep |
|---|---|---|
| OpenCV.js | A – klasszikus CV adapter jelölt | Böngészős CV/mátrix/morfológia/geometria; csak szükséges modulokkal. |
| Photon | A – pixel-runtime jelölt | Gyors alap pixelműveletek; nem komplex restaurálás. |
| ONNX Runtime Web | A – ML runtime jelölt | Opcionális modellek egységes futtatása; WASM fallback. |
| libvips/sharp | A/B – backend jelölt | Nagy képek, streaming/demand-driven feldolgozás és alacsony memória. |
| wasm-vips | G | Kísérleti; stabilitás, buildméret és mobilmemória előbb. |
| G'MIC | B/D | Offline referencia/prototípus; a kiválasztott filtereket egyenként kell mérni és licencelni. |
| ImageMagick | B | Import/export/batch segéd; szigorú sandbox/security policy. |
| LibRaw + RawSpeed | A/B | RAW dekódolás és kameraadatok. |
| SimpleITK/ITK | B/G | Speciális regisztráció/3D/multispektrális kutatási útvonal. |
| scikit-image, Kornia, pyiqa, Colour Science | D/B | Offline orákulum, benchmark, kutatási referencia; nem kliensoldali kötelező runtime. |

**Döntés:** első körös runtime prototípus: OpenCV.js vs Photon az alap pixel/CV műveletekre; ONNX Runtime Web a tanult modellekhez; libvips/sharp a nagy képes backend feldolgozáshoz. Nem szabad az összes könyvtárat egyszerre betölteni. A ténylegesen szükséges operátorokat és csomagméretet is mérni kell.

## 4. Összevont / nem önálló fejlesztési tételek

Az alábbiakat nem szabad külön, párhuzamos termékfunkcióként fejleszteni:

- Globális threshold, színárnyalat-választó, csatornakeverés, gamma, egyszerű levels, hisztogram-stretch: **közös tónus/szín/dokumentum eszköz belső paraméterei**.
- Sobel/Scharr/Canny/LoG: **közös él- és struktúraelemző adapter**, feladatspecifikus operátorválasztással.
- Median/Gaussian/bilateral/guided/NLM/Wiener/wavelet/BM3D: **zajcsökkentési algoritmuscsalád**, nem külön UI-menüpontok sokasága.
- Unsharp/high-pass/Laplacian: **részletkiemelő almodul**, nem deblur funkció.
- Telea/Navier–Stokes/PDE/harmonic/Poisson/biharmonic: **kis régiós klasszikus inpainting család**, közös maszkoló és QA motorral.
- K-means/mean-shift/GrabCut/graph-cut/watershed: **szegmentáló szolgáltatás**, több backenddel.
- PSNR/SSIM/LPIPS/MUSIQ/TOPIQ: **IQA/QA szolgáltatás**, nem restauráló algoritmusok.
- OpenCV/Photon/libvips/ONNX: **adapter/runtime réteg**, nem képminőségi alternatívák.

Ezek a képességek nem törlődnek; az önálló fejlesztési/UI duplikációt szüntetjük meg.

## 5. Újonnan felvett kutatási jelöltek

A korábbi kutatási listát kiegészítjük, de csak a feladathoz illő benchmark után fogadjuk el:

- NTIRE 2025 Restore Any Image Model in the Wild (RAIM): valós low-light joint denoise+demosaic és detail enhancement/generation feladatok, paired és unpaired értékeléssel.
- UniRes (ICCV 2025): összetett degradációk univerzális restaurálására irányuló kutatási jelölt.
- FoundIR / FoundIR-v2 és a kapcsolódó all-in-one restoration irány: vegyes degradációk és valós környezet; súlyméret, futásidő, licencek és fidelity külön vizsgálandó.
- Restormer és PromptIR: a korábbi SwinIR/NAFNet/HAT jelöltek mellé kerülő összehasonlító modellek.
- 35mm film negatív-specifikus BlueNeg (ICCV 2025): film/negatív színcsatorna-heterogén sérülésének külön benchmarkja, ha a dataset és a licenc hozzáférhető.

Ezek nem kötelezően beépítendő modellek. Csak akkor kerülnek a termékbe, ha a PHR saját Golden Corpus-án is igazolt előnyt adnak, beleértve a képhűséget és az eszközkorlátokat.

## 6. Benchmark előtti döntési kapuk

Minden versenyző azonos bemeneten, azonos előfeldolgozással, azonos output bitmélységgel és azonos QA szabályokkal fut. A modellekhez rögzíteni kell a modellverziót és súlyhash-t.

Mérendő:
1. Feladatspecifikus minőség: PSNR/SSIM csak referencia esetén; LPIPS/perceptuális jelző; lokális sérüléscsökkenés és részletmegőrzés.
2. Tartalomvédelem: arcazonosság/landmark, OCR, geometria, textúra és színek változása.
3. Forráshűség: eredeti vs interpolált vs generált terület; hamis részlet kockázata.
4. Teljesítmény: hideg/meleg futásidő, megapixel/másodperc, CPU/GPU, mobil/desktop.
5. Erőforrás: peak RAM/VRAM, WASM heap, bundle/model méret, cache és felszabadítás.
6. Stabilitás: determinisztikusság, ismételhetőség, megszakítás, crash, hibás bemenet.
7. Üzemeltetés: licenc, karbantartottság, security, böngésző- és eszközkompatibilitás.
8. Emberi A/B/C: vak összehasonlítás, több értékelő, feladattípusonként.

**Elfogadás:** egy új módszer csak akkor válthat ki régit alapértelmezettként, ha a saját Golden Corpus-on minőségben nem rosszabb (vagy mérhetően jobb), és teljesítmény/erőforrás/kompatibilitás szempontból is elfogadható. Ha a régi módszer egy szűk esetben jobb vagy olcsóbb, speciális/tartalék módszerként megmarad.

## 7. Javasolt benchmark csomag

1. **Pixel/runtime:** JavaScript baseline vs Photon vs OpenCV.js; azonos pixel-, alpha-, ICC- és bitmélység-műveletek.
2. **Nagy kép/runtime:** teljes képmásolat alapú baseline vs tile pipeline vs libvips/sharp; peak RAM, throughput, megszakítás.
3. **Denoise:** median/Gaussian csak baseline; bilateral/guided, NLM, BM3D, NAFNet/Restormer/SwinIR jelölt, RAW esetén joint denoise+demosaic.
4. **Deblur:** Wiener/Richardson–Lucy baseline vs modern deblur modell; RealBlur és saját régi fotós tesztek.
5. **Inpainting:** Telea/NS/patch/structure-guided vs modern inpainting modell; kis karc, nagy hiány, arc és textúra külön.
6. **Tónus/szín:** levels/gamma/CLAHE/Retinex/illumination decomposition; ICC és színreferencia kontrollal.
7. **IQA:** PSNR/SSIM/LPIPS + MUSIQ vagy TOPIQ + emberi A/B/C; egyik sem dönt önmagában.

A benchmarknak legalább három környezeti profilt kell lefednie: mobil Chromium, desktop Chromium, valamint CPU/WASM fallback. WebGPU csak ott számít eredménynek, ahol az adott böngésző ténylegesen támogatja.

## 8. Források és kutatási alap

- NTIRE 2025 RAIM challenge: https://arxiv.org/abs/2506.01394
- UniRes, ICCV 2025: https://openaccess.thecvf.com/content/ICCV2025/papers/Zhou_UniRes_Universal_Image_Restoration_for_Complex_Degradations_ICCV_2025_paper.pdf
- BlueNeg, ICCV 2025: https://openaccess.thecvf.com/content/ICCV2025/papers/Liu_BlueNeg_A_35mm_Negative_Film_Dataset_for_Restoring_Channel-Heterogeneous_Deterioration_ICCV_2025_paper.pdf
- ONNX Runtime Web platform support: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- libvips: https://www.libvips.org/
- OpenCV.js: https://docs.opencv.org/4.x/d0/d84/tutorial_js_usage.html
- Photon: https://silvia-odwyer.github.io/photon/
- G'MIC: https://gmic.eu/
- ImageMagick security policy: https://imagemagick.com/security-policy/

## 9. Korlátok és nyitott kérdések

- Ez a dokumentum a teljes terv- és kutatási leltár szakmai szűrése. A forráskód teljes algoritmusleltára és az összes meglévő PHR-00–27 implementáció tényleges kódszintű megfeleltetése külön auditfeladat; ezt nem állítjuk befejezettnek.
- A 2025-ös modellek és benchmarkok papírjai nem bizonyítják a PHR böngészős, mobilos vagy régi fotós teljesítményét.
- A datasetek hozzáférése, felhasználási és újraterjesztési licence külön ellenőrzendő.
- A 2.0-00–20 szakaszokban szereplő képességcélok megmaradnak. A végleges algoritmuslista a benchmark és kódaudit után frissítendő.
- Egyetlen módszert sem szabad KÉSZ-nek jelölni pusztán a kutatási felülvizsgálat alapján.

## 10. Következő végrehajtási sorrend

1. A jelen felülvizsgálat elfogadása után a roadmap és a szakaszterv besorolásainak átvezetése.
2. PHR-00–27 és a jelenlegi kód kódszintű auditja: melyik képesség már létezik, melyik duplikált, melyik hiányzik.
3. Benchmark-adatkészlet és saját Golden Corpus első változata.
4. Az összehasonlító prototípusok implementálása azonos adapter/QA szerződés mögött.
5. Eredmények alapján végleges algoritmus- és runtime-választás.
