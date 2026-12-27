# PHR 2.0-07 – Tónus-, fényesség-, szín- és háttérnormalizálás

## Implementált klasszikus mag
- Percentilis-alapú fekete/fehérpont nyújtás, clipping-számlálással.
- Gamma-korrekció és monoton, kontrollpont-alapú tónusgörbe.
- Gray-world white balance régiómaszkos védelemmel.
- Hisztogram-illesztés.
- Tile-alapú CLAHE alap, clip-limit újraelosztással.
- CIEDE2000 színkülönbség-metrika (referenciateszttel).

## Korlátok
A jelenlegi modul uint8/uint16/float pixelpufferekhez tartalmaz tónusprimitíveket, de ICC-profiltranszformációt nem hajt végre. Gray-world nem helyettesíti a gamut/gray-edge/shades-of-gray módszereket. A CLAHE első változat csempénkénti, nem interpolálja a szomszédos LUT-okat; csempehatár QA és bilineáris LUT-keverés még szükséges. Retinex, rolling-ball, illumination/reflection decomposition, chromatic adaptation, Lab color transfer, gamut mapping, highlight recovery és HDR fusion még hiányzik. Nincs valós színreferenciás corpus-validáció, ezért a szakasz RÉSZLEGES.
