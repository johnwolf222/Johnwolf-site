// Intrinsic dimensions of the approved files. CSS controls displayed size.
const artwork = {
  '/brands/chick-muy-caliente/case-study-cover-2026.png': {width:1376, height:768},
  '/brands/chick-muy-caliente/campaign-artwork.webp': {width:901, height:462},
  '/brands/chick-muy-caliente/logo-identity.webp': {width:1090, height:623},
  '/brands/chick-muy-caliente/color-palette.webp': {width:2048, height:1152},
  '/brands/chick-muy-caliente/typography.webp': {width:2048, height:1152},
  '/brands/chick-muy-caliente/brand-personality.webp': {width:2048, height:1152},
  '/brands/riches/case-study-cover-2026.png': {width:1920, height:1080},
  '/brands/riches/primary-mark.webp': {width:1920, height:1080},
  '/brands/riches/editorial-portrait.webp': {width:1350, height:1080},
  '/brands/riches/the-code.webp': {width:1920, height:1080},
  '/brands/riches/the-mark.webp': {width:1920, height:1080},
  '/brands/riches/image-overview.webp': {width:1920, height:1080},
  '/brands/riches/typography.webp': {width:1920, height:1080},
  '/brands/riches/the-palette.webp': {width:1920, height:1080},
  '/brands/riches/palette-overview.webp': {width:1920, height:1080},
  '/brands/riches/riches-portrait-dec30.jpg': {width:1536, height:864},
  '/brands/riches/riches-mood-board-dec30.jpg': {width:1536, height:865},
  '/brands/riches/riches-palette-dec30.png': {width:1920, height:1080},
  '/brands/riches/riches-wordmark-dec30.jpg': {width:1536, height:864},
  '/brands/riches/riches-packaging-dec30.jpg': {width:1536, height:864},
  '/brands/riches/riches-packaging-detail-dec30.jpg': {width:1536, height:864},
  '/brands/riches/riches-products-dec30.jpg': {width:1536, height:864},
  '/brands/riches/riches-closing-portrait-dec31.png': {width:1920, height:1080},
  '/brands/bring-love-back/cover.webp': {width:1672, height:941},
  '/brands/bring-love-back/heart-echo.webp': {width:1672, height:941},
  '/brands/bring-love-back/better-half-linework.webp': {width:1920, height:1080},
  '/brands/bring-love-back/better-half-color.webp': {width:1920, height:1080},
  '/brands/bring-love-back/crosswalk.webp': {width:1440, height:810},
  '/brands/bring-love-back/heart.webp': {width:1440, height:810},
  '/brands/bring-love-back/press.webp': {width:1440, height:810},
  '/brands/inkzilla/case-study-cover-2026.png': {width:1920, height:1080},
  '/brands/inkzilla/tattooed-hands.webp': {width:1920, height:1080},
  '/brands/inkzilla/neon-sign.webp': {width:1395, height:768},
  '/brands/inkzilla/primary-wordmark.webp': {width:1920, height:1080},
  '/brands/inkzilla/white-wordmark-portrait.webp': {width:1920, height:1080},
  '/brands/brewty/case-study-cover-2026.png': {width:1376, height:768},
  '/brands/brewty/combined-artwork.webp': {width:1920, height:1080},
  '/brands/chit-chat/speech-bubble-logo.webp': {width:1542, height:1494},
  '/brands/chit-chat/microphone-doodles.webp': {width:1679, height:937},
  '/brands/chit-chat/podcast-hosts.webp': {width:1376, height:768},
  '/brands/nurush/nurush-produce-wordmark-dec31.jpg': {width:1739, height:1024},
  '/brands/nurush/nurush-wordmark-study-dec31.png': {width:1376, height:768},
  '/brands/nurush/nurush-market-palette-dec31.png': {width:1376, height:768},
  '/brands/nurush/nurush-grocery-bag-dec31.png': {width:1376, height:768},
  '/brands/nurush/nurush-primary-logo-dec31.png': {width:2048, height:768},
  '/brands/nurush/stories-cover.webp': {width:1440, height:810},
  '/brands/nurush/green-identity.webp': {width:1440, height:810},
  '/logos/nurush.webp': {width:1000, height:311},
  '/brands/suggested-solutions/cover.webp': {width:1672, height:941},
  '/brands/suggested-solutions/tag-friends.webp': {width:1679, height:937},
  '/brands/suggested-solutions/select-more.webp': {width:1376, height:768},
  '/brands/suggested-solutions/write-more.webp': {width:1376, height:768},
};
export const artworkSize = src => artwork[src];

// The grid stylesheet explicitly sets aspect-ratio:auto, overriding
// the pre-decode ratio provided by HTML width and height attributes.
export function gridArtworkSize(src) {
  const size = artworkSize(src);
  if (!size) return {};
  return {...size, style:{aspectRatio:`auto ${size.width} / ${size.height}`}};
}
