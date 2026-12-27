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
- További források: JPEG XL, JPEG 2000, OpenEXR és DICOM csak célzott profil-/felhasználási esetben; animált formátumok képkockánkénti feldolgozása.
- RAW pipeline: többféle CFA-minta (Bayer/X-Trans), demosaicing artefaktum-diagnosztika, dual-gain/HDR RAW, black-level és lens-shading profilok.
- Forrásminőség és proveniencia: veszteséges transzkódolás felismerése, ismert generációs tömörítés becslése, metaadatok megőrzése és eredetlánc naplózása.
JPEG, PNG, TIFF, BMP, WebP, HEIF/HEIC, AVIF, GIF-frame, RAW/DNG; EXIF/XMP/IPTC; orientáció; ICC profil és rendering intent; RGB/RGBA/CMYK/Lab/YCbCr; 8–16 bit és float munkatér; RAW black/white level, Bayer/CFA demosaicing (bilinear, VNG, AHD, DCB), white balance, szenzorzaj, hot/dead pixel, lens shading; szkenner flat-field/dark-frame; kromatikus aberráció, vignettálás, lencsetorzítás; hash-alapú forrásvédelem.

### B – Képtechnikai és tartalmi elemzés
- Szenzor- és kamera pipeline diagnosztika: CFA-mintázat, demosaicing zipper/false-colour artefaktum, rolling-shutter, flicker/banding és lokális expozíció-eltérés.
- Mélyebb frekvenciaelemzés: cepstrum, autocorrelation, phase correlation, steerable filters, wavelet packet és többskálás iránytér.
- Minőség- és tartalmi térképek: textúra-szegénység, ismétlődési mintázat, lokális információtartalom, zaj/blur/élesség térkép, mozgás- és elmozdulási mező.
- Képeredet és manipulációs jelek: JPEG quantization-table elemzés, blokkhatár- és újratömörítési nyomok, lokális zajinkonzisztencia; ezek csak jelzések, nem hiteles forenzikus bizonyítékok.
Hisztogram, percentilisek, dinamika, clipping, lokális kontraszt, gamma; színcsatorna-statisztika; Fourier, DCT, wavelet, steerable és Laplacian pyramid; GLCM, LBP, Gabor, HOG, entropia, variancia, korreláció; Sobel, Scharr, Canny, LoG, phase congruency, ridge/valley; connected components, watershed, graph cut, GrabCut, superpixels, K-means, mean shift; Hough, RANSAC, SIFT/ORB; perspektíva, horizont, dőlés, görbület; arc/landmark, bőr/haj/szem/száj; OCR, dokumentum-dewarp; mélység/réteg becslése bizonytalansági jelzéssel.

### C – Sérülésdiagnosztika
- Szenzor-/feldolgozási hibák: demosaicing zippering, false colour, pixel clipping, banding/flicker, CFA-alapú színmoiré.
- Lokális tónus- és fényhibák: specular highlight, lens flare, veiling glare, színes fénybeszűrődés, lokális árnyékhatár.
- Képi tartalomhiba és szerkesztési artefaktum: kompozitálási varrat, lokális élesség-/zajszint-eltérés, duplikált vagy ismételt textúra; az eredmény csak gyanújelzés lehet.
Karc, repedés, szakadás, gyűrődés, hiány, kopás, peremhiba; por, szösz, folt, ujjlenyomat, víz-/olajfolt-szerű elszíneződés, penészgyanús mintázat (az eredet pixelekből nem bizonyítható); fakulás, sárgulás, barnulás, ezüstösödés, oxidáció, emulziós/színréteg-kár; Gaussian, Poisson, speckle, impulse, hot-pixel, chroma és film-grain zaj; JPEG blocking, ringing, mosquito noise, banding, quantization, moiré, aliasing, halftone; defocus, motion blur, camera shake, rolling shutter, dupla kontúr; glare, reflection, fátyol, árnyék, köd; szkenner-csík, CCD/CIS egyenetlenség, papírhullám, átütő hátoldali nyomat; bizonyossági térkép, koordináták, hamis pozitív szűrés.

### D – Tónus- és színnormalizálás
- Lokális megvilágítás és reflektancia szétválasztása, színállandóság több megvilágítás mellett, gamut mapping és gamut clipping helyreállítási kísérletek.
- HDR/dual-exposure tónusfúzió, highlight/shadow recovery kizárólag akkor, ha a forrásban vagy kiegészítő felvételben van visszanyerhető jel.
- Színtudatos feldolgozás: chromatic adaptation, perceptuális színtérbeli korrekció, ICC proofing és gamut warning.
White/black point, auto-levels, percentile stretch, gamma, tone curve; lokális/globális kontraszt, CLAHE, Retinex, illumination decomposition; gray-world, max-RGB, shades-of-gray és gamut-alapú fehéregyensúly; Lab color transfer, histogram matching, referencia-paletta; szelektív szín, bőrtónus- és színzaj-védelem; fekete-fehér színezés több becsült változattal; papír-/háttérszín és szkenner-eltérés korrekciója.

### E – Zajcsökkentés és felülettisztítás
- Többképes/burst denoising, robusztus időbeli vagy képközi fúzió, outlier frame elutasítása és mozgáskompenzáció.
- CFA/RAW zajmodellek (shot/read noise), Poisson-Gaussian zajbecslés, szenzor- és ISO-függő zajprofil.
- Film grain és valódi textúra szétválasztása, zajszűrési erősség régiónkénti adaptálása.
Median/adaptive median, Gaussian, bilateral, guided filter, Non-Local Means, BM3D/BM4D, wavelet thresholding, Wiener, anisotropic diffusion (Perona–Malik), TV/TGV, edge-preserving és frekvenciatérbeli denoising; sparse coding, dictionary learning, low-rank és weighted nuclear norm; impulzuszaj, szemcsézettség, chroma és strukturált zaj külön kezelése; arc- és textúravédelem.

### F – Elmosódás és optikai hibák
- Többképes burst deblur és multi-frame super-resolution; sub-pixel regisztráció és mozgásmaszk.
- Rolling-shutter és lokális geometriai mozgásmodell, kamera- és objektummozgás külön kezelése.
- Kézremegésnél térben változó blur-kernel, térben változó dekonvolúció és kernelbizonytalansági térkép.
Wiener, Richardson–Lucy, vak/nem vak dekonvolúció, blur-kernel becslés; motion/defocus deblur, camera-shake modellek, regularizált inverz szűrés; TV/TGV, wavelet és sparsity prior; kromatikus aberráció, lencsetorzítás, vignettálás, rolling shutter; unsharp mask, high-pass, Laplacian, edge-aware, multiscale sharpening; halo/ringing/túlélesítés detektálás.

### G – Sérülésjavítás és inpainting
- Sérülés–tartalom szétválasztás: robust PCA, low-rank + sparse komponensek, illumination-aware és texture-aware maszkolás.
- Többképes sérülés-helyreállítás: egy képen sérült régió másik, regisztrált felvételből történő pótlása, automatikus forrásmegbízhatósági pontozással.
- Poisson blending, gradient-domain fusion, multiband blending és seam optimalizálás a beillesztési határok elkerülésére.
- A javítási maszkokhoz annotációs eszközök: pozitív/negatív ecset, bizonytalansági zóna, tiltott/védett régió, maszkfinomítás.
Maszkvezérelt Telea, Navier–Stokes; patch/exemplar-based, patch matching, texture synthesis; irányított kontúrfolytatás, edge-guided, structure tensor; PDE, anisotropic diffusion, harmonic/Poisson kitöltés; multi-scale/hierarchical inpainting; low-rank/sparse decomposition, robust PCA; morphology, connected components, distance transform; karc, repedés, folt, hiányzó sarok, papírszakadás külön kezelése; seam/blending ellenőrzés. Nagy hiány esetén becslés vagy opcionális AI, eredetiség állítása nélkül.

### H – Geometria, dokumentum és perspektíva
- Többképes regisztráció: feature-based, intensity-based, optical flow, deformálható regisztráció, homográfia és lokális illesztés; torzult vagy nem azonos jelenetek automatikus kizárása.
- Dokumentum-specifikus: bleed-through kétoldalas modell, háttérárnyék- és papírszín-szétválasztás, tintaszétválasztás, vonal-/sorferdeség és könyvgerinc-dewarp.
- Képszél és kivágás esetén külön eredeti-kompozíció védelmi kapu és felhasználói jóváhagyás.
Deskew, homography, perspective/keystone, lens distortion, rolling shutter; mesh-based/nonlinear dewarp, papírhullámosodás; dokumentumszegmentálás, háttérflattening; bleed-through removal; Niblack, Sauvola, Wolf adaptív binarizálás; halftone descreening, moiré-csökkentés; OCR-tudatos karaktermegőrzés; képszél-kiegészítés csak jóváhagyással.

### I – Speciális fotó- és szkennerrestaurálás
- Multispektrális adatok: VIS, UV-reflektancia, UV-indukált fluoreszcencia, NIR/IR-reflektancia, IR false-colour és több hullámhosszból származó csatornák regisztrációja/fúziója. Csak akkor aktív, ha ilyen forrásfelvétel ténylegesen rendelkezésre áll.
- Súrlófényes/raking-light és keresztpolarizált felvételek elemzése karc, gyűrődés, felületi relief, tükröződés és lakk-/rétegkülönbségek vizsgálatához.
- Reflectance Transformation Imaging (RTI/PTM) vagy több megvilágításból számított felületi megjelenítés mint speciális, opcionális vizsgálati mód.
- Többkamerás vagy több szenzoros források geometriai és radiometriai kalibrálása.
- Forenzikus jellegű vizsgálatoknál az eredmény csak technikai gyanújelzés; hitelesítéshez szakértői ellenőrzés szükséges.
Film/negatív invertálás, film base mask, szemcse és színmaszk; IR-alapú por/karc detektálás, ha IR-adat elérhető; flat-field, dark-frame, scanline; több szkennelés illesztése, image registration, exposure fusion/HDR; focus stacking több forrásból; több referenciafotó illesztése és részletátvétel jóváhagyással; red-eye, glare/reflection, shadow, haze, rain/snow; album- és papírperem szétválasztás.

### J – Minőségértékelés és döntési motor
- Többképes minőségmérés: regisztrációs hiba, ghosting score, mozgásmaszk megbízhatósága, frame contribution map és outlier-frame arány.
- Metrika-stabilitás: több metrika és több crop/scale mellett történő következetesség, confidence interval és kalibrált bizonytalanság.
- Forráshűség: eredeti képi bizonyítékhoz viszonyított eltérés, újonnan generált/átvett pixelek területi aránya, részlet-proveniencia.
- Többképes és multispektrális eredmények külön QA-profilja; külön kell kezelni a mért, átvett, interpolált és generált tartalmat.
Full-reference: MSE, MAE, PSNR, SSIM, MS-SSIM, FSIM, LPIPS; reduced/no-reference: BRISQUE, NIQE, PIQE és kalibrált tanult NR-IQA; zaj-, blur-, élenergia-, élesség-, kontraszt-, clipping-, Delta E-, textúra- és kontúrmetrikák; régióalapú és globális értékelés; arc-/szöveg-/objektumvédelmi metrikák; bizonytalanság, OOD, confidence calibration; artefaktum, halo, ringing, oversmoothing és generált textúra detektálás; emberi A/B/C kalibráció.

### K – Verziózás, rollback és orchestrator
- Több bemeneti képhez forrásgráf: minden kimeneti régió visszavezethető legyen az eredeti kép(ek)re, algoritmusokra és paraméterekre.
- Műveleti függőségi gráf, idempotencia, megszakítás/biztonságos újraindítás, cache érvényesség és erőforrás-korlátok.
- Automatikus módszerválasztás csak diagnosztikai bizonyosság és kockázati pontozás alapján; veszélyes vagy bizonytalan beavatkozásnál emberi jóváhagyás.
Változat-DAG, checkpoint, snapshot, rollback; tranzakciós QA; alternatív algoritmus- és paraméterrangsorolás; futásidő/memória becslés; sikertelen kísérletek naplózása; stop condition; undo/redo; determinisztikus seed- és verziórögzítés.

### L – Eseményvizualizáció és diagnosztikai napló
Pásztázó fénycsík, adaptív lokális mátrix, régió- és hibamaszk; vizsgálat, diagnózis, mintavétel, javítás, ellenőrzés, elfogadás, rollback események; koordináta, méret, osztály, bizonyosság, algoritmus, előtte/utána eredmény kattintásra; rács csak az aktuális régióban; animáció kizárólag valós algoritmikus eseményből; visszajátszható idővonal.

### M – Opcionális AI-kiegészítő
- Burst/multi-frame AI-restoration, semantic-guided frame fusion, generatív super-resolution és diffusion inpainting vizsgálata külön benchmarkkal.
- Modellverzió, súlyfájl-hash, prompt/konfiguráció, seed, provider és generált terület dokumentálása; reprodukálhatósági korlátok jelzése.
- AI-modell nem írhatja felül a klasszikus QA forráshűségi kapuit; generált részlet soha nem jelölhető eredeti fotóinformációnak.
Szemantikai színezés, komplex hiányrekonstrukció, arc-helyreállítás, nehéz textúra; diffusion, GAN, transformer, hibrid/plug-and-play módszerek; provider adapter, szerveroldali kulcsok, költség- és adatkezelési tájékoztatás; minden generált régió külön maszk és eredetjelölés; külön beleegyezés; AI-jelölt is ugyanazon QA/rollback kapukon megy át.

### N – Kalibráció és elfogadási tesztek
- Többképes tesztcsomag: enyhe kézmozgás, nagy mozgás, parallax, változó expozíció, részleges takarás, eltérő fókusz és egy hibás/idegen frame.
- Multispektrális és súrlófényes tesztcsomag: regisztrációs pontosság, csatornák közötti eltérés, valós dokumentum-/fotóreferenciák.
- Forráshűségi/proveniencia tesztek: mért vs. interpolált vs. átvett vs. generált pixelrégiók helyes megjelölése.
- Adatvédelmi és biztonsági tesztek: EXIF GPS eltávolítási opció, érzékeny metaadatok kontrollja, hibás/óriás fájlok és parser-limit.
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

## 11. Kapcsolódó dokumentumok
PHR-CLASSICAL-REBUILD.md: korábbi klasszikus motor integrációs naplója.
PHR-2.0-IMPLEMENTATION-STATUS.md: ténylegesen elkészült, részleges, hibás és nem ellenőrzött elemek élő nyilvántartása.

## 10. Újonnan feltárt, külön nyilvántartandó képességcsoportok

### O – Többképes és számításos fotórestaurálás
- Burst alignment, phase correlation, feature alignment, optical flow és lokális deformálható regisztráció.
- Burst denoising, burst deblurring, multi-frame super-resolution, exposure fusion, HDR és dual-exposure restoration.
- Ghosting és mozgásdetektálás, occlusion map, outlier frame rejection, robusztus képközi fúzió.
- Focus stacking, több expozíció és több fókuszú felvétel összeillesztése.
- Frame contribution map: megmutatja, hogy egy kimeneti terület melyik forrásképből származik.
- Kötelező korlát: csak azonos vagy igazolhatóan összeillő jelenetek használhatók; mozgás/parallax esetén a nem megbízható képkockák kihagyandók.

### P – Multispektrális és speciális megvilágítású vizsgálat
- VIS/UV/NIR/IR csatornák, UV-indukált fluoreszcencia, false-colour kompozitok.
- Súrlófény, keresztpolarizáció, többirányú megvilágítás és RTI/PTM.
- Csatornaregisztráció, radiometriai kalibráció, szürke-/színreferencia és csatornánkénti minőségmérés.
- Rejtett írás, halvány tinta, korábbi retus, felületi repedés és rétegkülönbség feltárása, ha a rögzített hullámhossz ténylegesen hordoz ilyen információt.
- Nem helyettesíti a normál fotót; külön vizsgálati bizonyítékként, külön nézetben tárolandó.

### Q – Képeredet, proveniencia és forenzikus minőségvizsgálat
- JPEG kvantálási táblák, blokkhatárok, újratömörítési nyomok, lokális zaj- és élesség-inkonzisztencia.
- Másolás/kompozitálás gyanúját jelző lokális eltérések és duplikált textúra.
- Eredet- és módosítási lánc, hash, metaadat és feldolgozási napló.
- Korlát: ezek a vizsgálatok nem bizonyítják önmagukban a manipulációt vagy a kép eredetiségét; csak figyelmeztető jelek, szakértői ellenőrzést igényelnek.

### R – Bizonyíték- és adatminőség-menedzsment
- Eredeti, normalizált, javított, referencia- és multispektrális források külön kezelése.
- Régiószintű proveniencia: eredeti, másik fotóból átvett, interpolált, klasszikus algoritmussal becsült, AI-generált.
- Bizonytalansági térkép, döntési indoklás, confidence calibration és emberi jóváhagyási pontok.
- EXIF/GPS és egyéb személyes metaadatok megőrzési/eltávolítási szabályai felhasználói vezérléssel.



## 12. Fogalmi alap: „manipulálás”
A projektben a **manipulálás** gyűjtőfogalomként jelenti a képen vagy képadatokon végzett valamennyi műveletet, nem csupán a destruktív képmódosítást. Beletartozik többek között:
- bemenetfogadás, dekódolás, inicializálás, normalizálás és reprezentációváltás;
- vizsgálat, diagnosztika, elemzés, mérés, osztályozás, keresés és régiófelismerés;
- maszkok, rétegek, térképek, koordináták és köztes adatok létrehozása;
- szűrés, korrekció, javítás, rekonstrukció, módosítás, színezés, élesítés, zajcsökkentés és geometriai transzformáció;
- több kép vagy spektrális forrás regisztrálása, összehasonlítása, fúziója és forrásrégiók átvétele;
- megjelenítés, kirajzolás, overlay, vizualizáció, export és naplózás;
- minőségellenőrzés, összehasonlítás, elfogadás, elutasítás, verziózás és rollback.
A manipulálás minden lépése algoritmus-regiszterből vagy ellenőrzött pipeline-műveletből származzon. Minden műveletnél legyen azonosítható a bemenet, kimenet, paraméter, verzió, érintett régió, erőforrásigény, bizonytalanság és QA-eredmény. Az eredeti forrás változatlan marad.

## 13. Algoritmusgyűjtemény és adaptív kiválasztás – kötelező kettős modell
A PHR 2.0 egyszerre **teljes, moduláris algoritmusgyűjtemény** és **diagnosztika-vezérelt adaptív vezérlőrendszer**. A kettő nem alternatíva:
- Az algoritmusgyűjtemény biztosítja, hogy a rendszer rendelkezzen a szükséges vizsgálati, elemzési, normalizálási, keresési, szűrési, javítási, rekonstrukciós, megjelenítési és minőségellenőrzési eszközökkel.
- Az adaptív vezérlő kiválasztja, hogy egy adott képnél/régiónál mely eszközök indokoltak, milyen sorrendben, milyen paraméterekkel és milyen költség-/kockázati korlátokkal fussanak.
- Egyetlen algoritmus sem törölhető pusztán azért, mert az első kiadásban ritkán használatos. A teljes katalógus megmarad; az ütemező csak a szükséges részhalmazt futtatja.
- Minden algoritmusnak legyen alkalmassági profilja, előfeltétele, ellenjavallata, kompatibilitása, minőségi hatása, hibamódja és tesztkészlete.
- A rendszer tudjon egy műveletet kihagyni, alternatív módszert választani, több jelöltet kontrolláltan összehasonlítani, illetve biztonságosan megállni.
- A döntés legyen magyarázható: miért futott le, miért maradt ki egy másik eljárás, milyen bizonyíték és bizonyosság támasztja alá a választást.

### AI-használati stratégia és korlát
Elsődleges cél a helyben futó, klasszikus/determinisztikus algoritmusokkal megoldható feladatok teljes körű lefedése. Ez jelentősen csökkentheti az AI-hívások számát, költségét, késleltetését és tokenfelhasználását. Az AI nem automatikusan szükséges minden manipuláláshoz, és nem is helyettesíti a klasszikus algoritmusgyűjteményt.
Ugyanakkor nem állítható, hogy az AI egyszerűen ugyanazokat az algoritmusokat használja: a tanult modellek belső reprezentációi és működése eltérhetnek a kézzel megírt képfeldolgozó eljárásoktól. A klasszikus eszköztár sok feladatot megoldhat, de ténylegesen hiányzó képi információt nem tud bizonyossággal visszaállítani. Az opcionális AI csak akkor javasolható, ha a klasszikus próbák nem adnak elfogadható eredményt, a feladat szemantikai/generatív rekonstrukciót igényel, és a felhasználó ehhez külön hozzájárul. Az AI-jelölt ugyanazon QA, proveniencia és rollback kapukon megy át. A költség- és tokenhasználat mérendő; a rendszernek AI nélküli útvonalat is biztosítania kell.

## 14. Függőségi sorrend és párhuzamos fejlesztési terv
A szakaszok egymásra épülnek. Párhuzamos munka csak akkor indulhat, ha a közös interfészek és függőségek rögzítettek. A modulok külön csomagokként készülnek, stabil szerződésekkel.

| Szakasz | Tartalom | Előfeltétel / kimenet |
|---|---|---|
| P0 – Feltárás és megfeleltetés | PHR-00–PHR-27, meglévő kód, tesztek, függőségek és dokumentumok auditja; minden meglévő képesség feltérképezése | Nincs; auditjelentés és követelmény-mátrix |
| P1 – Közös adatmodell és forrásvédelem | Kép-reprezentáció, színprofil/bitmélység, metaadat, régió/maszk, hash, változat-DAG, eredeti read-only | P0; stabil adat- és verzió API |
| P2 – Algoritmus SDK és regiszter | Egységes plugin-szerződés, bemenet/kimenet, előfeltétel, paraméter-séma, capability, erőforrásprofil, determinisztikusság, események | P1; minden algoritmus integrálható közös interfésszel |
| P3 – QA/rollback tranzakciós mag | Jelöltbuffer, checkpoint, lokális/környezeti/globális QA, védelmi kapuk, elfogadás/elutasítás, rollback | P1; P2 interfészével párhuzamosan specifikálható, integráció P2 után |
| P4 – Diagnosztikai és mérési alapmotor | Hisztogram, zaj/blur/élesség/tónus/szín/él/artefaktum térképek, tartalmi és régióelemzés, bizonytalanság | P1–P2; közös mérési API |
| P5 – Algoritmuscsaládok megvalósítása | Normalizálás; szín/tónus; zaj; optikai javítás; sérülésmaszk; inpainting; geometria/dokumentum; film/szkenner; JPEG és speciális módszerek | P2–P4; külön modulok és külön tesztek |
| P6 – Minőségmotor és Golden Corpus | Referencia- és no-reference metrikák, régiós tesztek, emberi értékelés, küszöbkalibráció, regressziós corpus | P3–P5; elfogadási kapuk kalibrálása |
| P7 – Adaptív döntési és ütemezőmotor | Algoritmus-alkalmasság, kockázat, függőségi gráf, sorrend, paraméterválasztás, alternatívák, erőforrás- és stop policy | P2–P6; magyarázható döntési terv |
| P8 – Többforrású és speciális felvételek | Burst/multi-frame, HDR, focus stacking, UV/IR/VIS, raking light, RTI/PTM, regisztráció és provenance | P1–P7; csak valódi megfelelő bemenet esetén aktiválható |
| P9 – Proveniencia és forenzikus jelzések | Régiószintű forrásgráf, mért/átvett/interpolált/becsült/AI-régiók, JPEG/kompozit gyanújelzések, bizonytalanság | P1, P3, P6; visszakövethető feldolgozási lánc |
| P10 – Eseményvizualizáció és kezelőfelület | Képnézet, overlay, lokális mátrix, esemény-idővonal, algoritmusindoklás, kézi felülbírálat, hozzáférhetőség | P2–P9 API-k; valós eseményekből renderel |
| P11 – Opcionális AI-adapter | Klasszikus útvonal után indokolt AI, beleegyezés, költség/tokenbecslés, provider adapter, generált régiójelölés | P3, P6, P7, P9; AI nem kerülheti meg a QA-t |
| P12 – Integráció, optimalizálás és elfogadás | Worker/tile/memória, mobil/desktop, biztonság, teljes CI, regresszió, valós fotós tesztek, dokumentáció | P0–P11; kiadási kapu |

### Párhuzamos munkacsomagok
- P1 után párhuzamosítható a P2 algoritmus-SDK és a P3 QA/rollback részletes specifikációja; a tényleges adapter-integráció közös szerződésre épüljön.
- P2 stabilizálása után P4 és a P5 algoritmuscsaládok külön fejleszthetők. P5 családjai egymástól független modulok, de ugyanazt a bemeneti/kimeneti és QA-szerződést használják.
- P6 Golden Corpus gyűjtése és annotálása párhuzamosítható P4/P5 implementációjával; a metrikák végleges küszöbei csak mért eredmények után rögzíthetők.
- P8 többképes és multispektrális almoduljai párhuzamosan készülhetnek, közös regisztrációs és provenance API-val.
- P9 provenance-adatmodellje P1-től specifikálható, de teljes pixeleredet-követés P5/P8 integráció után igazolható.
- P10 UI-komponensei az API-k véglegesítése után párhuzamosan készülhetnek a P8/P9 bővítésekkel.
- P11 csak a klasszikus útvonal, QA és döntési motor stabilizálása után kapcsolható be.
- P12 folyamatos CI-val minden szakaszban fut; a teljes elfogadás csak az összes szükséges teszt és valós képes ellenőrzés után történhet.

### Szakaszonkénti kilépési kapu
Minden szakasz végén: kódreview; egységteszt; integrációs teszt; regresszió; teljesítmény- és memóriaellenőrzés, ahol releváns; dokumentációfrissítés; roadmap–status összevetés. Sikertelen kapu esetén a függő szakasz nem jelölhető késznek.


## 15. 2026-12-27 – Kiegészítő kutatás: IQA, valós benchmarkok és feldolgozóeszközök

A korábbi A–R modulok és a 2.0-00–20 szakaszok teljes listája változatlan. Az alábbi tételek új, ellenőrzött kutatási kiegészítések; a fejlesztési szakaszokhoz a `2.0 szakaszok.md` 2026-12-27-i kiegészítése rendeli őket.

### 15.1. Kiegészítő minőségértékelő módszerek
- **MUSIQ** – többskálás Image Quality Transformer, amely natív felbontású és változó képarányú képeken is képes minőségbecslésre. Opcionális NR-IQA jelző, nem determinisztikus QA-kapu.
- **TOPIQ** – 2024-es, szemantikai és torzítási jellemzőket összekapcsoló tanult IQA-módszer. Külön modelladapter és benchmark szükséges.
- **PIPAL** – restaurálási algoritmusok perceptuális összehasonlítására készült, nagy emberi preferencia-adatbázis. Rámutat, hogy a PSNR/SSIM és az emberi perceptuális minőség eltérhet.
- **KonIQ-10k / KonIQ++** – természetes képek minőségpontszámai; a KonIQ++ blur, artefaktum, szín, kontraszt és egyéb hibák címkéit is tartalmazza.
- **KADID-10k / KADIS-700k** – kontrollált torzítások és súlyossági szintek, regresszióhoz és algoritmusérzékenységhez.
- Kiegészítő corpusok: SPAQ, LIVE Challenge, FLIVE/PaQ-2-PiQ, TID2008/2013, BAPPS, PieAPP és IQA-Experts-300.
- Színmérés: CIEDE2000 (Delta E 2000), valamint feladattól függően Delta E ITP és CAM16-UCS. A mérés csak színprofil- és megtekintési feltételek mellett értelmezhető.

### 15.2. Valós zaj- és blur-validáció
- **SIDD** – valós szenzorzaj benchmark RAW-RGB és sRGB változattal, kapcsolódó szenzormetaadatokkal.
- **RealBlur / RealBlur-Tele** – valós kamerás blur adatok; kiegészítik, de nem helyettesítik a szintetikus blur teszteket.
- **GoPro, RSBlur/BSD-B** – mozgáselmosódás kontrollált tesztjeihez.
- E benchmarkok nem reprezentálják önmagukban az öreg papírképek, filmek és szkennelt családi fotók teljes hibaterét; saját Golden Corpus szükséges.

### 15.3. Könyvtár- és eszközjelöltek
- **OpenCV.js/WebAssembly:** böngészős klasszikus képfeldolgozás és CV; a szükséges modulok célzott buildje, Worker- és memóriateszt mellett.
- **libvips / sharp:** nagy képek és alacsony memóriaigényű, demand-driven feldolgozás; elsősorban Node/backend adapterként értékelendő.
- **scikit-image:** klasszikus algoritmusok referenciája és offline teszt-orákulum.
- **Kornia:** PyTorch/differenciálható CV és GPU-adapter csak indokolt esetben.
- **rawpy / LibRaw:** RAW/DNG útvonal és szenzoradatok referenciája; kliensoldali integráció külön adaptert kíván.
- **Colour Science for Python:** kromatikus adaptáció, színmegjelenési modellek és Delta E referenciaimplementációk.
- **pyiqa:** offline IQA benchmark/modellek összehasonlításához.

Ezek nem automatikusan elfogadott runtime-függőségek. Minden jelöltnél licenc, karbantartottság, buildméret, WASM/böngésző-kompatibilitás, mobilmemória, Worker, determinisztikusság és adatvédelem alapján döntünk.

### 15.4. Minőségvédelmi pontosítás
A tanult IQA-modellek csak kiegészítő jelzők lehetnek. Nem írhatják felül a forráshűség, arcazonosság, szöveg/OCR, geometria, lokális részlet, szín és proveniencia védelmi kapuit. Generatív módszer perceptuálisan meggyőző eredménye nem bizonyítja, hogy az új részlet az eredeti képen is jelen volt.

### 15.5. Hivatkozások
- OpenCV.js: https://opencv.org/get-started/ és https://docs.opencv.org/4.x/d0/d84/tutorial_js_usage.html
- libvips: https://www.libvips.org/
- scikit-image: https://scikit-image.org/docs/stable/
- Kornia: https://kornia.readthedocs.io/en/latest/get-started/introduction.html
- rawpy: https://pypi.org/project/rawpy/
- Colour Science: https://www.colour-science.org/ és https://colour.readthedocs.io/
- pyiqa: https://iqa-pytorch.readthedocs.io/
- SIDD: https://abdokamel.github.io/sidd/index.html
- RealBlur: https://github.com/rimchang/RealBlur
- PIPAL: https://github.com/HaomingCai/PIPAL-dataset és https://arxiv.org/abs/2007.12142
- KonIQ-10k / KonIQ++ / KADID-10k: https://database.mmsp-kn.de/
- MUSIQ: https://research.google/pubs/musiq-multi-scale-image-quality-transformer/
- TOPIQ: https://pubmed.ncbi.nlm.nih.gov/38517711/

**Státusz:** kutatás és tervbővítés dokumentálva; egyik új algoritmus, modell vagy könyvtár sem tekinthető implementáltnak vagy teszteltnek pusztán a dokumentációba kerüléstől.


## 16. 2026-12-27 – Második körös könyvtárkutatás

A korábbi könyvtárjelöltek mellett az alábbiak kerültek vizsgálatra. A részletes szakasz-hozzárendelés és tesztazonosítók a `2.0 szakaszok.md` végén találhatók.

### Böngészős futtatás és gyorsítás
- **ONNX Runtime Web** – ONNX modellek böngészős futtatása WASM CPU-n, illetve támogatott eszközökön WebGPU/WebGL/WebNN végrehajtóval. Javasolt egységes opcionális ML runtime-nak; WebGPU operátortámogatás nem teljes, fallback kötelező.
- **Transformers.js** – Hugging Face modellek JavaScriptes futtatása a böngészőben, ONNX Runtime háttérrel. Feladat- és modellfüggő adapter, nem általános restauráló motor.
- **Photon** – Rust/WASM-alapú, JavaScriptből használható gyors pixel- és képműveleti könyvtár. Alapvető képi transzformációkra jelölt.
- **wasm-vips** – libvips WASM-változata streaming pipeline-okhoz; korai fejlesztési állapot miatt kísérleti.

### Klasszikus és offline/backend eszközök
- **G'MIC** – széles képfeldolgozó keretrendszer, többek között szűrőkkel és multispektrális/multidimenziós adatkezeléssel. Prototípus és referenciafuttatás céljára értékes; licencellenőrzés szükséges.
- **ImageMagick 7** – formátumkonverzió és batch feldolgozás backend/desktop oldalon. Szigorú biztonsági policy, delegate tiltás és erőforrás-limit nélkül nem engedhető felhasználói fájlokra.
- **RawSpeed** – gyors RAW dekóder, LibRaw kiegészítője lehet; önmagában nem teljes RAW konverter.
- **SimpleITK/ITK** – regisztráció, deformálható illesztés, szegmentáció és fizikai koordinátás elemzés; főként speciális/backend használatra.

### Opcionális tanult modelladapterek
- **UpscalerJS** – JavaScript/Node/böngésző modellfuttatás, ESRGAN és MAXIM modellcsomagokkal. AI-kapcsoló mögött, külön minőség- és forráshűségi kapukkal.
- **SwinIR, NAFNet, HAT** – restaurálási modelljelöltek; ONNX-konverzió, modelllicenc, súlyméret, futási sebesség és artefaktumkockázat egyenként ellenőrzendő.

### Források
- ONNX Runtime Web: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- ONNX Runtime WebGPU: https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html
- Transformers.js: https://huggingface.co/docs/transformers.js/
- Photon: https://silvia-odwyer.github.io/photon/
- wasm-vips: https://www.npmjs.com/package/wasm-vips
- G'MIC: https://gmic.eu/
- ImageMagick security policy: https://imagemagick.com/security-policy/
- RawSpeed: https://darktable-org.github.io/rawspeed/
- LibRaw: https://www.libraw.org/
- SimpleITK: https://simpleitk.org/
- UpscalerJS: https://upscalerjs.com/
- SwinIR: https://github.com/JingyunLiang/SwinIR
- NAFNet: https://github.com/megvii-research/NAFNet
- HAT: https://github.com/XPixelGroup/HAT

**Döntési alap:** ONNX Runtime Web + Photon + OpenCV.js legyen az első böngészős technológiai prototípuscsomag; libvips/sharp backend oldalon legyen teljesítményjelölt; G'MIC, SimpleITK és ImageMagick speciális/segédeszköz szerepben vizsgálandó. UpscalerJS/Transformers.js csak engedélyezett AI-adapterek. Ez javasolt értékelési sorrend, nem végleges függőségválasztás.


## 17. Teljes algoritmus- és technológiai felülvizsgálat – 2026-12-27
A részletes modern/klasszikus algoritmus- és könyvtárszűrés külön dokumentumban készült el: [PHR-2.0-ALGORITHM-REVIEW.md](./PHR-2.0-ALGORITHM-REVIEW.md). A dokumentum a 2.0-04–18 teljes tervlistáját, az összes korábbi kutatási jelöltet, adatbázist, modellt és runtime-könyvtárat besorolja. A képességcélok megmaradnak, de az ismétlődő alapműveletek belső primitívként vagy összevont szolgáltatásként kezelendők; nem mindből készül külön UI-funkció. A végleges runtime/algoritmusválasztás benchmark és kódszintű audit után történik. Ez a felülvizsgálat nem implementációs bizonyíték.
