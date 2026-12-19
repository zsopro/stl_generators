# Third-party notices

## Manifold WASM geometry kernel

- Package: `manifold-3d@3.5.5`
- Upstream: https://github.com/elalish/manifold
- Package registry: https://www.npmjs.com/package/manifold-3d
- Browser delivery: jsDelivr CDN, loaded lazily by the Parametric 3D Studio import map.
- License: Apache License 2.0.
- License text: https://github.com/elalish/manifold/blob/master/LICENSE

Manifold is used by the Parametric 3D Studio for Boolean union, subtraction and intersection. It is designed to operate on solid manifold triangle meshes and produce manifold output. Input meshes that cannot be converted to valid Manifold solids are rejected; the application must not silently repair or accept them as valid Boolean operands.

The Manifold package is loaded on demand, so the geometry kernel is not downloaded until the first Boolean operation. The application does not bundle or modify the upstream WASM binary.

## 2D polygon Boolean geometry

- Package: `polygon-clipping@0.15.7`
- Upstream: https://github.com/mfogel/polygon-clipping
- Package registry: https://www.npmjs.com/package/polygon-clipping
- Browser delivery: jsDelivr ESM endpoint; lazily imported by `js/vector/polygonBoolean.js` on first 2D Boolean operation.
- Algorithm: Martínez–Rueda–Feito polygon clipping; union, intersection, difference and multipolygon/hole support.
- License: MIT.

The adapter validates Vector Document compoundPath inputs and validates reconstructed compoundPath outputs. The dependency is not bundled into the repository. Browser use therefore requires access to the configured CDN endpoint.


## polygon-clipping
- Package: `polygon-clipping@0.15.7` (exact version declared in package.json).
- Upstream: https://github.com/mfogel/polygon-clipping
- License: MIT.
- Algorithm: Martínez–Rueda–Feito polygon clipping; union, intersection and difference over Polygon/MultiPolygon geometries.
- CI tests execute the actual package implementation, not only an injected mock backend.
