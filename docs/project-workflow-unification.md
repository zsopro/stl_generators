# Egységes projektmunkafolyamat – állapot és integrációs szerződés

Dátum: 2026-12-31  
Ág: `feature/multicolor-3mf`

## Cél

Minden Studio ugyanazt a projekt-életciklust használja: létrehozás → mentés → megnyitás → módosítás → verzió/checkpoint → export → visszaállítás → törlés. A projektforrás és a generált gyártási artefaktum külön adat legyen; a forrásállapotnak visszaállíthatónak kell maradnia.

## Ami már közös

A `js/projectRepository.js` a böngészős IndexedDB-alapú közös projektadattár:
- `saveProject`, `listProjects`, `loadProject`, `deleteProject`;
- `saveRecovery`, `loadRecovery`, `clearRecovery`;
- verziózott rekord (`schemaVersion=2`), állapot-normalizálás, forráskép Blob, létrehozási/módosítási idő;
- a generált mesh szándékosan nem tárolódik; a forrásból és paraméterekből újraépíthető;
- a `projects.html` / `js/projectManagerPage.js` a közös adattárból listáz és nyit meg rekordokat.

## Ami még nem egységes

- Nem minden Studio ment ugyanabba a repository-ba; a vektoros, lézeres, PHR és egyes generátorok saját projektformátumot vagy saját tárolót használnak.
- A közös repository jelenlegi sémája a generátor-állapotot és opcionális forrásképet kezeli, de nem ad egységes melléklet-, asset-, textúra-, mesh-, provenance- és verzió-DAG modellt.
- A verziók fül nem teljes verziótörténet; nincs központi checkpoint-lista és diff.
- Nincs felhőszinkron, konfliktusfeloldás, többeszközös mentés vagy megosztás. A UI-nak ezt helyi mentésként kell jelölnie.
- A különböző Studio-k megnyitási útvonalai nem minden esetben állítják vissza a projektet ugyanazon szerződésen keresztül.

## Kötelező közös rekord

```js
{
  schemaVersion: 3,
  id, name, projectType, createdAt, updatedAt,
  source: { document, sourceAssets: [], sourceHash },
  workspace: { state, parameters, selections, activeTool },
  artifacts: [{ id, kind, format, blobRef, hash, createdAt }],
  provenance: [{ operation, version, inputHash, outputHash, parameters, timestamp }],
  checkpoints: [{ id, label, stateRef, createdAt }],
  quality: { assessmentId, status, findings: [] }
}
```

A schema v3 csak migrációs terv; a jelenlegi v2 rekordok kompatibilitását meg kell őrizni.

## Közös adapter-szerződés

Minden Studio biztosítsa:
- `getProjectState()` és `restoreProjectState(state)`;
- `getSourceAssets()` és `restoreSourceAssets(assets)`;
- `validateProjectState(state)`;
- `exportArtifacts()`;
- `onDirtyChange`, `onProgress`, `onError`;
- import/export migrációs adaptert a natív projektformátumhoz.

## Következő kódolási kapuk

1. Studio-adapter registry és közös projektparancs-busz.
2. v2→v3 migrációs réteg, asset store és hash-alapú artefaktumkezelés.
3. Projektlista: natív formátum, típus, QAE állapot, hiányzó asset és lokális/felhős státusz.
4. Studio-konformancia teszt minden aktív szerkesztőhöz.
5. Autosave, checkpoint és recovery tesztek; IndexedDB quota/abort/konkurens tab.
6. Csak ezután cloud sync és konfliktuskezelés.

**Jelenlegi állapot:** a közös helyi repository és a projektlista működő alap, de a teljes platformszintű egységesítés még nem kész. A dokumentum nem állítja, hogy a fenti v3 séma már implementálva van.
