import { Body, Container, Heading, Html, Text } from "@react-email/components";

/** Plain bilingual email carrying the staff sign-in code. */
export function StaffCodeEmail({ code }: { code: string }) {
  return (
    <Html lang="fr">
      <Body
        style={{
          fontFamily: "Arial, sans-serif",
          background: "#f2f6fb",
          padding: "24px",
        }}
      >
        <Container
          style={{
            background: "#fff",
            borderRadius: 12,
            padding: 24,
            maxWidth: 480,
          }}
        >
          <Heading as="h2" style={{ color: "#112d4e", margin: "0 0 12px" }}>
            Carreraa
          </Heading>
          <Text>Votre code de connexion équipe / Your staff sign-in code:</Text>
          <Text
            style={{
              fontSize: 34,
              letterSpacing: 8,
              fontWeight: 700,
              margin: "16px 0",
            }}
          >
            {code}
          </Text>
          <Text>
            Ce code expire dans 10 minutes. / This code expires in 10 minutes.
          </Text>
          <Text style={{ color: "#4b5b72", fontSize: 12 }}>
            Si vous n’êtes pas à l’origine de cette demande, changez votre mot
            de passe. / If you did not request this, change your password.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
