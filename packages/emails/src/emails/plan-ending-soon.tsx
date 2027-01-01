import { Button, Text } from "react-email";

import { button, Layout, text } from "./layout";

/**
 * Sent to the parent a few days before a monthly plan ends, only when a founder sends it from Admin > Payments.
 * Fields in {{double braces}} are filled in by the Learning API (renewal_reminders.py).
 */
export const fields = [
  "parent_name", "child_email", "plan_label", "last_day_id", "last_day_en", "renew_url", "support_email",
] as const;

export default function PlanEndingSoon() {
  return (
    <Layout
      preview="Akses NextScholar berakhir {{last_day_id}}. NextScholar access ends {{last_day_en}}."
      bahasa={
        <>
          <Text style={text}>Halo {"{{parent_name}}"},</Text>
          <Text style={text}>
            Akses NextScholar untuk {"{{child_email}}"} (paket {"{{plan_label}}"}) berakhir pada akhir hari{" "}
            <strong>{"{{last_day_id}}"}</strong>.
          </Text>
          <Text style={text}>Supaya belajar tidak terputus, Anda bisa memperpanjang di sini:</Text>
          <Button href="{{renew_url}}" style={button}>Perpanjang paket</Button>
          <Text style={{ ...text, marginTop: "16px" }}>
            Jika tidak diperpanjang, anak Anda tetap bisa memakai paket Gratis. Kemajuan belajarnya tetap tersimpan.
            Pembayaran tidak dapat dikembalikan.
          </Text>
        </>
      }
      english={
        <>
          <Text style={text}>Hello {"{{parent_name}}"},</Text>
          <Text style={text}>
            NextScholar access for {"{{child_email}}"} ({"{{plan_label}}"} plan) ends at the end of{" "}
            <strong>{"{{last_day_en}}"}</strong>.
          </Text>
          <Text style={text}>To keep learning without a break, you can renew here:</Text>
          <Button href="{{renew_url}}" style={button}>Renew the plan</Button>
          <Text style={{ ...text, marginTop: "16px" }}>
            If you don&apos;t renew, your child can still use the Free plan, and their progress is kept. Payments
            can&apos;t be refunded.
          </Text>
        </>
      }
    />
  );
}
