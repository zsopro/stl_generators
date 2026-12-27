# Photo Restoration Studio – PHR 2.0 teljes fejlesztési terv

Állapot: fejlesztési terv; a felsorolt funkciók nem tekintendők elkészültnek.
A PHR 2.0 a meglévő PHR-00–PHR-27 bővítése, nem párhuzamos új rendszer.
Architektúra: helyi, determinisztikus klasszikus motor + külön, beleegyezéshez kötött opcionális AI.

## 1. Kötelező alapelvek
- Az eredeti fájl változtathatatlan, csak olvasható forrás.
- Minden művelet külön, verziózott jelöltváltozatot készít.
- Minden javítás után kötelező lokális és globális visszaellenőrzés.
- Csak akkor fogadjuk el a jelöltet, ha a célmetrikák javulnak és egyetlen védelmi kapu sem sérül.
- Romlás, részletvesztés, bizonytalan eredmény vagy kritikus mellékhatás esetén a jelöltet el kell dobni; a rendszer az utolsó jó változatból próbál másik módszert.
- A sikertelen próbálkozásokat is naplózni kell.
- A hiányzó információ nem állítható vissza tényként. Interpolációt, becslést és AI-generált tartalmat külön jelölni kell.
- Arcazonosság, kompozíció, fontos objektumok, szövegek és eredeti geometriai viszonyok védelmet kapnak.
- Minden algoritmus regisztrált, mérhető, tesztelhető és visszavonható.
- Kész státusz kizárólag tényleges működés és sikeres teszt után adható.

## 2. Javítás utáni QA és rollback protokoll
### Verziók
V0: eredeti; V1: normalizált munkapéldány; Vk: utolsó pozitívan értékelt változat; Ck: aktuális, még nem elfogadott jelölt. Minden változathoz tartozik szülőverzió, kép-hash, algoritmusazonosító, paraméterek, érintett maszk, időbélyeg, futási idő, memória és metrikák.

### Tranzakció
1. Kiinduló állapot és metrikák rögzítése.
2. Javítás külön bufferben.
3. Technikai ellenőrzés: méret, bitmélység, színprofil, alpha, érvényes pixelek, clipping.
4. Lokális QA az érintett régióban.
5. Környezeti QA varrat, halo és szín-/tónusugrás ellen.
6. Globális QA arcokra, szövegekre, objektumokra és kompozícióra.
7. Több metrika és védelmi szabály döntése.
8. Elfogadáskor Ck lesz az új Vk.
9. Elutasításkor Ck eldobása; Vk változatlan, másik algoritmus/paraméter következik.
10. Ha nincs biztonságos módszer, megállás és bizonytalansági jelzés.

### Döntési szabályok
- Egyetlen összesített pontszám nem dönthet mindenről.
- Kötelező kapuk: nincs nem engedélyezett képméret-változás, ICC/alpha-vesztés, arcazonosság-romlás, kritikus kontúrvesztés vagy új erős artefaktum.
- A célfeladat metrikájának javulnia kell; más védett dimenzió nem romolhat a kalibrált tolerancián túl.
- Ellentmondó metrikák esetén nincs automatikus elfogadás.
- Küszöbértékek Golden Corpus és emberi vizsgálat alapján kalibrálandók.
- PSNR/SSIM csak megfelelő referencia mellett; referencia nélküli QA-hoz NR-IQA és feladatspecifikus mérések kellenek.

### Napló
Minden futás: run ID, kép/verzió hash, modul, algoritmus, paraméterek, koordináták/maszk, előtte-utána metrikák, döntés, rollback oka, alternatív próbálkozás, bizonyosság, erőforrásigény, vizuális események.

## 3. Modul- és almoduljegyzék
A modulok logikai munkacsomagok. Az új PHR 2.0 azonosítók nem írják felül a meglévő PHR-00–PHR-27 szakaszokat; pontos megfeleltetésük teljes audit után történik.

### A – Bemeneti és forrásnormalizálás
JPEG, PNG, TIFF, BMP, WebP, HEIF/HEIC, AVIF, GIF-frame, RAW/DNG; EXIF/XMP/IPTC; orientáció; ICC profil és rendering intent; RGB/RGBA/CMYK/Lab/YCbCr; 8–16 bit és float munkatér; RAW black/white level, Bayer/CFA demosaicing (bilinear, VNG, AHD, DCB), white balance, szenzorzaj, hot/dead pixel, lens shading; szkenner flat-field/dark-frame; kromatikus aberráció, vignettálás, lencsetorzítás; hash-alapú forrásvédelem.

### B – Képtechnikai és tartalmi elemzés
Hisztogram, percentilisek, dinamika, clipping, lokális kontraszt, gamma; színcsatorna-statisztika; Fourier, DCT, wavelet, steerable és Laplacian pyramid; GLCM, LBP, Gabor, HOG, entropia, variancia, korreláció; Sobel, Scharr, Canny, LoG, phase congruency, ridge/valley; connected components, watershed, graph cut, GrabCut, superpixels, K-means, mean shift; Hough, RANSAC, SIFT/ORB; perspektíva, horizont, dőlés, görbület; arc/landmark, bőr/haj/szem/száj; OCR, dokumentum-dewarp; mélység/réteg becslése bizonytalansági jelzéssel.

### C – Sérülésdiagnosztika
Karc, repedés, szakadás, gyűrődés, hiány, kopás, peremhiba; por, szösz, folt, ujjlenyomat, víz-/olajfolt-szerű elszíneződés, penészgyanús mintázat (az eredet pixelekből nem bizonyítható); fakulás, sárgulás, barnulás, ezüstösödés, oxidáció, emulziós/színréteg-kár; Gaussian, Poisson, speckle, impulse, hot-pixel, chroma és film-grain zaj; JPEG blocking, ringing, mosquito noise, banding, quantization, moiré, aliasing, halftone; defocus, motion blur, camera shake, rolling shutter, dupla kontúr; glare, reflection, fátyol, árnyék, köd; szkenner-csík, CCD/CIS egyenetlenség, papírhullám, átütő hátoldali nyomat; bizonyossági térkép, koordináták, hamis pozitív szűrés.

### D – Tónus- és színnormalizálás
White/black point, auto-levels, percentile stretch, gamma, tone curve; lokális/globális kontraszt, CLAHE, Retinex, illumination decomposition; gray-world, max-RGB, shades-of-gray és gamut-alapú fehéregyensúly; Lab color transfer, histogram matching, referencia-paletta; szelektív szín, bőrtónus- és színzaj-védelem; fekete-fehér színezés több becsült változattal; papír-/háttérszín és szkenner-eltérés korrekciója.

### E – Zajcsökkentés és felülettisztítás
Median/adaptive median, Gaussian, bilateral, guided filter, Non-Local Means, BM3D/BM4D, wavelet thresholding, Wiener, anisotropic diffusion (Perona–Malik), TV/TGV, edge-preserving és frekvenciatérbeli denoising; sparse coding, dictionary learning, low-rank és weighted nuclear norm; impulzuszaj, szemcsézettség, chroma és strukturált zaj külön kezelése; arc- és textúravédelem.

### F – Elmosódás és optikai hibák
Wiener, Richardson–Lucy, vak/nem vak dekonvolúció, blur-kernel becslés; motion/defocus deblur, camera-shake modellek, regularizált inverz szűrés; TV/TGV, wavelet és sparsity prior; kromatikus aberráció, lencsetorzítás, vignettálás, rolling shutter; unsharp mask, high-pass, Laplacian, edge-aware, multiscale sharpening; halo/ringing/túlélesítés detektálás.

### G – Sérülésjavítás és inpainting
Maszkvezérelt Telea, Navier–Stokes; patch/exemplar-based, patch matching, texture synthesis; irányított kontúrfolytatás, edge-guided, structure tensor; PDE, anisotropic diffusion, harmonic/Poisson kitöltés; multi-scale/hierarchical inpainting; low-rank/sparse decomposition, robust PCA; morphology, connected components, distance transform; karc, repedés, folt, hiányzó sarok, papírszakadás külön kezelése; seam/blending ellenőrzés. Nagy hiány esetén becslés vagy opcionális AI, eredetiség állítása nélkül.

### H – Geometria, dokumentum és perspektíva
Deskew, homography, perspective/keystone, lens distortion, rolling shutter; mesh-based/nonlinear dewarp, papírhullámosodás; dokumentumszegmentálás, háttérflattening; bleed-through removal; Niblack, Sauvola, Wolf adaptív binarizálás; halftone descreening, moiré-csökkentés; OCR-tudatos karaktermegőrzés; képszél-kiegészítés csak jóváhagyással.

### I – Speciális fotó- és szkennerrestaurálás
Film/negatív invertálás, film base mask, szemcse és színmaszk; IR-alapú por/karc detektálás, ha IR-adat elérhető; flat-field, dark-frame, scanline; több szkennelés illesztése, image registration, exposure fusion/HDR; focus stacking több forrásból; több referenciafotó illesztése és részletátvétel jóváhagyással; red-eye, glare/reflection, shadow, haze, rain/snow; album- és papírperem szétválasztás.

### J – Minőségértékelés és döntési motor
Full-reference: MSE, MAE, PSNR, SSIM, MS-SSIM, FSIM, LPIPS; reduced/no-reference: BRISQUE, NIQE, PIQE és kalibrált tanult NR-IQA; zaj-, blur-, élenergia-, élesség-, kontraszt-, clipping-, Delta E-, textúra- és kontúrmetrikák; régióalapú és globális értékelés; arc-/szöveg-/objektumvédelmi metrikák; bizonytalanság, OOD, confidence calibration; artefaktum, halo, ringing, oversmoothing és generált textúra detektálás; emberi A/B/C kalibráció.

### K – Verziózás, rollback és orchestrator
Változat-DAG, checkpoint, snapshot, rollback; tranzakciós QA; alternatív algoritmus- és paraméterrangsorolás; futásidő/memória becslés; sikertelen kísérletek naplózása; stop condition; undo/redo; determinisztikus seed- és verziórögzítés.

### L – Eseményvizualizáció és diagnosztikai napló
Pásztázó fénycsík, adaptív lokális mátrix, régió- és hibamaszk; vizsgálat, diagnózis, mintavétel, javítás, ellenőrzés, elfogadás, rollback események; koordináta, méret, osztály, bizonyosság, algoritmus, előtte/utána eredmény kattintásra; rács csak az aktuális régióban; animáció kizárólag valós algoritmikus eseményből; visszajátszható idővonal.

### M – Opcionális AI-kiegészítő
Szemantikai színezés, komplex hiányrekonstrukció, arc-helyreállítás, nehéz textúra; diffusion, GAN, transformer, hibrid/plug-and-play módszerek; provider adapter, szerveroldali kulcsok, költség- és adatkezelési tájékoztatás; minden generált régió külön maszk és eredetjelölés; külön beleegyezés; AI-jelölt is ugyanazon QA/rollback kapukon megy át.

### N – Kalibráció és elfogadási tesztek
Golden Corpus valós és szintetikus párokkal; maszkolt sérülések és kontrollált degradáció; arc, szöveg, épület, táj, csoportkép, portré, film- és szkennerfotó; régiós/globális metrikák, hamis pozitív/negatív arány; ablation, regresszió, A/B/C és emberi értékelés; mobil/desktop, worker, nagy kép, memória, megszakítás és helyreállítás.

## 4. Algoritmus-regiszter kötelező mezői
Azonosító, név/verzió, modul, feladat; bemeneti formátum/színmodell/bitmélység; előfeltétel; kimenet és maszk; paraméterek és biztonságos tartomány; determinisztikusság; CPU/GPU/Worker támogatás; idő- és memóriaigény; függőségek; minőségmetrikák; védelmi és rollback-feltételek; korlátok; Golden Corpus tesztazonosítók; vizuális esemény.

## 5. Keresztmetszeti követelmények
Színprofil-tudatos pipeline; eredeti metaadat megőrzése; tile-alapú többfelbontású feldolgozás; Worker és megszakítható feladatok; fájl-/képméret- és dekódolási bombavédelem; reprodukálhatóság; teljes undo/redo; AI nélküli klasszikus alapfolyamat; mobil/desktop kompatibilitás; beleegyezés nélküli külső adatküldés tilos.

## 6. Fejlesztési sorrend
1. PHR-00–PHR-27 és kód teljes auditja, megfeleltetés.
2. Közös kép-reprezentáció, forrásvédelem és verziózás.
3. QA/rollback tranzakciós mag.
4. Normalizálás és technikai diagnosztika.
5. Sérülésdetektorok és maszkok.
6. Klasszikus javítócsaládok, családonkénti QA.
7. Minőségmotor és Golden Corpus.
8. Speciális fotó/dokumentum és többforrású módszerek.
9. Eseményvizualizáció és UI-integráció.
10. Opcionális AI.
11. Teljes regresszió, valós fotós tesztek és elfogadás.

## 7. Elfogadási kritériumok
Minden javítás után QA; romló jelölt nem írhatja felül az utolsó jó változatot; alternatív módszer a jó checkpointból indul; minden döntés visszakereshető; hamis pozitív nem indíthat destruktív javítást; eredeti változatlan; többdimenziós minőségmérés; arc/szöveg/objektum védelem; AI nélküli működés; 100% csak CI, regresszió és releváns valós fotós teszt után.

## 8. Kutatási támpontok
- https://doi.org/10.1016/j.dsp.2023.104187
- https://doi.org/10.1016/j.proeng.2012.06.284
- https://pmc.ncbi.nlm.nih.gov/articles/PMC12201591/
- https://arxiv.org/abs/2509.03475
- https://doi.org/10.1111/exsy.13842
- https://heller.uccs.edu/sites/default/files/inline-files/Making_Light_Work_Manuscripts_and_Multis.pdf

## 9. Kapcsolódó dokumentumok
PHR-CLASSICAL-REBUILD.md: korábbi klasszikus motor integrációs naplója.
PHR-2.0-IMPLEMENTATION-STATUS.md: ténylegesen elkészült, részleges, hibás és nem ellenőrzött elemek élő nyilvántartása.
