import { Button, HStack } from "@chakra-ui/react";
import { Link, useLocation } from "react-router-dom";
import { useMe } from "../../components/Layout";
import { Empty, PageHeader } from "../../components/ui";

const LINKS = [
  ["/admin/Games", "Games"],
  ["/admin/CricAPI", "Import"],
  ["/admin/Users", "Players"],
];

// Hides the pages from non-admins; the server is what enforces access.
export default function AdminPage({ children }) {
  const { isAdmin } = useMe();
  const { pathname } = useLocation();
  if (!isAdmin) return <Empty>Only league admins can open this page.</Empty>;
  return (
    <>
      <PageHeader title="Admin" />
      <HStack as="nav" aria-label="Admin" mb={5}>
        {LINKS.map(([to, label]) => (
          <Button
            key={to}
            as={Link}
            to={to}
            size="sm"
            variant={pathname === to ? "solid" : "outline"}
            aria-current={pathname === to ? "page" : undefined}
          >
            {label}
          </Button>
        ))}
      </HStack>
      {children}
    </>
  );
}
