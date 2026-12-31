# What's New

**country-coder** is an open source project. You can submit bug reports, help out,
or learn more by visiting our project page on GitHub:  :octocat: https://github.com/rapideditor/country-coder

Please star our project on GitHub to show your support! ⭐️

_Breaking changes, which may affect downstream projects, are marked with a_ ⚠️


<!--
# A.B.C
##### YYYY-MMM-DD
*

[#xxx]: https://github.com/rapideditor/country-coder/issues/xxx
-->

# 6.1.0
##### 2026-Dec-31
* ⚠️ TypeScript: `geometry` of a `RegionFeature` and `ccTLD` of `RegionFeatureProperties` can be `null`, to match the actual data ([#184])
  * Code that reads `feature.geometry` may need a null check now. Features defined only by their members (e.g. United Kingdom) have no geometry of their own
* Fix bounding box queries returning the same feature more than once, in `featuresContaining()` and functions like `iso1A2Codes()` ([#182])
* Fix `maxLevel` being ignored for locations in Antarctica, which is a `region`, not a `country` ([#183])
* Border refinements:
  * Fix small overlaps ([#189]): Canada - Saint Pierre and Miquelon, China - Taiwan, China - Macau, Azerbaijan - Turkmenistan, Indonesia - Papua New Guinea, United States - Cuba
  * Close thin gaps at sea ([#190]): Saint-Barthélemy, Great Chagos Bank, Lesser Sunda Islands
* Development: check the borders for invalid geometry, overlaps and gaps when building ([#188],[#190])

[#182]: https://github.com/rapideditor/country-coder/issues/182
[#183]: https://github.com/rapideditor/country-coder/issues/183
[#184]: https://github.com/rapideditor/country-coder/issues/184
[#188]: https://github.com/rapideditor/country-coder/issues/188
[#189]: https://github.com/rapideditor/country-coder/issues/189
[#190]: https://github.com/rapideditor/country-coder/issues/190


# 6.0.0
##### 2026-Nov-13
* ⚠️ country-coder is published as an ES module only ([#180])
  * The CommonJS build (`dist/country-coder.cjs`) is removed. `require()` loads the ES module instead, which needs Node 20.19+ or 22.12+
  * The browser bundle (`dist/country-coder.iife.js`) is unchanged
* ⚠️ TypeScript improvements ([#179])
  * All public types are exported: `RegionFeature`, `RegionFeatureProperties`, `RegionFeatureCollection`, `CodingOptions`, `Location`, `Vec2`, `Bbox`, `PointGeometry`, `PointFeature`
  * New `Level` type for the `level` and `maxLevel` options, so typos are caught at compile time
  * The `withProp` option takes a property name of `RegionFeatureProperties` instead of any string
  * `PointGeometry` and `PointFeature` are the GeoJSON `Point` and `Feature<Point>` types, so GeoJSON values can be passed as locations
  * `aggregateFeature()` is typed as returning a `Feature<MultiPolygon>`
  * TypeScript projects need TypeScript 5.0 or later
* `@types/geojson` is a dependency now, so the GeoJSON types resolve for TypeScript users ([#180])
* Fix invalid codes like `de-by` resolving to a real feature (Belarus) ([#152],[#173])
* Fix coding functions like `iso1A2Code()` modifying the options passed to them, which also leaked those options into later calls ([#181])
* Recommend string identifiers over numeric ones in the docs ([#170])
* Development: switch to oxlint and TypeScript 7, check the package with publint and arethetypeswrong ([#179],[#180])

[#152]: https://github.com/rapideditor/country-coder/issues/152
[#170]: https://github.com/rapideditor/country-coder/issues/170
[#173]: https://github.com/rapideditor/country-coder/issues/173
[#179]: https://github.com/rapideditor/country-coder/issues/179
[#180]: https://github.com/rapideditor/country-coder/issues/180
[#181]: https://github.com/rapideditor/country-coder/issues/181


# 5.6.1
##### 2026-Jan-31
* Fix TypeScript for node resolution packages ([#163],[#164])

[#163]: https://github.com/rapideditor/country-coder/issues/163
[#164]: https://github.com/rapideditor/country-coder/issues/164


# 5.6.0
##### 2025-Oct-21
* This project uses [`bun`](https://bun.com/) now, for simpler developer tooling ([#160])

[#160]: https://github.com/rapideditor/country-coder/issues/160


# 5.5.1
##### 2025-Jul-18
* Border refinements:
  * Ukraine - Russia ([#153])
  * Austria - Hungary ([#154])
  * France - Spain ([#155])

[#153]: https://github.com/rapideditor/country-coder/issues/153
[#154]: https://github.com/rapideditor/country-coder/issues/154
[#155]: https://github.com/rapideditor/country-coder/issues/155


# 5.5.0
##### 2025-Jul-18
* Test against Node 24
* Support some regional emoji flags ([#157])

[#157]: https://github.com/rapideditor/country-coder/issues/157


# 5.4.0
##### 2025-Apr-28
* Drop support for Node 18
* Improved TypeScript definitions ([#145])
* Border refinements:
  * Slovakia - Hungary ([#146])
  * Italy - Slovenia ([#147])
  * Malaysia - Philippines ([#148])
  * Brazil ([#149])
  * Canada - United States([#150])
  * Germany - Switzerland ([#151])

[#145]: https://github.com/rapideditor/country-coder/issues/145
[#146]: https://github.com/rapideditor/country-coder/issues/146
[#147]: https://github.com/rapideditor/country-coder/issues/147
[#148]: https://github.com/rapideditor/country-coder/issues/148
[#149]: https://github.com/rapideditor/country-coder/issues/149
[#150]: https://github.com/rapideditor/country-coder/issues/150
[#151]: https://github.com/rapideditor/country-coder/issues/151


# 5.3.1
##### 2024-Dec-13
* Cyprus border refinements and corrections ([#139], [#140], [#143])

[#139]: https://github.com/rapideditor/country-coder/issues/139
[#140]: https://github.com/rapideditor/country-coder/issues/140
[#143]: https://github.com/rapideditor/country-coder/issues/143


# 5.3.0
##### 2024-Jul-17
* Support Sark/CQ in CLDR 43, Unicode 16 ([#137])

[#137]: https://github.com/rapideditor/country-coder/issues/137


# 5.2.2
##### 2023-Sep-26
* Include 'types' in export map ([#133])

[#133]: https://github.com/rapideditor/country-coder/issues/133


# 5.2.1
##### 2023-Jul-12
* Bump dependency versions
* Adjust TW polygon to include Matsu and Wuqiu islands ([#127], [#128])

[#127]: https://github.com/rapideditor/country-coder/issues/127
[#128]: https://github.com/rapideditor/country-coder/issues/128


# 5.2.0
##### 2023-Mar-12
* Bump dependency versions
* Switch country-coder to a scoped package under the rapideditor org: `@rapideditor/country-coder`
  * ⚠️ Note: projects that depend on country-coder may need to update their code


# 5.1.0
##### 2022-Dec-09
* Close seam along Swiss-German border ([#61])
* Make Ireland less spiky ([#oci-528])
* Bump dependency versions

[#61]: https://github.com/rapideditor/country-coder/issues/61
[#oci-528]: https://github.com/osmlab/osm-community-index/issues/528


# 5.0.4
##### 2022-May-04
* Avoid `for..in` over arrays ([#59],[#60])
* Fix EU membership for France ([#47],[#55])
* Add GB-UKM for UK Mainland ([#52])

[#60]: https://github.com/rapideditor/country-coder/issues/60
[#59]: https://github.com/rapideditor/country-coder/issues/59
[#55]: https://github.com/rapideditor/country-coder/issues/55
[#52]: https://github.com/rapideditor/country-coder/issues/52
[#47]: https://github.com/rapideditor/country-coder/issues/47


# 5.0.3
##### 2021-Jun-24
* Remove "browser" from the export map ([#45])

[#45]: https://github.com/rapideditor/country-coder/issues/45


# 5.0.2
##### 2021-Jun-17
* Add an export map to `package.json`, fix file extensions again


# 5.0.1
##### 2021-Jun-15
* Use explicit file extensions for .cjs and .mjs exports ([#44])


# 5.0.0
##### 2021-Jun-14
* ⚠️ Replace microbundle with [esbuild](https://esbuild.github.io/) for super fast build speed. Outputs are now:
  * `"source": "./src/country-coder.ts"`  - TypeScript source file
  * `"types": "./dist/country-coder.d.ts"` - TypeScript definition file
  * `"main": "./dist/country-coder.cjs"` - CJS bundle, modern JavaScript, works with `require()`
  * `"module": "./dist/country-coder.mjs"` - ESM bundle, modern JavaScript, works with `import`
  * `"browser": "./dist/country-coder.iife.js"` - IIFE bundle, modern JavaScript, works in browser `<script>` tag
  * Note: v4.1.0 was broken for some uses because of an improper "exports" specification ([#44])
* ⚠️ country-coder is marked as `"type": "module"` now
* ⚠️ Dropped support for old browsers like Internet Explorer on https://ideditor.codes
* Use TypeScript / ts-jest for testing ([#43])

[#43]: https://github.com/rapideditor/country-coder/issues/43
[#44]: https://github.com/rapideditor/country-coder/issues/44


# 4.1.0
##### 2021-Jun-04
* country-coder now publishes various builds in UMD, CJS, ES6 Module thanks to [microbundle](https://github.com/developit/microbundle)
  * The UMD bundle works in the browser now too
* Added functions for working with ccTLD (country code top-level internet domain) ([#12])
* Extract Crimea into its own feature out of European Russia ([#15])
* Move Chukchi Peninsula from European Russia to Asian Russia ([#31])
* Support bbox querying ([#32])

[#12]: https://github.com/rapideditor/country-coder/issues/12
[#15]: https://github.com/rapideditor/country-coder/issues/15
[#31]: https://github.com/rapideditor/country-coder/issues/31
[#32]: https://github.com/rapideditor/country-coder/issues/32
