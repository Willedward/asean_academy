import type { ReactNode } from "react";
import { Body, Container, Head, Hr, Html, Preview, Section, Text } from "react-email";

/** NextScholar's colours (the app's teal and cream). */
export const TEAL = "#0f3d40";
export const CREAM = "#fdf3e1";
export const INK = "#1f2a2c";
export const MUTED = "#5b6b6d";

export const text = { color: INK, fontSize: "15px", lineHeight: "24px", margin: "0 0 12px" } as const;
export const small = { ...text, color: MUTED, fontSize: "13px", lineHeight: "20px" } as const;
export const label = { ...small, margin: "0", textTransform: "uppercase", letterSpacing: "0.04em" } as const;
export const value = { ...text, fontWeight: 700, margin: "0 0 10px" } as const;
export const button = {
  backgroundColor: TEAL,
  borderRadius: "12px",
  color: "#ffffff",
  display: "inline-block",
  fontSize: "15px",
  fontWeight: 700,
  padding: "12px 20px",
  textDecoration: "none",
} as const;

/** Every parent email: Bahasa Indonesia first, then the same in English. */
export function Layout({ preview, bahasa, english }: { preview: string; bahasa: ReactNode; english: ReactNode }) {
  return (
    <Html lang="id">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: CREAM, fontFamily: "Arial, Helvetica, sans-serif", margin: 0, padding: "24px 0" }}>
        <Container style={{ backgroundColor: "#ffffff", borderRadius: "16px", maxWidth: "560px", padding: "28px" }}>
          <Text style={{ color: TEAL, fontSize: "20px", fontWeight: 700, margin: "0 0 20px" }}>NextScholar</Text>
          <Section lang="id">{bahasa}</Section>
          <Hr style={{ borderColor: "#e3e8e8", margin: "24px 0" }} />
          <Section lang="en">
            <Text style={label}>English</Text>
            {english}
          </Section>
          <Hr style={{ borderColor: "#e3e8e8", margin: "24px 0" }} />
          <Text style={small}>
            Pertanyaan? Balas email ini atau tulis ke {"{{support_email}}"}. / Questions? Reply to this email or write
            to {"{{support_email}}"}.
          </Text>
          <Text style={{ ...small, margin: 0 }}>NextScholar</Text>
        </Container>
      </Body>
    </Html>
  );
}
