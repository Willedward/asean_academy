/* The words on the help pages (23 Dec 2026): the 8 common questions for parents (EN / ID) and for students (EN),
 * the kinds of problem to report, and what happens after you write. Rules kept here: essays are marked by AI only,
 * no promises about results or safety, no ranks or odds. Each pair is [English, Bahasa Indonesia]. */
import { REPLY_HOURS } from "./support-config";

export type Pair = readonly [en: string, id: string];
export interface Faq { q: Pair; a: Pair; go?: { label: Pair; target: string } }

export const PARENT_FAQ: readonly Faq[] = [
  {
    q: ["How do I pay?", "Bagaimana cara bayarnya?"],
    a: ["On the Pay page, by QRIS or bank transfer. You see the price before you pay, and the page shows when your payment has arrived.", "Lewat halaman Pembayaran, dengan QRIS atau transfer bank. Harga terlihat sebelum Anda bayar, dan halaman itu menunjukkan kalau pembayaran sudah masuk."],
    go: { label: ["Open the Pay page", "Buka halaman Pembayaran"], target: "billing" },
  },
  {
    q: ["I paid, but it still says not paid.", "Saya sudah bayar, tapi statusnya masih belum dibayar."],
    a: ["QRIS usually shows within a few minutes. A bank transfer can take up to 1 working day. If it takes longer, send us a photo of the receipt on WhatsApp and we will check it by hand.", "QRIS biasanya masuk dalam beberapa menit. Transfer bank bisa sampai 1 hari kerja. Kalau lebih lama, kirim foto bukti transfernya lewat WhatsApp, nanti kami cek langsung."],
  },
  {
    q: ["I paid twice by mistake.", "Saya tidak sengaja bayar dua kali."],
    a: ["Tell us on WhatsApp or with the form below, with both receipts. We check it and tell you how the extra payment will be returned.", "Kabari kami lewat WhatsApp atau formulir di bawah, sertakan kedua bukti bayarnya. Kami cek dulu, lalu kami kabari cara pengembalian kelebihannya."],
  },
  {
    q: ["Who marks my child's essays?", "Siapa yang menilai esai anak saya?"],
    a: ["Essays are marked by AI. The feedback shows on the same screen, so your child can fix the essay and try again. If a mark looks wrong, your child can tap Report a problem on that essay.", "Esai dinilai oleh AI. Masukannya langsung muncul di layar yang sama, jadi anak bisa memperbaiki esainya dan mencoba lagi. Kalau nilainya terasa kurang pas, anak bisa menekan Laporkan masalah di esai itu."],
  },
  {
    q: ["Can you promise my child will get the scholarship?", "Apakah NextScholar bisa menjamin anak saya lolos beasiswa?"],
    a: ["No. Nobody can. MOE Singapore decides who sits the test and who gets the scholarship. We are an independent team, not part of MOE, and we don't see the real test. We help your child practise and show you how the practice is going.", "Tidak. Tidak ada yang bisa menjamin. MOE Singapura yang menentukan siapa yang ikut tes dan siapa yang mendapat beasiswa. Kami tim mandiri, bukan bagian dari MOE, dan tidak pernah melihat soal tes yang asli. Kami membantu anak Anda berlatih, dan menunjukkan perkembangan latihannya kepada Anda."],
  },
  {
    q: ["How do I see how my child is doing?", "Bagaimana saya bisa melihat perkembangan anak saya?"],
    a: ["Open your parent page. It shows what your child did this week and their mock scores. You also get a short report each month.", "Buka halaman orang tua. Di sana terlihat apa saja yang dikerjakan anak minggu ini dan nilai tryout-nya. Setiap bulan Anda juga mendapat laporan singkat."],
    go: { label: ["Open the parent page", "Buka halaman orang tua"], target: "parent-view" },
  },
  {
    q: ["My child can't sign in.", "Anak saya tidak bisa masuk ke akunnya."],
    a: ["Message us on WhatsApp with your child's first name and the email you signed up with. We help you get back in, usually the same day.", "Kirim pesan WhatsApp ke kami, sebutkan nama depan anak dan email yang dipakai saat daftar. Kami bantu supaya bisa masuk lagi, biasanya di hari yang sama."],
  },
  {
    q: ["How do I change or delete my child's data?", "Bagaimana cara mengubah atau menghapus data anak saya?"],
    a: ["Use the switches on your parent dashboard, or write to us. The privacy page explains what we keep and for how long.", "Gunakan tombol-tombol di dasbor orang tua, atau hubungi kami. Halaman privasi menjelaskan data apa yang kami simpan dan berapa lama."],
    go: { label: ["Read the privacy page", "Baca halaman privasi"], target: "privacy-terms:privacy" },
  },
];

/** The student's 8 (English: the student app is English only). */
export const STUDENT_FAQ: readonly Faq[] = [
  { q: ["I think an answer is wrong.", ""], a: ["Tap Report a problem under that question. Say what you think the right answer is. You can see what happened to it in Me, under Your question reports.", ""], go: { label: ["See your reports", ""], target: "question-reports" } },
  { q: ["Who marks my essays?", ""], a: ["The AI marks them. Your feedback shows on the same screen, so you can fix your essay and send it again. If a mark looks wrong, tap Report a problem on that essay.", ""] },
  { q: ["A page won't open or the app is slow.", ""], a: ["Close the app and open it again. If it still happens, use the form below and say which page it was.", ""] },
  { q: ["I can't sign in.", ""], a: ["Ask your parent to message us on WhatsApp. We help you get back in, usually the same day.", ""] },
  { q: ["Can my parent see my work?", ""], a: ["Your parent sees what you did each week and your mock scores on their own page. They also get a short report each month.", ""] },
  { q: ["Do you know what is in the real test?", ""], a: ["No. We are not part of MOE and we don't see the real test. We are former ASEAN Scholarship students, and our practice is built to feel like it.", ""] },
  { q: ["What do you keep about me?", ""], a: ["Your first name, your answers, your scores and your progress. Your parent said yes to this. The privacy page explains it all.", ""], go: { label: ["Read the privacy page", ""], target: "privacy-terms:privacy:en" } },
  { q: ["I have an idea for the app.", ""], a: ["We'd love to hear it. Use the form below and pick Idea.", ""] },
];

export type ReportKind = "broken" | "pay" | "account" | "answer" | "idea" | "other";
export const REPORT_KINDS: Record<ReportKind, Pair> = {
  broken: ["Something doesn't work", "Ada yang tidak berfungsi"],
  pay: ["Payment", "Pembayaran"],
  account: ["Signing in or the account", "Masuk atau akun"],
  answer: ["A wrong answer or mark", "Jawaban atau nilai yang salah"],
  idea: ["Idea", "Ide atau saran"],
  other: ["Something else", "Lainnya"],
};
export const PARENT_KINDS: readonly ReportKind[] = ["pay", "account", "broken", "other"];
export const STUDENT_KINDS: readonly ReportKind[] = ["broken", "answer", "account", "idea", "other"];

/** What happens after you write, in order. */
export const NEXT_STEPS: readonly { h: Pair; p: Pair }[] = [
  { h: ["We read it", "Kami baca"], p: [`A founder reads every message, ${REPLY_HOURS.days[0].toLowerCase()}, ${REPLY_HOURS.hours[0]}.`, `Salah satu pendiri membaca setiap pesan, ${REPLY_HOURS.days[1].toLowerCase()}, ${REPLY_HOURS.hours[1]}.`] },
  { h: ["We reply", "Kami balas"], p: [REPLY_HOURS.wait[0], REPLY_HOURS.wait[1]] },
  { h: ["We tell you when it's fixed", "Kami kabari kalau sudah beres"], p: ["If something was broken, we message you again once it works. Quote your reference number if you write again.", "Kalau ada yang rusak, kami kabari lagi setelah diperbaiki. Sebutkan nomor laporan Anda kalau menghubungi kami lagi."] },
];

/** The text already typed in WhatsApp when a parent taps the button. */
export const WA_TEXT: Pair = ["Hi NextScholar, I'm a parent and I have a question: ", "Halo NextScholar, saya orang tua murid dan mau bertanya: "];
