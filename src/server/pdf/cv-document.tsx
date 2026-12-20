import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

export type CvData = {
  locale: "fr" | "en";
  name: string;
  headline: string | null;
  contact: string[];
  bio: string | null;
  skills: { name: string; level: number }[];
  experience: {
    title: string;
    company: string;
    location: string | null;
    start: string;
    end: string | null;
    description: string | null;
  }[];
  education: {
    degree: string;
    field: string | null;
    institution: string;
    start: number;
    end: number | null;
  }[];
  credentials: { title: string; issuer: string; year: number; code: string }[];
};

const L = {
  fr: {
    summary: "Profil",
    skills: "Compétences",
    experience: "Expérience professionnelle",
    education: "Formation",
    credentials: "Certifications",
    present: "Présent",
    level: "niveau",
  },
  en: {
    summary: "Summary",
    skills: "Skills",
    experience: "Work experience",
    education: "Education",
    credentials: "Certifications",
    present: "Present",
    level: "level",
  },
} as const;

const s = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10.5,
    fontFamily: "Helvetica",
    color: "#111",
    lineHeight: 1.4,
  },
  name: { fontSize: 20, fontFamily: "Helvetica-Bold" },
  headline: { fontSize: 12, marginTop: 2 },
  contact: { marginTop: 4, color: "#333" },
  h2: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    marginTop: 14,
    marginBottom: 4,
    textTransform: "uppercase",
    borderBottomWidth: 0.7,
    borderBottomColor: "#555",
    paddingBottom: 2,
  },
  row: { marginBottom: 6 },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: "#444" },
});

export function CvDocument({ data }: { data: CvData }) {
  const l = L[data.locale];
  return (
    <Document title={`${data.name} — CV`} author={data.name}>
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{data.name}</Text>
        {data.headline ? <Text style={s.headline}>{data.headline}</Text> : null}
        {data.contact.length ? (
          <Text style={s.contact}>{data.contact.join("  |  ")}</Text>
        ) : null}

        {data.bio ? (
          <View>
            <Text style={s.h2}>{l.summary}</Text>
            <Text>{data.bio}</Text>
          </View>
        ) : null}

        {data.experience.length ? (
          <View>
            <Text style={s.h2}>{l.experience}</Text>
            {data.experience.map((e, i) => (
              <View key={i} style={s.row} wrap={false}>
                <Text style={s.bold}>
                  {e.title} — {e.company}
                  {e.location ? `, ${e.location}` : ""}
                </Text>
                <Text style={s.muted}>
                  {e.start} – {e.end ?? l.present}
                </Text>
                {e.description ? <Text>{e.description}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {data.education.length ? (
          <View>
            <Text style={s.h2}>{l.education}</Text>
            {data.education.map((e, i) => (
              <View key={i} style={s.row} wrap={false}>
                <Text style={s.bold}>
                  {e.degree}
                  {e.field ? `, ${e.field}` : ""}
                </Text>
                <Text>
                  {e.institution} ({e.start} – {e.end ?? l.present})
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {data.skills.length ? (
          <View>
            <Text style={s.h2}>{l.skills}</Text>
            <Text>
              {data.skills
                .map((k) => `${k.name} (${l.level} ${k.level}/5)`)
                .join(", ")}
            </Text>
          </View>
        ) : null}

        {data.credentials.length ? (
          <View>
            <Text style={s.h2}>{l.credentials}</Text>
            {data.credentials.map((c, i) => (
              <Text key={i}>
                {c.title} — {c.issuer}, {c.year} (verify: {c.code})
              </Text>
            ))}
          </View>
        ) : null}
      </Page>
    </Document>
  );
}
