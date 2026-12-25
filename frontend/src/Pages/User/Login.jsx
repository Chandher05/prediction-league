import { useState } from "react";
import { Alert, AlertIcon, Button, Center, Heading, Stack, Text } from "@chakra-ui/react";
import { signInWithGoogle } from "../../Firebase/config";
import { LEAGUE_NAME } from "../../lib/constants";
import { Card } from "../../components/ui";

const messageFor = (error) => {
  if (error.code === "auth/popup-blocked")
    return "Your browser blocked the sign-in window. Allow pop-ups and try again.";
  if (error.code === "auth/unauthorized-domain")
    return "This address isn't allowed to use Google sign-in yet. Tell the league admin.";
  return error.message;
};

export default function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    setError("");
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const cancelled = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];
      if (!cancelled.includes(err.code)) setError(messageFor(err));
      setBusy(false);
    }
  };

  return (
    <Center as="main" minH="100vh" p={4}>
      <Card maxW="md" w="full" p={8} textAlign="center">
        <Stack spacing={6}>
          <Heading as="h1" size="xl">
            {LEAGUE_NAME}
          </Heading>
          <Text fontSize="lg">
            Pick who wins each match and say how sure you are. The best judge of
            a game tops the table.
          </Text>
          {error && (
            <Alert status="error" borderRadius="lg" textAlign="left">
              <AlertIcon />
              {error}
            </Alert>
          )}
          <Button size="lg" onClick={signIn} isLoading={busy} loadingText="Signing in">
            Continue with Google
          </Button>
        </Stack>
      </Card>
    </Center>
  );
}
