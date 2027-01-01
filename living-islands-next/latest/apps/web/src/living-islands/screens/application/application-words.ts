/* The application helper's words, EN / ID. `c` is the child's first name. MOE's own names for parts and emails stay in
 * English in both languages, because that is what the family will see on MOE's site. */
import type { Words } from "../parent/parent-data";
import { MOE, TEST_CITIES, dayText, type AfterId, type DateId, type PartId, type ReadyId, type ReminderId } from "./application-rules";

export function readyWords(w: Words, c: string): Record<ReadyId, { title: string; line: string }> {
  return {
    email: { title: w.t("An email address you check every day", "Alamat email yang Anda buka setiap hari"), line: w.t("MOE sends sign-in codes, the test invitation and the result there. Check the spam folder too.", "MOE mengirim kode masuk, undangan tes, dan hasilnya ke sana. Periksa juga folder spam.") },
    id: { title: w.t(`${c}'s ID details`, `Data identitas ${c}`), line: w.t("Full name exactly as on the ID, the ID type and number, mobile number and home address.", "Nama lengkap persis seperti di kartu identitas, jenis dan nomor identitas, nomor HP, dan alamat rumah.") },
    school: { title: w.t("School details", "Data sekolah"), line: w.t(`The school's name and type, the date ${c} joined, the grade, and the language lessons are taught in.`, `Nama dan jenis sekolah, tanggal ${c} masuk, kelas, dan bahasa pengantar pelajaran.`) },
    results: { title: w.t("The last 2 sets of exam results", "2 hasil ujian terakhir"), line: w.t("Every subject with its mark, from the report book. Mid-year results are fine if the final ones aren't out yet.", "Semua mata pelajaran dan nilainya, dari rapor. Nilai tengah tahun boleh dipakai jika nilai akhir belum keluar.") },
    parent: { title: w.t("Your own details", "Data Anda sendiri"), line: w.t("Name, relationship, occupation, email and mobile number of a parent or guardian.", "Nama, hubungan, pekerjaan, email, dan nomor HP orang tua atau wali.") },
    best5: { title: w.t(`${c}'s best 5`, `5 hal terbaik ${c}`), line: w.t("Achievements and activities outside class, newest first.", "Prestasi dan kegiatan di luar kelas, yang terbaru di atas.") },
    cities: { title: w.t("Two test cities", "Dua kota tes"), line: w.t(`A first and second choice. MOE's possible cities: ${TEST_CITIES.join(", ")}.`, `Pilihan pertama dan kedua. Kota yang mungkin menurut MOE: ${TEST_CITIES.join(", ")}.`) },
    birth: { title: w.t("Certified copy of the birth certificate", "Salinan akta kelahiran yang dilegalisasi"), line: w.t("Getting a certified copy can take time, so ask early.", "Legalisasi bisa memakan waktu, jadi urus lebih awal.") },
    passport: { title: w.t("ID card or passport", "Kartu identitas atau paspor"), line: w.t("Check that it hasn't expired.", "Pastikan masih berlaku.") },
    slips: { title: w.t("The result slips themselves", "Lembar nilai aslinya"), line: w.t("The same results you type in the form.", "Nilai yang sama dengan yang Anda isi di formulir.") },
  };
}

export function partWords(w: Words, c: string): Record<PartId, { title: string; asks: string; tip: string }> {
  return {
    person: { title: w.t(`About ${c}`, `Tentang ${c}`), asks: w.t("Full name, ID type and number, mobile number and home address.", "Nama lengkap, jenis dan nomor identitas, nomor HP, dan alamat rumah."), tip: w.t("Copy the name letter by letter from the ID. It should match the papers MOE asks for later.", "Salin nama huruf demi huruf dari kartu identitas. Nama ini harus sama dengan dokumen yang diminta MOE nanti.") },
    school: { title: w.t("School now", "Sekolah saat ini"), asks: w.t("School name and type, date joined, grade, and the language lessons are taught in.", "Nama dan jenis sekolah, tanggal masuk, kelas, dan bahasa pengantar."), tip: w.t("Don't know the exact date? The school office can tell you.", "Tidak ingat tanggal pastinya? Tanyakan ke tata usaha sekolah.") },
    results: { title: w.t("Exam results", "Hasil ujian"), asks: w.t("Two sets of results from the last two years, subject by subject.", "Dua hasil ujian dari dua tahun terakhir, per mata pelajaran."), tip: w.t("Type NA for a subject the school doesn't teach. This part takes the longest, so do it with the report book open.", "Ketik NA untuk pelajaran yang tidak ada di sekolah. Bagian ini paling lama, jadi siapkan rapornya.") },
    family: { title: w.t("Parents or guardian", "Orang tua atau wali"), asks: w.t("At least one parent or guardian: name, relationship, occupation, email and mobile number.", "Minimal satu orang tua atau wali: nama, hubungan, pekerjaan, email, dan nomor HP."), tip: w.t("Use a number and email you will still have in June.", "Pakai nomor dan email yang masih aktif sampai Juni.") },
    awards: { title: w.t("Achievements", "Prestasi"), asks: w.t("Awards and competitions, newest first.", "Penghargaan dan lomba, yang terbaru di atas."), tip: w.t(`Use what ${c} wrote. You can copy it below.`, `Pakai tulisan ${c}. Anda bisa menyalinnya di bawah.`) },
    ccas: { title: w.t("Activities outside class", "Kegiatan di luar kelas"), asks: w.t("Clubs, sports, scouts, music and other activities. Singapore calls these CCAs.", "Klub, olahraga, pramuka, musik, dan kegiatan lain. Di Singapura disebut CCA."), tip: w.t(`Say what ${c} did there, like leading a group, and not only the club's name.`, `Tulis apa yang ${c} lakukan, misalnya memimpin regu, bukan hanya nama klubnya.`) },
    centre: { title: w.t("Where to sit the tests", "Tempat tes"), asks: w.t("A first and second choice of city.", "Pilihan kota pertama dan kedua."), tip: w.t("MOE only holds tests in a city if enough children there are shortlisted, so pick a second city you can really reach.", "MOE hanya mengadakan tes di suatu kota jika cukup banyak anak terpilih di sana, jadi pilih kota kedua yang benar-benar bisa Anda datangi.") },
    health: { title: w.t("Health and background", "Kesehatan dan latar belakang"), asks: w.t("Questions about medical or physical conditions, and criminal convictions.", "Pertanyaan tentang kondisi medis atau fisik, dan catatan kriminal."), tip: w.t("Answer truthfully. If you aren't sure what a question means, email MOE before you answer.", "Jawab dengan jujur. Jika ragu dengan maksud pertanyaannya, email MOE sebelum menjawab.") },
    survey: { title: w.t("MOE's survey", "Survei MOE"), asks: w.t("A short set of questions from MOE.", "Beberapa pertanyaan singkat dari MOE."), tip: w.t("It counts as a part, so the form can't be sent without it.", "Survei ini termasuk bagian formulir, jadi formulir tidak bisa dikirim tanpanya.") },
    declare: { title: w.t("Declaration", "Pernyataan"), asks: w.t("You confirm that everything in the form is true.", "Anda menyatakan semua isi formulir benar."), tip: w.t(`Read the whole form once more with ${c} first.`, `Baca ulang seluruh formulir bersama ${c} lebih dulu.`) },
  };
}

export function afterWords(w: Words, c: string): Record<AfterId, { title: string; when: string; line: string }> {
  const d = (x: string) => dayText(x, w.lang);
  return {
    ack: { title: w.t("Keep the application number", "Simpan nomor pendaftaran"), when: w.t("Right after you submit", "Segera setelah mengirim"), line: w.t("It comes with MOE's acknowledgement. You need it if you ever write to MOE.", "Nomor ini ada di tanda terima dari MOE. Anda memerlukannya jika menghubungi MOE.") },
    invite: { title: w.t("Say yes to the test invitation", "Terima undangan tes"), when: w.t(`By about ${d(MOE.inviteBy)}`, `Paling lambat sekitar ${d(MOE.inviteBy)}`), line: w.t(`Look for an email called "Invite to ASEAN Scholarship tests". Then sign in to MOE's portal and confirm that ${c} will come. MOE only writes to children it has shortlisted.`, `Cari email berjudul "Invite to ASEAN Scholarship tests". Lalu masuk ke portal MOE dan konfirmasi bahwa ${c} akan hadir. MOE hanya menghubungi anak yang terpilih.`) },
    tests: { title: w.t("Sit the tests", "Ikut tes"), when: `${dayText(MOE.test1, w.lang, true)} ${w.t("or", "atau")} ${dayText(MOE.test2, w.lang, true)}`, line: w.t(`All the tests are on one day. The email says which day, where to go and what to bring. ${c} may wear school uniform.`, `Semua tes dalam satu hari. Email itu menjelaskan hari, tempat, dan apa yang dibawa. ${c} boleh memakai seragam sekolah.`) },
    papers: { title: w.t("Send the papers and the questionnaire", "Kirim dokumen dan kuesioner"), when: w.t("After the tests, when MOE asks", "Setelah tes, saat MOE meminta"), line: w.t("The ID, the exam results and a short questionnaire. MOE needs them before it gives the test outcome.", "Identitas, hasil ujian, dan kuesioner singkat. MOE memerlukannya sebelum memberi hasil tes.") },
    interview: { title: w.t("Go to the interview", "Ikut wawancara"), when: dayText(MOE.interview, w.lang), line: w.t(`If ${c} is chosen, the email is called "Invite to ASEAN Scholarship interview". There are three more tasks in the portal, and you press Submit again at the end.`, `Jika ${c} terpilih, judul emailnya "Invite to ASEAN Scholarship interview". Ada tiga tugas lagi di portal, dan Anda menekan Submit lagi di akhir.`) },
    result: { title: w.t("Read the result", "Baca hasilnya"), when: dayText(MOE.result, w.lang), line: w.t(`It comes by email, not to everyone on the same day. If ${c} is offered a scholarship, you have about one week to decide.`, `Hasil dikirim lewat email, tidak semua di hari yang sama. Jika ${c} mendapat beasiswa, Anda punya waktu sekitar satu minggu untuk memutuskan.`) },
  };
}

export function dateWords(w: Words): Record<DateId, { title: string; when: string }> {
  const d = (x: string) => dayText(x, w.lang);
  return {
    opens: { title: w.t("Form opens", "Formulir dibuka"), when: d(MOE.opens) },
    closes: { title: w.t("Last day to submit", "Hari terakhir mengirim"), when: d(MOE.closes) },
    tests: { title: w.t("Tests", "Tes"), when: w.t("3 or 4 April", "3 atau 4 April") },
    interview: { title: w.t("Interview", "Wawancara"), when: w.t("May", "Mei") },
    result: { title: w.t("Result", "Hasil"), when: w.t("June", "Juni") },
  };
}

export function reminderWords(w: Words, c: string): Record<ReminderId, string> {
  return {
    soon: w.t("Two weeks until the form opens. What is still missing?", "Dua minggu lagi formulir dibuka. Apa yang belum siap?"),
    opens: w.t("The form is open, with the link to MOE", "Formulir sudah dibuka, dengan tautan ke MOE"),
    started: w.t("Have you started the form?", "Sudah mulai mengisi formulir?"),
    twoweeks: w.t("Two weeks left", "Dua minggu lagi"),
    week: w.t("One week left", "Satu minggu lagi"),
    twodays: w.t("Two days left. Did you press Submit?", "Dua hari lagi. Sudah menekan Submit?"),
    lastday: w.t("Today is the last day", "Hari ini hari terakhir"),
    invite: w.t("Check your email for the test invitation", "Periksa email untuk undangan tes"),
    eve: w.t(`It's test weekend. Good luck, ${c}`, `Akhir pekan tes sudah tiba. Semoga berhasil, ${c}`),
    interview: w.t("Interview month: watch your email", "Bulan wawancara: pantau email Anda"),
    result: w.t("Results come out this month", "Hasil keluar bulan ini"),
  };
}
