import { Button, Text } from "react-email";

import { button, Layout, text } from "./layout";

/**
 * Sent to the parent when a founder approves a payment. It is the receipt.
 * Fields in {{double braces}} are filled in by the Learning API (payment_emails.py).
 */
export const fields = [
  "reference", "plan_label", "amount", "paid_on_id", "paid_on_en", "access_until_id", "access_until_en",
  "child_email", "signin_url", "support_email",
] as const;

function Details({ lang }: { lang: "id" | "en" }) {
  const id = lang === "id";
  const rows: [string, string][] = [
    [id ? "Nomor pembayaran" : "Payment reference", "{{reference}}"],
    [id ? "Paket" : "Plan", "{{plan_label}}"],
    [id ? "Jumlah dibayar" : "Amount paid", "{{amount}}"],
    [id ? "Disetujui pada" : "Approved on", id ? "{{paid_on_id}}" : "{{paid_on_en}}"],
    [id ? "Akses sampai" : "Access until", id ? "{{access_until_id}}" : "{{access_until_en}}"],
    [id ? "Akun Google anak" : "Child's Google account", "{{child_email}}"],
  ];
  return (
    <>
      {rows.map(([name, field]) => (
        <Text key={name} style={{ ...text, margin: "0 0 6px" }}>
          {name}: <strong>{field}</strong>
        </Text>
      ))}
    </>
  );
}

export default function PaymentReceipt() {
  return (
    <Layout
      preview="Pembayaran {{reference}} disetujui. Payment {{reference}} approved."
      bahasa={
        <>
          <Text style={text}>Halo,</Text>
          <Text style={text}>Terima kasih! Pembayaran NextScholar Anda sudah kami setujui. Ini bukti pembayaran Anda.</Text>
          <Details lang="id" />
          <Text style={text}>
            Cara anak masuk: buka tombol di bawah, pilih &quot;Continue with Google&quot;, lalu masuk dengan{" "}
            {"{{child_email}}"}. Akun Google lain tidak akan mendapat akses.
          </Text>
          <Button href="{{signin_url}}" style={button}>Buka NextScholar</Button>
          <Text style={{ ...text, marginTop: "16px" }}>Pembayaran tidak dapat dikembalikan.</Text>
        </>
      }
      english={
        <>
          <Text style={text}>Hello,</Text>
          <Text style={text}>Thank you! Your NextScholar payment has been approved. This is your receipt.</Text>
          <Details lang="en" />
          <Text style={text}>
            How your child signs in: open the button below, choose &quot;Continue with Google&quot; and sign in with{" "}
            {"{{child_email}}"}. Another Google account will not have access.
          </Text>
          <Button href="{{signin_url}}" style={button}>Open NextScholar</Button>
          <Text style={{ ...text, marginTop: "16px" }}>Payments can&apos;t be refunded.</Text>
        </>
      }
    />
  );
}
