import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

export type CertificateData = {
  locale: "fr" | "en";
  type: string;
  title: string;
  holder: string;
  issuer: string;
  issued: string;
  expires: string | null;
  code: string;
  verifyUrl: string;
  qr: string;
};

const L = {
  fr: {
    kinds: {
      course_certificate: "Certificat de réussite",
      assessment_badge: "Badge de compétence",
      org_attestation: "Attestation",
    },
    awarded: "Décerné à",
    for: "pour",
    issuer: "Délivré par",
    issued: "Date de délivrance",
    expires: "Valable jusqu'au",
    code: "Code de vérification",
    check:
      "Ce document est une copie. Son authenticité se vérifie en ligne avec le code QR ou l'adresse ci-dessous.",
  },
  en: {
    kinds: {
      course_certificate: "Certificate of completion",
      assessment_badge: "Skill badge",
      org_attestation: "Attestation",
    },
    awarded: "Awarded to",
    for: "for",
    issuer: "Issued by",
    issued: "Date issued",
    expires: "Valid until",
    code: "Verification code",
    check:
      "This document is a copy. Check that it is genuine online with the QR code or the address below.",
  },
};

const s = StyleSheet.create({
  page: { padding: 28, fontFamily: "Helvetica", color: "#0f172a" },
  frame: {
    flex: 1,
    border: "2pt solid #112D4E",
    borderRadius: 8,
    padding: 36,
    justifyContent: "space-between",
  },
  brand: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#112D4E" },
  kind: {
    fontSize: 13,
    color: "#475569",
    marginTop: 6,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  small: { fontSize: 12, color: "#64748b" },
  holder: { fontSize: 32, fontFamily: "Helvetica-Bold", marginVertical: 8 },
  title: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    color: "#0b6e8a",
    marginTop: 8,
  },
  foot: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  meta: { fontSize: 10, color: "#64748b", marginTop: 6 },
  value: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  note: { fontSize: 9, color: "#64748b", marginTop: 12, maxWidth: 420 },
  qr: { width: 96, height: 96 },
});

export function CertificateDocument({ data }: { data: CertificateData }) {
  const t = L[data.locale];
  const kind =
    t.kinds[data.type as keyof typeof t.kinds] ?? t.kinds.org_attestation;
  return (
    <Document
      title={`${kind} — ${data.title}`}
      author="Carreraa"
      language={data.locale}
    >
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={s.frame}>
          <View>
            <Text style={s.brand}>Carreraa</Text>
            <Text style={s.kind}>{kind}</Text>
          </View>
          <View>
            <Text style={s.small}>{t.awarded}</Text>
            <Text style={s.holder}>{data.holder}</Text>
            <Text style={s.small}>{t.for}</Text>
            <Text style={s.title}>{data.title}</Text>
          </View>
          <View style={s.foot}>
            <View>
              <Text style={s.meta}>{t.issuer}</Text>
              <Text style={s.value}>{data.issuer}</Text>
              <Text style={s.meta}>
                {t.issued}: {data.issued}
                {data.expires ? `   ${t.expires}: ${data.expires}` : ""}
              </Text>
              <Text style={s.meta}>
                {t.code}: {data.code}
              </Text>
              <Text style={s.note}>{t.check}</Text>
              <Text style={{ fontSize: 9, color: "#0b6e8a", marginTop: 2 }}>
                {data.verifyUrl}
              </Text>
            </View>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt; the code is printed as text */}
            <Image src={data.qr} style={s.qr} />
          </View>
        </View>
      </Page>
    </Document>
  );
}
