import { Button, Stack, Text } from "@chakra-ui/react";
import { ChevronRightIcon } from "@chakra-ui/icons";
import { Link } from "react-router-dom";
import { useMe } from "../../components/Layout";
import { PageHeader } from "../../components/ui";
import { logout } from "../../Firebase/config";

export default function More() {
  const me = useMe();
  const links = [
    ["/trends", "Trends"],
    ["/halloffame", "Hall of Fame"],
    ["/rules", "How scoring works"],
    ...(me.isAdmin ? [["/admin/Games", "Admin"]] : []),
  ];
  return (
    <>
      <PageHeader title="More" />
      <Stack spacing={3}>
        {links.map(([to, label]) => (
          <Button
            key={to}
            as={Link}
            to={to}
            size="lg"
            variant="outline"
            justifyContent="space-between"
            rightIcon={<ChevronRightIcon />}
          >
            {label}
          </Button>
        ))}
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
