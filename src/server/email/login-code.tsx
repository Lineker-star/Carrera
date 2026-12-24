import { Body, Container, Heading, Html, Text } from "@react-email/components";

/** Bilingual email carrying the sign-in code for everyone (create account or sign in). */
export function LoginCodeEmail({ code }: { code: string }) {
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
          <Text>Votre code de vérification / Your verification code:</Text>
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
            Saisissez-le dans Carreraa pour créer votre compte ou vous
            connecter. Il expire dans 10 minutes. / Enter it in Carreraa to
            create your account or sign in. It expires in 10 minutes.
          </Text>
          <Text style={{ color: "#4b5b72", fontSize: 12 }}>
            Si vous n’avez rien demandé, ignorez cet e-mail. / If you did not
            ask for this, you can ignore this email.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
