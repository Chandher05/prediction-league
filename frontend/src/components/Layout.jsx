import { createContext, useContext } from "react";
import { Box, Button, Container, Flex, Icon, Link, Text } from "@chakra-ui/react";
import {
  CalendarIcon,
  CheckCircleIcon,
  HamburgerIcon,
  StarIcon,
  ViewIcon,
} from "@chakra-ui/icons";
import { NavLink, useLocation } from "react-router-dom";
import { useApi } from "../api/hooks";
import { logout } from "../Firebase/config";
import { LEAGUE_NAME } from "../lib/constants";
import { ErrorState, Loading } from "./ui";

const MeContext = createContext();
export const useMe = () => useContext(MeContext);

const TABS = [
  { to: "/", label: "Predict", icon: CalendarIcon, also: ["/predict", "/impact"] },
  { to: "/predictions", label: "My picks", icon: CheckCircleIcon },
  { to: "/leaderboard", label: "Leaderboard", icon: StarIcon },
  { to: "/PastGames", label: "Results", icon: ViewIcon },
  {
    to: "/more",
    label: "More",
    icon: HamburgerIcon,
    also: ["/duels", "/trends", "/halloffame", "/rules", "/admin"],
  },
];

function Tabs({ mobile }) {
  const { pathname } = useLocation();
  return TABS.map(({ to, label, icon, also = [] }) => {
    const active =
      pathname === to ||
      also.some((path) => pathname === path || pathname.startsWith(`${path}/`));
    return (
      <Link
        key={to}
        as={NavLink}
        to={to}
        aria-current={active ? "page" : undefined}
        flex={mobile ? 1 : undefined}
        display="flex"
        flexDirection={mobile ? "column" : "row"}
        alignItems="center"
        justifyContent="center"
        minH="56px"
        px={mobile ? 0 : 3}
        fontSize={mobile ? "11px" : "sm"}
        fontWeight="semibold"
        color={active ? "brand.200" : "whiteAlpha.700"}
        _hover={{ color: "brand.200", textDecoration: "none" }}
      >
        <Icon as={icon} boxSize={mobile ? 5 : 4} mb={mobile ? 1 : 0} mr={mobile ? 0 : 2} />
        {label}
      </Link>
    );
  });
}

export default function Layout({ children }) {
  const me = useApi("/users/me");
  return (
    <MeContext.Provider value={{ ...me.data, reload: me.reload }}>
      <Box
        as="header"
        bg="surface"
        borderBottomWidth="1px"
        borderColor="whiteAlpha.200"
        position="sticky"
        top={0}
        zIndex="docked"
      >
        <Flex maxW="5xl" mx="auto" px={4} minH="56px" align="center" justify="space-between">
          <Text fontFamily="heading" fontWeight="bold" fontSize="2xl" color="white">
            {LEAGUE_NAME}
          </Text>
          <Flex as="nav" aria-label="Main" display={{ base: "none", md: "flex" }}>
            <Tabs />
          </Flex>
          <Text
            fontSize="sm"
            color="whiteAlpha.700"
            maxW={{ base: "45%", md: "160px" }}
            isTruncated
          >
            {me.data?.username}
          </Text>
        </Flex>
      </Box>
      <Container
        as="main"
        maxW="3xl"
        px={4}
        pt={6}
        pb={{ base: "calc(88px + env(safe-area-inset-bottom))", md: 12 }}
      >
        {me.data ? (
          children
        ) : me.error ? (
          <>
            <ErrorState error={me.error} onRetry={me.reload} />
            <Button mt={4} variant="ghost" onClick={logout}>
              Log out
            </Button>
          </>
        ) : (
          <Loading />
        )}
      </Container>
      <Flex
        as="nav"
        aria-label="Main"
        display={{ base: "flex", md: "none" }}
        position="fixed"
        bottom={0}
        left={0}
        right={0}
        bg="surface"
        borderTopWidth="1px"
        borderColor="whiteAlpha.300"
        pb="env(safe-area-inset-bottom)"
        zIndex="docked"
      >
        <Tabs mobile />
      </Flex>
    </MeContext.Provider>
  );
}
