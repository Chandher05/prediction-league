import { Badge, Box, Flex, Stack, Text } from "@chakra-ui/react";
import { apiRequest } from "../../api/client";
import { useAction, useApi } from "../../api/hooks";
import { Card, ConfirmButton, Loaded } from "../../components/ui";
import AdminPage from "./AdminPage";

export default function Users() {
  return (
    <AdminPage>
      <UserList />
    </AdminPage>
  );
}

function UserList() {
  const api = useApi("/users/all");
  const [run] = useAction();
  return (
    <Loaded api={api}>
      {(users) => (
        <Stack spacing={4}>
          <Flex justify="space-between" align="center">
            <Text>{users.length} players and strategies</Text>
            <ConfirmButton
              size="sm"
              variant="outline"
              title="Disable team switches?"
              body="Every active player's remaining team switches are set to 0."
              confirmLabel="Disable"
              onConfirm={() =>
                run(
                  () => apiRequest("/users/disable/impact", { method: "POST" }),
                  "Team switches disabled"
                )
              }
            >
              Disable switches
            </ConfirmButton>
          </Flex>
          <Card py={1}>
            {users.map((user) => (
              <Flex
                key={user.mongoId}
                py={3}
                justify="space-between"
                align="center"
                borderBottomWidth="1px"
                borderColor="whiteAlpha.100"
              >
                <Box minW={0}>
                  <Text fontWeight="bold" color="white" isTruncated>
                    {user.username}
                  </Text>
                  <Text fontSize="sm" isTruncated>
                    {user.email}
                  </Text>
                </Box>
                <Box flexShrink={0} ml={2}>
                  {user.isAdmin && <Badge colorScheme="purple">Strategy</Badge>}
                  {!user.isActive && <Badge ml={1}>Inactive</Badge>}
                </Box>
              </Flex>
            ))}
          </Card>
        </Stack>
      )}
    </Loaded>
  );
}
