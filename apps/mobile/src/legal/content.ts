export type Section = { heading: string; body: string[] };
export type Doc = { bullets?: boolean; title: string; note?: string; intro?: string; sections: Section[]; closing?: string };

/** Written from what the app and API actually do. Draft: needs the store's legal review before launch. */
export const PRIVACY: Doc = {
  title: 'Privacy policy',
  note: 'Draft for review by the store and its lawyers (including Lebanese Law 81/2018) before the app is released.',
  intro: 'Brick Store works without an account. This page says what is kept, where, and how to remove it.',
  sections: [
    { heading: 'Without an account', body: [
      'Your bag, wishlist, recent lookups and chosen store stay on your phone. Nothing is uploaded until you join Brick Club.',
      'The camera reads barcodes on your phone only. Pictures are never saved or sent anywhere.',
      'The app does not use your location, and has no ads, chat, child profiles or public leaderboards.' ] },
    { heading: 'If you join Brick Club', body: [
      'We ask for a Lebanese mobile number and send one text message with a 6-digit code to confirm it is yours. That text is the only reason we message your number.',
      'Your number is stored as a keyed hash (to recognise you) and an encrypted copy (to send the code). The app shows only its last two digits. Codes are never stored or written to logs.',
      'We then keep: your optional display name, wishlist, collection, restock alerts, game progress (XP and badges), your reservations, and your notification token if you turn notifications on.' ] },
    { heading: 'Reservations', body: [
      'A reservation shares your member account, the sets and the branch with that branch\'s team so they can prepare it. Payment happens at the counter.',
      'Your pickup code is shown only to you, and only once the reservation is Ready.' ] },
    { heading: 'Notifications and offers', body: [
      'Pickup updates are sent because you asked for the reservation. Restock alerts are sent only for items you chose, and phone notifications are off until you switch them on.',
      'Offers and news are off unless you turn them on in My Brick Club. You can switch either off at any time.' ] },
    { heading: 'How it is protected', body: [
      'Connections use encryption. Your sign-in is kept in your phone\'s secure storage and expires after 60 days without use. Staff accounts are separate from member accounts and use their own passwords and codes.' ] },
    { heading: 'Your choices', body: [
      'Log out to end the session on this phone. Delete my account (in My Brick Club) removes your profile, wishlist, collection, alerts, XP, badges and notification tokens, and signs you out everywhere. It cannot be undone.',
      'Reservation records are kept without your name or number for the store\'s own records.' ] },
    { heading: 'Questions', body: [ 'Ask a team member at any branch.' ] },
  ],
};

/** Transcribed from the in-store "Found it for less?" sign. */
export const PRICE_MATCH: Doc = {
  bullets: true,
  title: 'Price match',
  intro: 'Found the exact same item at a lower regular price at another toy retailer in Lebanon? We may match the price for you.',
  sections: [
    { heading: 'To qualify', body: [
      'The item must be exactly the same brand, reference, size and version.',
      'The lower price must be the competitor\'s regular price. Sale items, discounts and special offers are excluded.',
      'The offer must be from another toy retailer in Lebanon.',
      'Online marketplaces, overseas websites and private sellers are excluded.',
      'Clearance, damaged, display, bundle, loyalty-only and coupon prices are excluded.',
      'Price Match cannot be combined with another Toys“R”Us or LEGO promotion or discount.',
      'The request must be made before payment.',
      'Proof of the competitor\'s price must be shown to our team.',
      'Price Match is subject to Store Manager approval.' ] },
  ],
  closing: 'Show us the price and ask our team at the cashier for assistance.',
};
