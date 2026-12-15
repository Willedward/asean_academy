/* ------------------------------------------------------------------------------------------------
 * EVERYTHING THE FOUNDERS BLOCK ON THE LANDING PAGE SAYS. Edit the words here; nothing else needs to change.
 * Every text has an English (en) and a Bahasa Indonesia (id) version. Keep both.
 *
 * HOW TO ADD A PHOTO
 *   1. Drop the picture in apps/web/public/founders/ (a JPEG or WebP about 600 px wide is plenty),
 *      for example apps/web/public/founders/hostel.jpg
 *   2. Put its path in `photo`, for example  photo: "/founders/hostel.jpg",  on the journal entry below.
 *   A founder's portrait works the same way (`photo` on the founder; a square picture, about 480 px).
 *
 * WHAT VISITORS NEVER SEE
 *   - Any text that still has a [bracket] in it, in either language. Write the real words to make it appear.
 *   - A journal entry without a photo, or with bracket text. If no entry is ready, the whole journal is hidden.
 *   - A missing quote (leave `quote` out). A missing portrait shows the founder's first letter in a circle.
 *   - A "Before you apply" point whose `detail` still has brackets shows only its bold first words.
 * ---------------------------------------------------------------------------------------------- */

/** One text in both languages. */
export type Text = { en: string; id: string };

export type FounderLink = { kind: "linkedin" | "instagram"; href: string; label: string };

export type Founder = {
  name: string;
  /** The short name on the letter's signature. */
  signature: string;
  /** Shown above the name, small and in capitals. */
  badge: Text;
  role: Text;
  /** A path under apps/web/public, e.g. "/founders/william.webp". Leave "" for the initial circle. */
  photo: string;
  /** "From the founders" letter sign-off line, e.g. "William Sugiharto, co-founder". */
  signedAs: Text;
  timeline: { when: Text; what: Text }[];
  /** Leave out (or keep in brackets) until the founder writes it. */
  quote?: Text;
  links: FounderLink[];
};

export type JournalEntry = {
  /** A path under apps/web/public, e.g. "/founders/first-week.jpg". Leave "" until there is a photo. */
  photo: string;
  /** "tall" pictures are 3:4, "wide" ones 4:3. */
  shape: "tall" | "wide";
  /** What the photo shows, for people who can't see it. */
  alt: Text;
  /** The small line above the caption, e.g. "2022 · William". */
  when: Text;
  caption: Text;
};

export type FoundersContent = {
  eyebrow: Text;
  title: Text;
  lede: Text;
  letter: {
    letterhead: string;
    place: Text;
    greeting: Text;
    paragraphs: Text[];
    /** How many paragraphs show before "Read the full letter". The rest, the sign-off and the signatures open with it. */
    shownBeforeMore: number;
    signOff: Text;
    /** A short P.S. under the signatures. Leave out for none. */
    ps?: Text;
  };
  founders: Founder[];
  journal: { title: Text; years: Text; scrollHint: Text; entries: JournalEntry[] };
  beforeYouApply: { title: Text; lede: Text; points: { lead: Text; detail?: Text }[] };
  check: { title: Text; line: Text; button: Text };
};

export const FOUNDERS: FoundersContent = {
  eyebrow: { en: "From the founders", id: "Dari para pendiri" },
  title: {
    en: "Two Indonesian students who left home at 14 for school in Singapore",
    id: "Dua pelajar Indonesia yang merantau ke Singapura untuk sekolah di usia 14 tahun",
  },
  lede: {
    en: "We know the forms, the tests, the hostel and the homesickness, because we lived them.",
    id: "Kami tahu formulirnya, tesnya, kehidupan asrama, dan rasa rindu rumah, karena kami sendiri mengalaminya.",
  },

  letter: {
    letterhead: "NextScholar",
    place: { en: "Singapore, December 2026", id: "Singapura, Desember 2026" },
    greeting: { en: "Dear parents,", id: "Bapak dan Ibu yang kami hormati," },
    paragraphs: [
      {
        en: "A few years ago we were the children sitting this test, far from home and guessing what it would ask.",
        id: "Beberapa tahun lalu kami adalah anak-anak yang mengikuti tes ini, jauh dari rumah dan menebak-nebak apa yang akan ditanyakan.",
      },
      {
        en: "We were lucky to have people who showed us the way.",
        id: "Kami beruntung punya orang yang menunjukkan jalannya.",
      },
      {
        en: "NextScholar is how we pass that on: practice that looks like the real papers, a clear plan to test day, and a report so you always know how your child is doing.",
        id: "NextScholar adalah cara kami meneruskannya: latihan yang mirip soal asli, rencana jelas sampai hari tes, dan laporan agar Anda selalu tahu perkembangan anak Anda.",
      },
      {
        en: "We can't promise a scholarship. Nobody honestly can. We can promise your child will walk in prepared.",
        id: "Kami tidak bisa menjanjikan beasiswa. Tidak ada yang bisa menjanjikannya dengan jujur. Yang bisa kami janjikan: anak Anda masuk ruang tes dengan siap.",
      },
    ],
    shownBeforeMore: 2,
    signOff: { en: "With warm regards,", id: "Salam hangat," },
    ps: { en: "P.S. Our own stories are just below this letter.", id: "P.S. Cerita kami berdua ada tepat di bawah surat ini." },
  },

  founders: [
    {
      name: "William Sugiharto",
      signature: "William",
      badge: { en: "ASEAN Scholar · 2022", id: "Penerima Beasiswa ASEAN · 2022" },
      role: { en: "Co-founder · Content and technology", id: "Salah satu pendiri · Konten dan teknologi" },
      photo: "/founders/william.webp",
      signedAs: { en: "William Sugiharto, co-founder", id: "William Sugiharto, salah satu pendiri" },
      timeline: [
        { when: { en: "2022", id: "2022" }, what: { en: "From SMPK Penabur Serang, Kota Serang, Banten", id: "Dari SMPK Penabur Serang, Kota Serang, Banten" } },
        { when: { en: "Sec 3–4", id: "Sec 3–4" }, what: { en: "Ngee Ann Secondary School · Victoria Hall", id: "Ngee Ann Secondary School · Victoria Hall" } },
        { when: { en: "A-Levels", id: "A-Levels" }, what: { en: "Anglo-Chinese Junior College · ACS (Independent) Boarding School", id: "Anglo-Chinese Junior College · ACS (Independent) Boarding School" } },
        { when: { en: "Now", id: "Sekarang" }, what: { en: "NUS, Computer Science and Mathematics", id: "NUS, Ilmu Komputer dan Matematika" } },
      ],
      quote: {
        en: "I was hesitant, even scared, to sign up for this scholarship, but my parents insisted. I've been grateful ever since: that decision completely changed my life.",
        id: "Awalnya saya ragu, bahkan takut, untuk mendaftar beasiswa ini, tetapi orang tua saya bersikeras. Sejak itu saya selalu bersyukur: keputusan itu benar-benar mengubah hidup saya.",
      },
      links: [
        { kind: "linkedin", href: "https://www.linkedin.com/in/william-sugiharto-33079b284/", label: "LinkedIn" },
        { kind: "instagram", href: "https://www.instagram.com/willedward13/", label: "@Willedward13" },
      ],
    },
    {
      name: "Alvaro Wijaya",
      signature: "Alvaro",
      badge: { en: "School-based scholar · 2022", id: "Penerima beasiswa sekolah · 2022" },
      role: { en: "Co-founder · Product and design", id: "Salah satu pendiri · Produk dan desain" },
      photo: "",
      signedAs: { en: "Alvaro Wijaya, co-founder", id: "Alvaro Wijaya, salah satu pendiri" },
      timeline: [
        { when: { en: "2022", id: "2022" }, what: { en: "From Surabaya, East Java", id: "Dari Surabaya, Jawa Timur" } },
        { when: { en: "Secondary", id: "Sekolah menengah" }, what: { en: "ACS (Independent), Integrated Programme · ACS (Independent) Boarding School", id: "ACS (Independent), Integrated Programme · ACS (Independent) Boarding School" } },
        { when: { en: "IB Diploma", id: "IB Diploma" }, what: { en: "ACS (Independent)", id: "ACS (Independent)" } },
        { when: { en: "Now", id: "Sekarang" }, what: { en: "NUS, Business Administration", id: "NUS, Administrasi Bisnis" } },
      ],
      quote: { en: "[Alvaro's personal line, 20 to 30 words.]", id: "[Kalimat pribadi Alvaro, 20 sampai 30 kata.]" },
      links: [
        { kind: "linkedin", href: "https://www.linkedin.com/in/alvarovw/", label: "LinkedIn" },
        { kind: "instagram", href: "https://www.instagram.com/alvarovince.w/", label: "@alvarovince.w" },
      ],
    },
  ],

  journal: {
    title: { en: "Our years in Singapore", id: "Tahun-tahun kami di Singapura" },
    years: { en: "2022 – now", id: "2022 – sekarang" },
    scrollHint: { en: "Scroll for more →", id: "Geser untuk melihat lainnya →" },
    /* One line per photo. An entry shows only once it has a photo and no [brackets] left. */
    entries: [
      { photo: "", shape: "tall", alt: { en: "Leaving home", id: "Berangkat dari rumah" }, when: { en: "2022 · William", id: "2022 · William" }, caption: { en: "[The first flight, and who saw you off.]", id: "[Penerbangan pertama, dan siapa yang mengantar.]" } },
      { photo: "", shape: "wide", alt: { en: "The first week", id: "Minggu pertama" }, when: { en: "2022 · Alvaro", id: "2022 · Alvaro" }, caption: { en: "[What surprised you most.]", id: "[Apa yang paling mengejutkan.]" } },
      { photo: "", shape: "tall", alt: { en: "Hostel life", id: "Kehidupan asrama" }, when: { en: "Victoria Hall · William", id: "Victoria Hall · William" }, caption: { en: "[Your room, a roommate, one real detail.]", id: "[Kamarmu, teman sekamar, satu detail nyata.]" } },
      { photo: "", shape: "wide", alt: { en: "A school day", id: "Satu hari di sekolah" }, when: { en: "ACS (Independent) · Alvaro", id: "ACS (Independent) · Alvaro" }, caption: { en: "[The hardest subject at first, and what helped.]", id: "[Pelajaran tersulit di awal, dan apa yang membantu.]" } },
      { photo: "", shape: "tall", alt: { en: "Friends across ASEAN", id: "Teman dari seluruh ASEAN" }, when: { en: "[Year] · William", id: "[Tahun] · William" }, caption: { en: "[Friends from which countries, and what you still do together.]", id: "[Teman dari negara mana saja, dan apa yang masih kalian lakukan bersama.]" } },
      { photo: "", shape: "wide", alt: { en: "Going home for the holidays", id: "Pulang kampung saat liburan" }, when: { en: "[Year] · Alvaro", id: "[Tahun] · Alvaro" }, caption: { en: "[What had changed in you.]", id: "[Apa yang berubah dalam dirimu.]" } },
      { photo: "", shape: "tall", alt: { en: "Now, at NUS", id: "Sekarang, di NUS" }, when: { en: "2026 · Both", id: "2026 · Berdua" }, caption: { en: "[Where you are today.]", id: "[Di mana kalian sekarang.]" } },
    ],
  },

  beforeYouApply: {
    title: { en: "Before you apply", id: "Sebelum mendaftar" },
    lede: { en: "What we'd tell a friend's family.", id: "Yang akan kami sampaikan kepada keluarga sahabat kami sendiri." },
    points: [
      {
        lead: { en: "It's competitive.", id: "Persaingannya ketat." },
        detail: { en: "We can't promise a place, and nobody honestly can.", id: "Kami tidak bisa menjanjikan tempat, dan tidak ada yang bisa menjanjikannya dengan jujur." },
      },
      {
        lead: { en: "Your child lives far from home at 14 or 15.", id: "Anak Anda tinggal jauh dari rumah di usia 14 atau 15 tahun." },
        detail: { en: "[How your families coped.]", id: "[Bagaimana keluarga kami menghadapinya.]" },
      },
      {
        lead: { en: "Results keep mattering.", id: "Nilai tetap penting." },
        detail: { en: "The ASEAN Scholarship is renewed every year, based on how your child does at school.", id: "Beasiswa ASEAN diperpanjang setiap tahun, berdasarkan prestasi anak Anda di sekolah." },
      },
    ],
  },

  check: {
    title: { en: "See where your child stands today", id: "Lihat posisi anak Anda hari ini" },
    line: { en: "A free maths check, about 15 minutes, no payment.", id: "Cek matematika gratis, sekitar 15 menit, tanpa biaya." },
    button: { en: "Try the free maths check", id: "Coba cek matematika gratis" },
  },
};

/* ---------------- the hiding rules (tested in founders.test.tsx) ---------------- */
export type Lang = "en" | "id";

/** True when a text is written: not empty and no [bracket] left. */
export const ready = (s: string | undefined): s is string => !!s && s.trim() !== "" && !s.includes("[");

/** The text in this language, or null when it isn't ready to show. Both languages must be ready, so a page never
 *  shows a line in English that is still a placeholder in Bahasa. */
export function shown(x: Text | undefined, lang: Lang): string | null {
  if (!x || !ready(x.en) || !ready(x.id)) return null;
  return x[lang];
}

/** The journal entries a visitor sees: a photo, and every text ready. Empty means the journal is hidden. */
export const readyJournal = (entries: JournalEntry[]) =>
  entries.filter((e) => ready(e.photo) && shown(e.alt, "en") !== null && shown(e.when, "en") !== null && shown(e.caption, "en") !== null);
