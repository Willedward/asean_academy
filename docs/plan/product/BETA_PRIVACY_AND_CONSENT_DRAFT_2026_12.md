# Privacy and consent wording for the beta

Draft, 4 December 2026. For William and Alvaro to edit and approve. **Not legal advice: an Indonesian privacy
lawyer should check it before any student under 18 joins.** Text in [square brackets] still needs an answer.

## Decisions

| # | Question | William, 4 December |
| --- | --- | --- |
| 1 | Which AI company runs the tutor? | Gemini (Google) for now, OpenAI later. **9 December: the tutor stays on for all students, including under-18s. William says he has an agreement with Google that allows this use.** |
| 2 | Does a parent agree before the child joins? | Yes, one agreement for the whole app. This replaces the 3 December decision on the tutor |
| 3 | What is the youngest age? | 12. OpenAI requires a zero data retention setup for under-13s, so keep the tutor off for 12-year-olds until that is arranged |
| 4 | Who receives privacy and deletion requests? | nextscholar1@gmail.com |
| 5 | What legal name does the notice show? | **NextScholar** (William, 9 December) |
| 6 | How long is beta data kept after the beta ends? | Up to 90 days. Confirmed by William, 9 December |

The tutor is on for the beta, so the notice and parent agreement keep their tutor lines.

### Gemini and under-18s (resolved 9 December)

William reports an agreement with Google that allows the tutor to be used by our students. Keep a written copy of that agreement on file. The background below explains why it was needed.


[Google's Gemini API terms](https://aistudio.google.com/docs/terms) (effective 23 March 2026) say it must not be used in
an app "directed towards or is likely to be accessed by individuals under the age of 18". Our learners are about 12 to 15.
Google Cloud's version appears to have the same rule.

[OpenAI's agreement](https://openai.com/policies/services-agreement/) allows minors only with consent from a parent or
guardian. It also publishes [safeguards for apps used by under-18s](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance).
Anthropic [allows it with safeguards](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) too, but the app has no connection to it yet.
The same question applies to AI essay feedback.

### Why ask parents for the whole app

Indonesia's child online safety rule, PP Tunas (PP 17/2025), treats everyone under 18 as a child. Law firm summaries
say [a parent must agree before a child uses an online service](https://insightplus.bakermckenzie.com/bm/technology-media-telecommunications_1/indonesia-regulation-on-online-child-safety-issued-new-obligations-to-protect-the-younger-generation),
and [services have until 27 March 2027 to comply](https://www.hsfkramer.com/ru/insights/2025-06/new-regulation-strengthens-online-safety-for-children).
Officials have already started enforcing it against large platforms. Ask the lawyer how it applies to a small invited beta.

## 1. Privacy notice (English)

> **Privacy notice for the NextScholar beta**
> Updated [date]
>
> **Who we are.** NextScholar helps students prepare for the ASEAN Scholarship Secondary 3 entry tests. It is run by
> NextScholar. NextScholar is not part of, or approved by, Singapore's Ministry of Education.
>
> **What we keep**
> - The student's name and email address from Google sign-in. We never see the Google password.
> - The parent's name and contact details, and a record of their agreement.
> - Lessons opened, answers, scores, study times and app settings.
> - Essays written in the app, messages to the AI tutor, and problem reports.
> - Technical records, such as errors and security checks.
>
> **Why we keep it.** To run lessons and tests, mark answers, show progress, fix problems and keep the app safe.
> We do not sell data or show adverts.
>
> **The AI tutor.** When a student asks the tutor for help, we send their message, the maths question, their latest answer
> and recent tutor messages to Google (Gemini), which writes the reply. We do not send their name or email.
> Google (Gemini) does not use this to train its models. The tutor can make mistakes, so students should not share private
> details with it. It is not a person, and nobody watches the chat live. Before a message reaches the tutor, and before a
> reply is shown, an automatic safety check by OpenAI looks for harmful content. OpenAI does not keep these messages or use
> them for training. The check can miss things, and it does not alert anyone.
>
> **Who can see it.** The student, and the NextScholar team members who need it to run the beta. The companies that host
> our app and database also handle it for us. They are [confirmed list: Supabase, Render, Google sign-in, Google (Gemini), OpenAI (tutor safety check), Cloudflare (a check on
> our public forms that the visitor is a person, which sees the visitor's IP address and browser details)].
>
> **Where it is kept.** In Singapore. AI messages may be handled in [country].
>
> **How long.** While the student uses the beta, and for up to 90 days after it ends. If you ask us to delete the account, we do so
> within [30] days. Backup copies expire within [30] days after that. We keep a short record that a deletion happened, without
> the student's name or email, for one year.
>
> **Your choices.** You can ask to see, correct or delete the data, or take back your agreement, at any time. Write to
> nextscholar1@gmail.com from the parent's email address. If you take back your agreement, the student can no longer use the beta.
>
> **Changes.** If we change how we use data, we will tell you first and ask again when needed.

## 2. Pemberitahuan privasi (Bahasa Indonesia)

One of you should read this version aloud and correct anything that sounds unnatural.

> **Pemberitahuan privasi untuk beta NextScholar**
> Diperbarui [tanggal]
>
> **Siapa kami.** NextScholar membantu siswa bersiap menghadapi tes masuk Secondary 3 Beasiswa ASEAN. Aplikasi ini dikelola
> oleh NextScholar. NextScholar bukan bagian dari Kementerian Pendidikan Singapura dan tidak disahkan olehnya.
>
> **Data yang kami simpan**
> - Nama dan alamat email siswa dari akun Google. Kami tidak pernah melihat kata sandi Google.
> - Nama dan kontak orang tua, serta catatan persetujuannya.
> - Pelajaran yang dibuka, jawaban, nilai, waktu belajar, dan pengaturan aplikasi.
> - Esai yang ditulis di aplikasi, pesan kepada tutor AI, dan laporan masalah.
> - Catatan teknis, seperti kesalahan sistem dan pemeriksaan keamanan.
>
> **Mengapa kami menyimpannya.** Untuk menjalankan pelajaran dan tes, menilai jawaban, menunjukkan kemajuan, memperbaiki
> masalah, dan menjaga keamanan aplikasi. Kami tidak menjual data dan tidak menampilkan iklan.
>
> **Tutor AI.** Saat siswa meminta bantuan tutor, kami mengirim pesannya, soal matematika, jawaban terakhirnya, dan pesan tutor
> sebelumnya kepada Google (Gemini) yang menulis balasan. Kami tidak mengirim nama atau email siswa. Google (Gemini) tidak
> memakainya untuk melatih model mereka. Tutor bisa salah, dan siswa sebaiknya tidak membagikan data pribadi kepadanya.
> Tutor bukan manusia, dan tidak ada orang yang memantau percakapan secara langsung. Sebelum pesan sampai ke tutor, dan
> sebelum balasan ditampilkan, pemeriksaan keamanan otomatis dari OpenAI mencari konten berbahaya. OpenAI tidak menyimpan
> pesan ini dan tidak memakainya untuk pelatihan. Pemeriksaan ini bisa terlewat, dan tidak memberi tahu siapa pun.
>
> **Siapa yang dapat melihatnya.** Siswa, dan anggota tim NextScholar yang memerlukannya untuk menjalankan beta. Perusahaan
> penyedia aplikasi dan basis data juga memprosesnya untuk kami, yaitu [daftar yang sudah dipastikan: Supabase, Render, login Google, Google (Gemini), OpenAI (pemeriksaan keamanan tutor),
> Cloudflare (pemeriksaan pada formulir publik bahwa pengunjung adalah manusia, yang melihat alamat IP dan data browser pengunjung)].
>
> **Di mana data disimpan.** Di Singapura. Pesan AI dapat diproses di [negara].
>
> **Berapa lama.** Selama siswa memakai beta, dan paling lama 90 hari setelah beta berakhir. Jika Anda meminta akun dihapus, kami
> menghapusnya dalam [30] hari. Salinan cadangan akan habis masa simpannya dalam [30] hari setelah itu. Kami menyimpan catatan
> singkat bahwa penghapusan telah dilakukan, tanpa nama atau email siswa, selama satu tahun.
>
> **Pilihan Anda.** Anda dapat meminta untuk melihat, memperbaiki, atau menghapus data, atau menarik persetujuan, kapan saja.
> Kirim email ke nextscholar1@gmail.com dari alamat email orang tua. Jika persetujuan ditarik, siswa tidak dapat lagi memakai beta.
>
> **Perubahan.** Jika cara kami memakai data berubah, kami akan memberi tahu Anda terlebih dahulu dan meminta persetujuan lagi bila perlu.

## 3. Parent agreement

Send this to the parent, not the student, before the invitation. For a small beta, a form plus a reply from the parent's own email is enough to start with, if the lawyer agrees.

> **English**
> I am the parent or legal guardian of [student's name], born in [month and year].
> - [ ] I have read the privacy notice, and I agree that my child may use the NextScholar beta and that NextScholar may use their data as described.
> - [ ] I understand that the beta includes an AI tutor, that it can make mistakes, and that my child's messages to it are sent to Google (Gemini).
>
> Parent's name, email, phone number and date.

> **Bahasa Indonesia**
> Saya adalah orang tua atau wali sah dari [nama siswa], yang lahir pada [bulan dan tahun].
> - [ ] Saya sudah membaca pemberitahuan privasi. Saya mengizinkan anak saya memakai beta NextScholar dan mengizinkan NextScholar memakai datanya seperti dijelaskan.
> - [ ] Saya memahami bahwa beta ini memiliki tutor AI, bahwa tutor bisa salah, dan bahwa pesan anak saya dikirim kepada Google (Gemini).
>
> Nama orang tua, email, nomor telepon, dan tanggal.

Keep the replies in a private folder, not in the code repository. Record the version of the notice each parent agreed to.

## Waiting list on the landing page

Decided 5 December 2026. The landing page's own privacy sheet now says this (notice version `2026-12-05`):

> **How long.** Until we invite you, or for 12 months after you join, whichever comes first. Then we delete it from the list.
>
> **Berapa lama.** Sampai kami mengundang Anda, atau paling lama 12 bulan sejak Anda mendaftar, mana yang lebih dulu. Setelah itu kami hapus dari daftar.

The app erases the name and number when staff mark someone invited or removed, and automatically after 12 months.

## 4. Short messages inside the app

| Where | Text |
| --- | --- |
| First time the tutor opens | "I'm an AI, not a person. I can make mistakes, so check my maths. Please don't share your phone number, address or other private details." |
| Same, in Indonesian | "Aku AI, bukan manusia. Aku bisa salah, jadi periksa lagi hitunganku. Jangan bagikan nomor telepon, alamat, atau data pribadi lainnya, ya." |
| Settings, account deletion | "To delete your account, ask your parent to email nextscholar1@gmail.com." |

## Before these words are true

- [ ] Keep a written copy of Google's agreement allowing the tutor for under-18s.
- [ ] Confirm the paid AI account's training and storage settings, and where messages are handled.
- [ ] Replace the notice in the Living Islands sign-up preview. It promises a parent dashboard, downloads and consent switches that the beta doesn't have, and an address, `privacy@nextscholar.id`, that nobody has confirmed works.
- [ ] Show the notice at a public link, on the sign-in page and in Settings.
- [ ] Confirm the database backup and log expiry times.
- [ ] Decide how long tutor messages are kept. Today they stay until the account is deleted.
- [ ] Set up a way to delete data 90 days after the beta ends.
- [ ] Practise one deletion request from start to finish.

The time limits come from the [working retention schedule](../operations/B3_OPERATIONAL_PRIVACY_RELEASE_CONTROLS.md#2-beta-retention-schedule).
