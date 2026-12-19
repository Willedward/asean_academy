/* ------------------------------------------------------------------------------------------------
 * EVERYTHING THE "READING AT HOME" PAGE (/reading-at-home) SAYS. Edit the words here; nothing else needs to change.
 * Every text has an English (en) and a Bahasa Indonesia (id) version. Keep both.
 *
 * The founders' decision (Dec 2026): we encourage reading and never enforce it. This page recommends what and where
 * to read. It never sets quotas, streaks or rewards, and it promises no test result or scholarship.
 *
 * HOW TO ADD "OUR PICKS" (from William and Alvaro)
 *   Add an entry to `picks.items` at the bottom, for example
 *     { title: "Holes", author: "Louis Sachar", by: "William",
 *       why: { en: "Why you liked it…", id: "Mengapa Anda menyukainya…" } },
 *   The "Our picks" card appears as soon as one entry is ready. An entry with [bracket] text in either language
 *   stays hidden, so you can draft one safely. With no ready entries the whole card is hidden.
 * ---------------------------------------------------------------------------------------------- */
import type { Text } from "../interest/founders-content";

export type Book = {
  title: string;
  author: string;
  why: Text;
  /** Marked "for older readers" on the page. */
  older?: boolean;
};

export type Place = {
  /** A service's own name stays as it is; give both languages for a description such as "Your local library". */
  name: string | Text;
  /** Leave out when we are not sure of the exact address; the text then says how to find it. */
  url?: string;
  what: Text;
  /** An honest catch: sign-up, adverts, a paywall… */
  caveat?: Text;
};

export type Pick = { title: string; author: string; by: string; why: Text };

export type ReadingContent = {
  eyebrow: Text;
  title: Text;
  lede: Text;
  why: { title: Text; paragraphs: Text[] };
  encourage: { title: Text; intro: Text; tips: { head: Text; body: Text }[] };
  what: { title: Text; intro: Text; levelTip: Text; older: Text; groups: { name: Text; books: Book[] }[] };
  where: { title: Text; intro: Text; places: Place[] };
  news: { title: Text; paragraphs: Text[] };
  picks: { title: Text; intro: Text; items: Pick[] };
  closing: Text;
};

export const READING: ReadingContent = {
  eyebrow: { en: "For parents", id: "Untuk orang tua" },
  title: { en: "Reading at home", id: "Membaca di rumah" },
  lede: {
    en: "The quiet habit that helps most with English, and how to grow it without turning it into homework.",
    id: "Kebiasaan sederhana yang paling membantu kemampuan bahasa Inggris, dan cara menumbuhkannya tanpa menjadikannya PR.",
  },

  why: {
    title: { en: "Why reading matters for the English test", id: "Mengapa membaca penting untuk tes bahasa Inggris" },
    paragraphs: [
      {
        en: "The English paper for Sec 3 entry asks students to understand passages they have never seen, to know what words mean from how they are used, and to write clearly in their own words. All three grow with reading.",
        id: "Ujian bahasa Inggris untuk masuk Sec 3 meminta siswa memahami teks yang belum pernah mereka lihat, menebak arti kata dari cara kata itu dipakai, dan menulis dengan jelas menggunakan kata-kata sendiri. Ketiganya berkembang lewat membaca.",
      },
      {
        en: "A child who reads often is used to following a story for several pages, so a long passage feels less tiring. Most new words are learned by meeting them again and again, not from lists. And readers take in, without noticing, how good sentences are built, so their essays sound more natural.",
        id: "Anak yang sering membaca terbiasa mengikuti cerita sepanjang beberapa halaman, sehingga teks panjang tidak terasa melelahkan. Kebanyakan kata baru dipelajari karena sering ditemui, bukan dari daftar hafalan. Pembaca juga menyerap, tanpa sadar, cara kalimat yang baik disusun, sehingga esainya terdengar lebih alami.",
      },
      {
        en: "To be honest: reading is not a shortcut, and no amount of it guarantees a result or a scholarship. It works slowly, over months. But it is one of the few things that helps every part of the English test at once, and children often come to enjoy it for its own sake.",
        id: "Terus terang: membaca bukan jalan pintas, dan sebanyak apa pun tidak menjamin hasil tes atau beasiswa. Manfaatnya datang perlahan, dalam hitungan bulan. Namun membaca adalah salah satu dari sedikit hal yang membantu semua bagian tes bahasa Inggris sekaligus, dan sering kali anak akhirnya menikmatinya untuk dirinya sendiri.",
      },
    ],
  },

  encourage: {
    title: { en: "How to encourage it without forcing it", id: "Cara mendorong tanpa memaksa" },
    intro: {
      en: "Children read more when reading feels like their choice. These small habits help far more than rules.",
      id: "Anak lebih banyak membaca ketika membaca terasa sebagai pilihannya sendiri. Kebiasaan kecil berikut jauh lebih membantu daripada aturan.",
    },
    tips: [
      {
        head: { en: "Let them choose", id: "Biarkan anak memilih" },
        body: {
          en: "A comic, a football magazine or a fantasy series all count. Interest keeps a child reading; the level can rise later.",
          id: "Komik, majalah sepak bola, atau novel fantasi semuanya dihitung. Minat membuat anak terus membaca; tingkat kesulitannya bisa naik belakangan.",
        },
      },
      {
        head: { en: "Little and often", id: "Sedikit tetapi sering" },
        body: {
          en: "15 to 20 minutes on most days does more than a long session at the weekend. Before bed or after dinner works well for many families.",
          id: "15 sampai 20 menit hampir setiap hari lebih bermanfaat daripada satu sesi panjang di akhir pekan. Sebelum tidur atau setelah makan malam cocok untuk banyak keluarga.",
        },
      },
      {
        head: { en: "Read the same book and talk about it", id: "Baca buku yang sama lalu bicarakan" },
        body: {
          en: "Ask what they think will happen next, or which character they would trust. A conversation, not a quiz.",
          id: "Tanyakan apa yang menurutnya akan terjadi berikutnya, atau tokoh mana yang paling ia percaya. Sebuah obrolan, bukan kuis.",
        },
      },
      {
        head: { en: "Audiobooks count", id: "Buku audio juga dihitung" },
        body: {
          en: "Listening builds vocabulary and a feel for English sentences too. Listening while following the printed text is even better.",
          id: "Mendengarkan juga membangun kosakata dan rasa terhadap kalimat bahasa Inggris. Mendengarkan sambil mengikuti teksnya lebih baik lagi.",
        },
      },
      {
        head: { en: "No test after every book", id: "Tidak perlu tes setiap selesai membaca" },
        body: {
          en: "If every book ends with questions, reading starts to feel like school. Let most books simply be enjoyed.",
          id: "Jika setiap buku diakhiri dengan pertanyaan, membaca mulai terasa seperti sekolah. Biarkan sebagian besar buku cukup dinikmati.",
        },
      },
      {
        head: { en: "Praise the effort", id: "Hargai usahanya" },
        body: {
          en: "“You stuck with a hard chapter” means more than counting pages. Let them see you read, too.",
          id: "“Kamu tetap lanjut walaupun babnya sulit” lebih berarti daripada menghitung halaman. Biarkan anak juga melihat Bapak/Ibu membaca.",
        },
      },
      {
        head: { en: "It is fine to stop a book", id: "Boleh berhenti di tengah buku" },
        body: {
          en: "If a book is not working after a few chapters, let them put it down and pick another. Adults do the same.",
          id: "Jika sebuah buku tidak menarik setelah beberapa bab, biarkan anak berhenti dan memilih buku lain. Orang dewasa pun begitu.",
        },
      },
    ],
  },

  what: {
    title: { en: "What to read, by interest", id: "Apa yang dibaca, sesuai minat" },
    intro: {
      en: "Well-known books that many 12 to 15-year-olds enjoy, easy to find in bookshops, libraries and e-book stores. Many are translated, so a child can start in Bahasa and move to the English original.",
      id: "Buku-buku terkenal yang disukai banyak anak usia 12 sampai 15 tahun, mudah ditemukan di toko buku, perpustakaan, dan toko e-book. Banyak yang sudah diterjemahkan, sehingga anak bisa mulai dalam bahasa Indonesia lalu beralih ke versi aslinya.",
    },
    levelTip: {
      en: "Is it the right level? Open any page. If there are more than about five words your child does not know, it may be too hard for now. Slightly easy is fine: fluent reading builds confidence.",
      id: "Apakah tingkatnya pas? Buka satu halaman mana saja. Jika ada lebih dari sekitar lima kata yang tidak dikenal anak, buku itu mungkin masih terlalu sulit. Sedikit mudah tidak apa-apa: membaca dengan lancar membangun rasa percaya diri.",
    },
    older: { en: "for older readers", id: "untuk pembaca yang lebih besar" },
    groups: [
      {
        name: { en: "Adventure", id: "Petualangan" },
        books: [
          { title: "Holes", author: "Louis Sachar", why: { en: "A boy at a strange desert camp, a family curse and a clever puzzle of a plot.", id: "Seorang anak di kamp gurun yang aneh, kutukan keluarga, dan alur cerita yang seperti teka-teki." } },
        ],
      },
      {
        name: { en: "Mystery", id: "Misteri" },
        books: [
          { title: "The Westing Game", author: "Ellen Raskin", why: { en: "Sixteen heirs, one puzzle. Rewards careful readers.", id: "Enam belas ahli waris, satu teka-teki. Cocok untuk pembaca yang teliti." } },
          { title: "The Adventures of Sherlock Holmes", author: "Arthur Conan Doyle", why: { en: "Short detective stories, one per sitting. Free online.", id: "Cerita detektif pendek, satu cerita sekali duduk. Gratis secara daring." } },
        ],
      },
      {
        name: { en: "Fantasy", id: "Fantasi" },
        books: [
          { title: "Percy Jackson and the Lightning Thief", author: "Rick Riordan", why: { en: "Greek myths in the modern world, funny and fast.", id: "Mitologi Yunani di dunia modern, lucu dan seru." } },
          { title: "Harry Potter and the Philosopher’s Stone", author: "J. K. Rowling", why: { en: "Many children already know the films, which makes the English easier to follow.", id: "Banyak anak sudah menonton filmnya, sehingga bahasa Inggrisnya lebih mudah diikuti." } },
          { title: "The Hobbit", author: "J. R. R. Tolkien", why: { en: "A quiet hero on a long journey. Rich vocabulary.", id: "Tokoh sederhana dalam perjalanan panjang. Kosakatanya kaya." } },
          { title: "A Wrinkle in Time", author: "Madeleine L’Engle", why: { en: "Science, space and a search for a missing father.", id: "Sains, luar angkasa, dan pencarian seorang ayah yang hilang." } },
        ],
      },
      {
        name: { en: "Real life", id: "Kehidupan nyata" },
        books: [
          { title: "Wonder", author: "R. J. Palacio", why: { en: "A boy with a facial difference starts school. Short chapters, many voices.", id: "Seorang anak dengan wajah yang berbeda mulai bersekolah. Babnya pendek, diceritakan dari banyak sudut pandang." } },
          { title: "Matilda", author: "Roald Dahl", why: { en: "A girl who loves books. Any Roald Dahl is a good, lively start.", id: "Seorang anak perempuan yang cinta buku. Buku Roald Dahl mana pun adalah awal yang seru." } },
          { title: "I Am Malala (Young Readers Edition)", author: "Malala Yousafzai", why: { en: "A true story about a girl who stood up for education.", id: "Kisah nyata seorang anak perempuan yang memperjuangkan pendidikan." } },
          { title: "The Diary of a Young Girl", author: "Anne Frank", older: true, why: { en: "A real diary written in hiding during the Second World War. Best read with a parent nearby to talk about it.", id: "Buku harian asli yang ditulis saat bersembunyi pada Perang Dunia II. Sebaiknya dibaca dengan orang tua yang siap diajak berbicara." } },
        ],
      },
      {
        name: { en: "Non-fiction", id: "Nonfiksi" },
        books: [
          { title: "National Geographic Kids", author: "magazine and books", why: { en: "Animals, space and science in short, picture-rich pieces.", id: "Hewan, luar angkasa, dan sains dalam tulisan pendek yang penuh gambar." } },
          { title: "Horrible Histories", author: "Terry Deary", why: { en: "History told through the gruesome and funny bits.", id: "Sejarah yang diceritakan lewat bagian-bagian yang seram dan lucu." } },
        ],
      },
    ],
  },

  where: {
    title: { en: "Where to read for free or cheaply", id: "Tempat membaca gratis atau murah" },
    intro: {
      en: "You do not need to buy many books. These are free to use, with the catch noted where there is one.",
      id: "Bapak/Ibu tidak perlu membeli banyak buku. Layanan berikut gratis, dengan catatan jika ada syaratnya.",
    },
    places: [
      {
        name: "iPusnas",
        what: { en: "The free e-library app of Perpustakaan Nasional, Indonesia’s national library. Borrow e-books on a phone, including some in English. Search for “iPusnas” in Google Play or the App Store.", id: "Aplikasi perpustakaan digital gratis dari Perpustakaan Nasional RI. Pinjam e-book lewat ponsel, termasuk sebagian dalam bahasa Inggris. Cari “iPusnas” di Google Play atau App Store." },
        caveat: { en: "Needs a free account. Popular titles may have a waiting list.", id: "Perlu akun gratis. Judul yang populer kadang harus antre." },
      },
      {
        name: { en: "Your local library", id: "Perpustakaan terdekat" },
        what: { en: "Many regional and school libraries have English shelves, and librarians are glad to suggest books for a child’s age.", id: "Banyak perpustakaan daerah dan sekolah memiliki rak buku berbahasa Inggris, dan pustakawan biasanya senang menyarankan buku sesuai usia anak." },
      },
      {
        name: "Project Gutenberg",
        url: "https://www.gutenberg.org",
        what: { en: "Tens of thousands of classic books that are free to read, such as Sherlock Holmes and Treasure Island.", id: "Puluhan ribu buku klasik yang gratis dibaca, seperti Sherlock Holmes dan Treasure Island." },
        caveat: { en: "The books are old, so the English can feel old-fashioned. Better for confident readers.", id: "Bukunya lama, sehingga bahasa Inggrisnya terasa kuno. Lebih cocok untuk pembaca yang sudah percaya diri." },
      },
      {
        name: "LibriVox",
        url: "https://librivox.org",
        what: { en: "Free audiobooks of classic books, read by volunteers. Pair them with the same book from Project Gutenberg.", id: "Buku audio gratis dari buku-buku klasik, dibacakan oleh relawan. Cocok dipasangkan dengan buku yang sama dari Project Gutenberg." },
        caveat: { en: "Reading quality varies from one volunteer to another.", id: "Kualitas pembacaannya berbeda-beda antarrelawan." },
      },
      {
        name: "Simple English Wikipedia",
        url: "https://simple.wikipedia.org",
        what: { en: "Wikipedia written in simpler English. Good for looking up whatever your child is curious about this week.", id: "Wikipedia yang ditulis dengan bahasa Inggris sederhana. Bagus untuk mencari apa pun yang sedang membuat anak penasaran minggu ini." },
      },
    ],
  },

  news: {
    title: { en: "A few minutes of news", id: "Beberapa menit berita" },
    paragraphs: [
      {
        en: "News is short, real and changes every day, which makes it good reading practice. A few minutes of English news a week is plenty. Then talk about one story at dinner: what happened, and what does your child think about it?",
        id: "Berita itu singkat, nyata, dan berganti setiap hari, sehingga cocok untuk latihan membaca. Beberapa menit berita berbahasa Inggris dalam seminggu sudah cukup. Lalu bicarakan satu berita saat makan malam: apa yang terjadi, dan bagaimana pendapat anak tentangnya?",
      },
      {
        en: "BBC Newsround (bbc.co.uk/newsround) writes the news for young readers. Newsela (newsela.com) offers news articles at several reading levels. English-language newspapers such as The Jakarta Post and The Straits Times are good for confident readers, especially their education and youth pages.",
        id: "BBC Newsround (bbc.co.uk/newsround) menulis berita untuk pembaca muda. Newsela (newsela.com) menyediakan artikel berita dalam beberapa tingkat kesulitan. Koran berbahasa Inggris seperti The Jakarta Post dan The Straits Times cocok untuk pembaca yang sudah percaya diri, terutama rubrik pendidikan dan anak mudanya.",
      },
      {
        en: "To be fair: Newsela needs an account and only part of it is free, newspapers keep some articles behind a paywall, and some BBC videos do not play outside the UK, though the articles can be read.",
        id: "Sebagai catatan: Newsela memerlukan akun dan hanya sebagian yang gratis, koran menaruh sebagian artikel di balik langganan berbayar, dan sebagian video BBC tidak bisa diputar di luar Inggris, meskipun artikelnya tetap bisa dibaca.",
      },
    ],
  },

  picks: {
    title: { en: "Our picks (from William and Alvaro)", id: "Pilihan kami (dari William dan Alvaro)" },
    intro: {
      en: "Books we loved at your child’s age, before and after we left for school in Singapore.",
      id: "Buku-buku yang kami sukai di usia anak Bapak/Ibu, sebelum dan sesudah kami berangkat sekolah ke Singapura.",
    },
    /* Empty until the founders add their own. The card stays hidden while this has no ready entry. */
    items: [],
  },

  closing: {
    en: "Most of all, keep it warm. A child who looks forward to reading will read far more over a year than one who is made to.",
    id: "Yang terpenting, jadikan membaca sesuatu yang menyenangkan. Anak yang menantikan waktu membaca akan membaca jauh lebih banyak dalam setahun daripada anak yang dipaksa.",
  },
};
