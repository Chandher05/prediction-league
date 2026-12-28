import { forwardRef, useEffect, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Box,
  Button,
  Center,
  Heading,
  Image,
  Spinner,
  Stack,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import { DateTime } from "luxon";

export const formatTime = (iso) =>
  DateTime.fromISO(iso).toFormat("ccc d LLL, h:mm a");

export const pickLabel = (confidence) =>
  confidence === "FH" ? "Free hit" : `${confidence}% sure`;

export function PickTime({ time, isImpact, ...props }) {
  if (!time) return null;
  return (
    <Text fontSize="sm" color="whiteAlpha.700" {...props}>
      {isImpact ? "Switched" : "Picked"} <time dateTime={time}>{formatTime(time)}</time>
    </Text>
  );
}

// A wash of the team's own colour, light enough to keep white text readable.
export const teamTint = (team, strength = "55") =>
  `linear-gradient(170deg, ${team.colorCode}${strength}, ${team.colorCode}14)`;

export const Card = forwardRef(function Card(props, ref) {
  return (
    <Box
      ref={ref}
      bg="surfaceMuted"
      borderWidth="1px"
      borderColor="whiteAlpha.100"
      borderRadius="xl"
      p={{ base: 4, md: 5 }}
      {...props}
    />
  );
});

export function PageHeader({ title, children }) {
  return (
    <Box mb={5}>
      <Heading as="h1" fontSize={{ base: "3xl", md: "4xl" }} lineHeight="1.1">
        {title}
      </Heading>
      {children && (
        <Text mt={1} color="whiteAlpha.700">
          {children}
        </Text>
      )}
    </Box>
  );
}

// Appears once its parent has been waiting for 10 seconds.
export function SlowNotice({ children }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Stack align="center" textAlign="center" spacing={3} role="status">
      {slow && (
        <>
          <Text>{children}</Text>
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
            Try again
          </Button>
        </>
      )}
    </Stack>
  );
}

export function Loading() {
  return (
    <Center py={16} px={4} flexDirection="column">
      <Spinner size="lg" color="brand.300" label="Loading" mb={6} />
      <SlowNotice>
        This is taking longer than usual. Check your connection, and turn off any
        ad blocker or VPN.
      </SlowNotice>
    </Center>
  );
}

export function Empty({ children }) {
  return (
    <Card textAlign="center" py={10}>
      <Text>{children}</Text>
    </Card>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <Card textAlign="center" role="alert">
      <Stack align="center" spacing={3}>
        <Text>{error.message}</Text>
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      </Stack>
    </Card>
  );
}

// Renders children(data) once a useApi result has data.
export function Loaded({ api, children }) {
  if (api.error) return <ErrorState error={api.error} onRetry={api.reload} />;
  if (api.data === undefined) return <Loading />;
  return children(api.data);
}

// The women's teams share their men's team logo.
const WPL_LOGOS = { MIW: "MI", RCBW: "RCB", GGW: "GG", DCW: "DC" };
const IPL_TEAMS = "CSK DC GG GT KKR LSG MI PBKS RCB RR SRH UPW".split(" ");

export function TeamLogo({ team, size = "56px" }) {
  const logo = WPL_LOGOS[team.shortName] || team.shortName;
  const folder = IPL_TEAMS.includes(logo) ? "Logo_IPL" : "Logo";
  const fallback = (
    <Center
      boxSize={size}
      flexShrink={0}
      borderRadius="full"
      bg={team.colorCode}
      color="white"
      fontWeight="bold"
      fontSize="sm"
      textShadow="0 0 3px black"
      aria-hidden
    >
      {team.shortName}
    </Center>
  );
  return (
    <Image
      src={`/${folder}/${logo}.png`}
      alt=""
      boxSize={size}
      flexShrink={0}
      objectFit="contain"
      bg="white"
      borderRadius="full"
      p={`calc(${size} * 0.05)`}
      fallback={fallback}
    />
  );
}

export function ConfirmButton({
  title,
  body,
  confirmLabel,
  onConfirm,
  colorScheme = "red",
  children,
  ...buttonProps
}) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef();
  const confirm = async () => {
    setBusy(true);
    await onConfirm();
    setBusy(false);
    onClose();
  };
  return (
    <>
      <Button colorScheme={colorScheme} onClick={onOpen} {...buttonProps}>
        {children}
      </Button>
      <AlertDialog
        isOpen={isOpen}
        onClose={onClose}
        leastDestructiveRef={cancelRef}
        isCentered
      >
        <AlertDialogOverlay />
        <AlertDialogContent bg="surfaceMuted" mx={4}>
          <AlertDialogHeader>{title}</AlertDialogHeader>
          <AlertDialogBody>{body}</AlertDialogBody>
          <AlertDialogFooter>
            <Button ref={cancelRef} variant="ghost" onClick={onClose} mr={3}>
              Cancel
            </Button>
            <Button colorScheme={colorScheme} isLoading={busy} onClick={confirm}>
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
