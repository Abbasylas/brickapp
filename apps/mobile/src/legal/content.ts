export type Section = { heading: string; body: string[] };
export type Doc = { bullets?: boolean; title: string; note?: string; intro?: string; sections: Section[]; closing?: string };

/** Written from what the app and API actually do. Draft: needs the store's legal review before launch. */
export const PRIVACY: Doc = {
  title: 'Privacy policy',
  note: 'Demo draft. A real release would need review by the store and its lawyers (including Lebanese Law 81/2018). This app is an unofficial demo and not a live store app.',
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

/** Transcribed from the in-store "Found it for less?" sign. Sample text for the demo: needs the store's permission before any release. */
export const PRICE_MATCH: Doc = {
  bullets: true,
  title: 'Price match',
  note: 'Sample text for this unofficial demo, based on a store sign. It is not an offer, and the store has not approved it here.',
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

/** Shown in the app (My Brick Club > About this demo). Plain wording so nobody mistakes the demo for the real store's app. */
export const ABOUT_DEMO: Doc = {
  title: 'About this demo',
  note: 'This is an unofficial demo app. It is not published or endorsed by the LEGO Group, and it is not a live store app.',
  intro: 'Brick Store is a portfolio project that shows how a barcode scan, a pickup reservation and a few in-store games could work for a toy shop in Lebanon.',
  sections: [
    { heading: 'Sample data only', body: [
      'Prices, stock, reservations, rewards and pickup codes are demo data. Nothing here is a real offer, a real reservation or a real sale, and no payment is taken.',
      'Do not rely on anything in this app when you shop. Check prices and stock with the store.' ] },
    { heading: 'Brands', body: [
      'LEGO® is a trademark of the LEGO Group, which does not sponsor, authorize or endorse this project. Set names and numbers are used only to say which product a screen is about.',
      'Toys"R"Us and other names belong to their owners. The Brick Store name, wordmark and Brick Club are proposals for this demo, not official brand assets.',
      'Illustrations in the app are generated sample art, not LEGO product photos.' ] },
    { heading: 'Your data', body: [
      'In the demo, the phone number and code screens use a fake code. Do not enter a real number you are not willing to share. The privacy page describes what the app is designed to keep.' ] },
    { heading: 'Before any real release', body: [
      'A real launch would need the store\'s written approval, approved product photos and price feeds, a legal review of the privacy and price-match text, and agreement with the LEGO Group on brand use.' ] },
  ],
};
