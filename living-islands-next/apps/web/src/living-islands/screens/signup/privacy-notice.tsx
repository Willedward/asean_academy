"use client";

/* The privacy notice (phase 18): a simple page, English and Bahasa Indonesia (the page's EN / ID switch).
 * DRAFT for the beta: a lawyer should check it against UU PDP and PP Tunas before launch. */
import type { Words } from "../parent/parent-data";
import { B } from "./signup-parts";
import { NOTICE_VERSION } from "./signup-rules";

export function PrivacyNotice({ w, onBack }: { w: Words; onBack: () => void }) {
  const parts: [string, string][] = [
    [w.t("Who we are", "Siapa kami"), w.t("NextScholar is a study app made by former ASEAN Scholarship students, for Indonesian students preparing for the Sec 1 and Sec 3 entry.", "NextScholar adalah aplikasi belajar buatan para mantan penerima Beasiswa ASEAN, untuk pelajar Indonesia yang bersiap masuk Sec 1 dan Sec 3.")],
    [w.t("What we collect", "Data yang kami kumpulkan"), w.t("Your name, email and (if you add it) WhatsApp number. Your child's first name, birth month and year, track, and their answers, scores and progress in the app.", "Nama, email, dan (jika Anda isi) nomor WhatsApp Anda. Nama depan, bulan dan tahun lahir, jalur, serta jawaban, nilai, dan kemajuan belajar anak Anda di aplikasi.")],
    [w.t("Why", "Untuk apa"), w.t("To run lessons and practice, show progress to your child and to you, and send only the messages you turned on.", "Untuk menjalankan pelajaran dan latihan, menunjukkan kemajuan kepada anak Anda dan kepada Anda, dan mengirim hanya pesan yang Anda nyalakan.")],
    [w.t("Your consent", "Persetujuan Anda"), w.t("A parent or guardian agrees before we store any of the child's data. Each optional use has its own switch. You can turn them off any time on the parent dashboard, and we keep a record of each change.", "Orang tua atau wali menyetujui sebelum kami menyimpan data anak. Setiap penggunaan opsional punya tombolnya sendiri. Anda bisa mematikannya kapan saja di dasbor orang tua, dan kami mencatat setiap perubahan.")],
    [w.t("Outside Indonesia", "Di luar Indonesia"), w.t("If you turn on the AI tutor, what your child types to it is sent to an AI company abroad to write an answer. They may not use it to train their models. With the AI tutor off, nothing is sent to them.", "Jika Anda menyalakan tutor AI, apa yang diketik anak Anda dikirim ke perusahaan AI di luar negeri untuk dibuatkan jawaban. Mereka tidak boleh memakainya untuk melatih model mereka. Jika tutor AI mati, tidak ada yang dikirim ke mereka.")],
    [w.t("Who sees it", "Siapa yang melihat"), w.t("Your child, you, and the small NextScholar team. Alumni tutors see scores, not your contact details. We never sell data.", "Anak Anda, Anda, dan tim kecil NextScholar. Tutor alumni melihat nilai, bukan kontak Anda. Kami tidak pernah menjual data.")],
    [w.t("How long", "Berapa lama"), w.t("While the account is open. When you delete it, we delete your child's data within 30 days and keep only the consent record, as the law asks.", "Selama akun masih aktif. Jika Anda menghapusnya, kami menghapus data anak Anda dalam 30 hari dan hanya menyimpan catatan persetujuan, sesuai aturan hukum.")],
    [w.t("Your rights", "Hak Anda"), w.t("See, download, correct or delete your child's data, and take back any consent. Use the parent dashboard, or email privacy@nextscholar.id.", "Melihat, mengunduh, memperbaiki, atau menghapus data anak Anda, dan menarik persetujuan. Gunakan dasbor orang tua, atau email ke privacy@nextscholar.id.")],
  ];
  return (
    <main className="mx-auto box-border flex w-full max-w-[640px] flex-col gap-[14px] p-4 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:py-7">
      <button className={`${B.link} self-start`} type="button" onClick={onBack}>‹ {w.t("Back", "Kembali")}</button>
      <section className={B.card}>
        <span className={B.eye}>{w.t("Draft for the beta", "Draf untuk masa beta")} · {NOTICE_VERSION}</span>
        <h1 className={B.h1}>{w.t("Privacy notice", "Pemberitahuan privasi")}</h1>
        <p>{w.t("In plain words: what we keep about your child, why, and what you can change. Switch EN / ID at the top to read it in the other language.", "Dengan bahasa sederhana: data apa yang kami simpan tentang anak Anda, untuk apa, dan apa yang bisa Anda ubah. Ganti EN / ID di atas untuk membacanya dalam bahasa lain.")}</p>
        {parts.map(([h, p]) => (
          <div key={h} className="flex flex-col gap-1 border-t border-[#e4e1d8] pt-3">
            <h2 className={B.h2}>{h}</h2>
            <p>{p}</p>
          </div>
        ))}
      </section>
      <button className={`${B.btn} self-start`} type="button" onClick={onBack}>{w.t("Back to my choices", "Kembali ke pilihan saya")}</button>
    </main>
  );
}
