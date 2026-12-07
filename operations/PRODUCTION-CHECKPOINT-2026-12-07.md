# Production checkpoint — 2026-12-07

Status: Vercel READY; production domain verified resolves to deployment dpl_34YikuUSLfDoGkbJHvdDBQmjLPsV. Promotion mapping completed for johnwolfvision.com and www.johnwolfvision.com.

- Source repository: johnwolf222/Johnwolf-site
- Exact deployed commit: 2cceca46517e7f73d9bcb783996a5519f6c0d86b
- Release branch: release/lossless-head-qualified-dec07
- Previous production rollback commit: edb2446ca7a779305529b1abf729989c808e651e
- Previous deployment: dpl_Hc3chs7N5EqVcVnJ9F4SbeLvnk8
- Qualification run: 47943350869; preservation run: 47943739526; both successful.
- Head asset SHA256: 64641f9d906c3b91daaa987d5353aba7f3a20e5fb55aac65dbfcffdec97c5d06. Original model retained; build verifies source and derived integrity. Model bytes 20,022,596 to 13,556,864 (32.3% reduction).
- Paired Chrome slow-network lab test: full 3D readiness mean 125.725s to 93.3762s (25.73% faster); first contentful paint/LCP 2.460s to 2.420s (1.63% improvement). Two measurements per build, emulated network/CPU, software GPU; not field measurements. One head, 21 cards, header preserved, zero page errors in measured runs.
- Owner reports mobile smooth; report preceded independent domain mapping verification, so exact build at moment of owner's check is not independently established. Other device acceptance remains pending.

Scope: lossless head delivery only, original production design and animations retained. No other optimization candidates promoted. This record lives on a separate checkpoint branch so the deployed source SHA stays unchanged. Do not overwrite or merge unrelated experiments into the release. Resume from the deployed commit for future changes; P.O.V.E. Preserve, Optimize, Verify, Execute.
