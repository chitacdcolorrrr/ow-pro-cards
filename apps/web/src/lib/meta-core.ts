/**
 * Lazy-loaded domain action chunk (keeps Blitz, Ult Draft, Supply mutations, Craft,
 * Micro-Folios, Roster, Wishlist, Imprint & Lore CDR strictly out of first-screen blocking JS).
 */
export {
  applyScoutingBlitzReward,
  claimRestedHarvestPack,
  claimUltDraftChoice,
  evaluateTrophies,
  executeCraftRecipe,
  findFoliosCompletedByCard,
  generateScoutingBlitz,
  markCardLoreRead,
  openOrResumeUltDraft,
  pickSupplySlot,
  recordNewRosterReactionsCdr,
  redeemThemePackVoucher,
  refreshSupplyShelf,
  sanitizeSave,
  scoreScoutingBlitz,
  sealCompletedFolio,
  setBookmarkedGoal,
  stampCardImprint,
  toggleSupplyPinSlot,
  toggleWishlistCard,
  validateDreamRoster,
} from "@ow-pro-cards/core";
