// Sponsorship tiers, highest first: this is the order visitors scroll through them.
// `color` dresses the tier's stands in the hall (canopy, counter, light pool).
export const SPONSOR_TIERS = [
  { key: "blue-diamond", label: "Blue Diamond", icon: "/sponsor/tiers/blue-diamond.webp", color: 0x4fc3ff },
  { key: "red-diamond", label: "Red Diamond", icon: "/sponsor/tiers/red-diamond.webp", color: 0xff4f62 },
  { key: "gold-crown", label: "Gold Crown", icon: "/sponsor/tiers/gold.webp", color: 0xf3b94a },
  { key: "silver-crown", label: "Silver Crown", icon: "/sponsor/tiers/silver.webp", color: 0xcfdbe8 },
];

// Sponsors of the forum, by tier (the packs of this edition).
// - `tier`: one of the SPONSOR_TIERS keys; null = not assigned yet (listed under "Partners").
// - `url: null` hides the website link until the right address is known.
// - `dark` puts white logos on a dark plate instead of the light one.
// - `photoCount`: pictures of the sponsor at the last forum, in /sponsors/<slug>/ (0 = none yet).
const sponsor = (slug, name, logo, url, photoCount, { tier = null, dark = false } = {}) => ({
  slug,
  name,
  logo: `/sponsor/sponsors/${logo}`,
  url,
  tier,
  dark,
  photos: Array.from({ length: photoCount }, (_, i) => `/sponsors/${slug}/${i + 1}.webp`),
});

export const SPONSORS = [
  // Blue Diamond
  sponsor("cognira", "Cognira", "cognira.svg", "https://www.cognira.com", 0, { tier: "blue-diamond" }),
  // Red Diamond
  // (left and right of the Blue Diamond stand on the back wall, in this order)
  sponsor("sagemcom", "Sagemcom", "sagemcom.png", "https://www.sagemcom.com", 3, { tier: "red-diamond" }),
  sponsor("tunisie-telecom", "Tunisie Telecom", "tunisie-telecom.svg", "https://www.tunisietelecom.tn", 3, { tier: "red-diamond" }),
  // Gold Crown
  sponsor("siemens", "Siemens", "siemens.svg", "https://www.siemens.com", 2, { tier: "gold-crown", dark: true }),
  sponsor("pwc", "PwC", "pwc.svg", "https://www.pwc.com", 2, { tier: "gold-crown" }),
  sponsor("talan", "Talan", "talan.svg", "https://www.talan.com", 0, { tier: "gold-crown" }),
  // Silver Crown
  sponsor("ey", "EY", "ey.webp", "https://www.ey.com", 1, { tier: "silver-crown" }),
  sponsor("harvest", "Harvest Group", "harvest.svg", null, 0, { tier: "silver-crown", dark: true }),
  sponsor("murex", "Murex", "murex.svg", "https://www.murex.com", 0, { tier: "silver-crown" }),
  sponsor("leoni", "LEONI", "leoni.svg", "https://www.leoni.com", 0, { tier: "silver-crown" }),
  sponsor("minotore", "Minotore", "minotore.svg", null, 2, { tier: "silver-crown", dark: true }),
  sponsor("wifak", "Wifak Bank", "wifak.webp", "https://www.wifakbank.com", 0, { tier: "silver-crown" }),
];

// One sponsors page per tier that has sponsors, in tier order, then "Partners" for
// anyone not assigned to a tier yet. Each entry lists indexes into SPONSORS.
export const SPONSOR_GROUPS = [
  ...SPONSOR_TIERS.map((tier, rank) => ({ ...tier, rank })),
  { key: "partners", label: "Partners", icon: null, rank: SPONSOR_TIERS.length },
]
  .map((group) => ({
    ...group,
    members: SPONSORS.map((s, i) => [s, i])
      .filter(([s]) => (group.key === "partners" ? !s.tier : s.tier === group.key))
      .map(([, i]) => i),
  }))
  .filter((group) => group.members.length > 0);
