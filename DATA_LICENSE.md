# Data License & Attribution (CC BY-SA 3.0)

## Dual-License Separation

This repository separates **software source code** from **derived esports player catalog data**:

- **Source Code (`packages/**`, `apps/**`, `scripts/**`)**: Licensed under the **MIT License** (see [`LICENSE`](./LICENSE)).
- **Derived Esports Catalog Data (`data-src/**`, `apps/web/public/data/catalog-*.json`, `apps/web/public/data/synergies-*.json`)**: Licensed under the **Creative Commons Attribution-ShareAlike 3.0 Unported License (CC BY-SA 3.0)** — <https://creativecommons.org/licenses/by-sa/3.0/>.

## Attribution

Historical player records, career timelines, tournament placements, and team rosters used to construct the structured catalog data are adapted from **Liquipedia Overwatch Wiki** (<https://liquipedia.net/overwatch/>), whose text content is available under **CC BY-SA 3.0**.

### Modifications Made

- Normalized regions (`KR`, `NA`, `EMEA`, `CN`, `APAC`), historical eras (`APEX`, `OWL`, `OWCS`, `OWWC`), and unified role eligibility (`TANK`, `DAMAGE`, `SUPPORT`, `FLEX`).
- Derived algorithmic and curated 40–99 OVR and 6-axis scouting metrics (`MEC`, `IMP`, `FLX`, `SYN`, `LON`, `ACH`) for gameplay simulation.
- Authored 100% original Chinese scouting commentary (`scoutNote`) and procedural visual metadata (`patternSeed`, geometric monogram codes, non-trademark color pairs).
- Compiled into compact columnar JSON (`schemaVersion: 1`) for client-side simulation.

## Non-Affiliation & Zero External IP Notice

- **Unofficial Fan Portfolio & Interactive Research Project**: This project is non-commercial, ad-free, and has no affiliation with, sponsorship from, or endorsement by Blizzard Entertainment, Inc., Activision Blizzard, ESL FACEIT Group, or any esports organization.
- **No Copyrighted Media Included**: Liquipedia player photographs, official team logos, and Blizzard artwork/hero icons are **not** covered by CC BY-SA 3.0 and are **strictly excluded** from this repository and its runtime assets. All card visuals are procedurally generated from original geometric SVG patterns and monogram typography.
