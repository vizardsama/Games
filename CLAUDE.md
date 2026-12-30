# Repo Games

Game untuk browser, setiap satu dalam folder sendiri. Teks dalam game guna Bahasa Melayu.

## Arahan tetap: ciri visual

Setiap game atau video animasi yang dibuat di sini mesti ada ciri-ciri ini:

1. Procedural noise
2. Normal maps
3. Roughness map
4. Ambient occlusion
5. HDRI sky
6. Soft shadows
7. Planar reflection
8. Subsurface scattering
9. Particles
10. Volumetric blur
11. Motion blur
12. Color grade
13. Procedural instancing
14. PBR textures
15. Emissive bloom
16. Volumetric light
17. Detailed geometry
18. Volumetric fog

Contoh pelaksanaan: `borneo/fx.js` (bahan, zarah, pasca-proses), `borneo/cars.js` (kenderaan) dan `borneo/world.js` (instancing, geometri, langit).

## Ujian

`node --test borneo/core.test.js`
