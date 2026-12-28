import { Button, Flex, Stack, Text } from "@chakra-ui/react";
import { ChevronRightIcon } from "@chakra-ui/icons";
import { Link } from "react-router-dom";
import { useMe } from "../../components/Layout";
import { Card, PageHeader } from "../../components/ui";
import { logout } from "../../Firebase/config";

export default function More() {
  const me = useMe();
  const links = [
    ["/duels", "Duels"],
    ["/duels/how", "How duels work"],
    ["/trends", "Trends"],
    ["/halloffame", "Hall of Fame"],
    ["/rules", "How scoring works"],
    ...(me.isAdmin ? [["/admin/Games", "Admin"]] : []),
  ];
  return (
    <>
      <PageHeader title="More" />
      <Stack spacing={4}>
        <Card p={0} overflow="hidden">
          {links.map(([to, label], index) => (
            <Flex
              key={to}
              as={Link}
              to={to}
              align="center"
              justify="space-between"
              px={5}
              minH="60px"
              fontWeight="semibold"
              borderTopWidth={index ? "1px" : 0}
              borderColor="whiteAlpha.200"
              _hover={{ bg: "whiteAlpha.100" }}
            >
              {label}
              <ChevronRightIcon boxSize={6} color="whiteAlpha.600" />
            </Flex>
          ))}
        </Card>
        <Button size="lg" variant="ghost" colorScheme="red" onClick={logout}>
          Log out
        </Button>
        <Text fontSize="sm" textAlign="center">
          Signed in as {me.username}
        </Text>
      </Stack>
    </>
  );
}
