// Everything about this edition of the forum in one place.
// Values left as null show "to be announced" on the site instead of invented details.
export const EVENT = {
  name: "REDIRECTION",
  tagline: "Rethink business, Redirect value",
  // Line printed on the sponsor banner in the hall (and the hashtag of the edition).
  slogan: "Redirect your future",

  // ISO date with time zone, e.g. "2026-11-25T08:30:00+01:00". Drives the Home countdown.
  // 11 November 2026, doors open 07:30 (Tunis).
  date: "2026-11-11T07:30:00+01:00",

  venue: {
    name: "École Supérieure des Communications de Tunis (SUP'COM)",
    address: "Cité Technologique des Communications, Route de Raoued Km 3.5, 2083 El Ghazala, Ariana, Tunisie",
    mapEmbed: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3190.936710397326!2d10.1877739!3d36.8918623!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x12e2cb6fc49b7883%3A0x84da64ea383c01d2!2s%C3%89cole%20Sup%C3%A9rieure%20des%20communications%20de%20Tunis!5e0!3m2!1sfr!2stn!4v1761565205564!5m2!1sfr!2stn",
    mapLink: "https://www.google.com/maps/search/?api=1&query=36.8918623,10.1877739",
  },

  // Day schedule, in order (from the official programme).
  program: [
    { time: "07:30", title: "Check-in" },
    { time: "09:00", title: "Opening ceremony" },
    { time: "09:15", title: "Conference" },
    { time: "09:55", title: "Keynotes" },
    { time: "11:30", title: "Coffee break & music" },
    { time: "13:00", title: "Round table" },
    { time: "14:00", title: "Workshops" },
    { time: "15:30", title: "End of the forum" },
  ],

  // Registration form, saved through /api/register (the Node server with SQLite). The
  // check-in page (/checkin) is unlocked by the server: its password hash and session
  // secret live in the server's .env, never in the website code.
  registration: {
    open: true,
  },

  teaser: {
    video: "/media/teaser.mp4",
  },
};
