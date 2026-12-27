# PHR 2.0-04 – Bemeneti és forrásnormalizáló alap

Megvalósított: JPEG/PNG/GIF/BMP/TIFF/WebP és ISO-BMFF AVIF/HEIC/JXL aláírás felismerési alap, JP2/EXR/DICOM aláírásvizsgálat, DNG/RAW kiterjesztés csak dekóderigény jelölésként, MIME/kiterjesztés eltérés, fájlméretkorlát, SHA-256 Web Crypto, injektálható dekóder és metaadatolvasó, provenance rekord, EXIF 1–8 orientáció RGBA bufferre.

Korlát: a tényleges HEIF/AVIF/JXL/JP2/EXR/DICOM/RAW dekóderek, TIFF multi-page/16-bit, RAW CFA demosaic (bilinear/VNG/AHD/DCB), dual-gain/HDR, black/white level, szenzorzaj, lens shading, dark/flat-field, szkenner/optika kalibráció nem készült el. A formátumfelismerés nem jelenti a formátum dekódolhatóságát.
