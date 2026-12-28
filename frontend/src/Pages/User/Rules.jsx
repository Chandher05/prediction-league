import { Button, ListItem, Stack, Table, Tbody, Td, Text, Th, Thead, Tr, UnorderedList } from "@chakra-ui/react";
import { Link } from "react-router-dom";
import { useMe } from "../../components/Layout";
import { Card, PageHeader } from "../../components/ui";
import { costIfRight, costIfWrong, formatScore } from "../../lib/scoring";

export default function Rules() {
  const { rules } = useMe();
  return (
    <>
      <PageHeader title="How scoring works">
        Your score is your average points per game. Lowest score wins.
      </PageHeader>
      <Stack spacing={4}>
        <Card>
          <Text mb={3}>
            Say how sure you are, from 51% to 100%. Being right costs less the
            surer you were. Being wrong costs more.
          </Text>
          <Table size="sm">
            <Thead>
              <Tr>
                <Th>You say</Th>
                <Th isNumeric>If right</Th>
                <Th isNumeric>If wrong</Th>
              </Tr>
            </Thead>
            <Tbody>
              {[51, 60, 75, 90, 100, "FH"].map((confidence) => (
                <Tr key={confidence}>
                  <Td>{confidence === "FH" ? "Free hit" : `${confidence}%`}</Td>
                  <Td isNumeric>{formatScore(costIfRight(confidence))}</Td>
                  <Td isNumeric>{formatScore(costIfWrong(confidence, 1))}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
        <Card>
          <UnorderedList spacing={3}>
            <ListItem>
              <b>Free hits:</b> you get {rules.maxFreeHits}. After that, a wrong
              free hit costs {formatScore(1)}.
            </ListItem>
            <ListItem>
              <b>Skips:</b> you can miss {rules.maxLeaves} games for free. Each
              one after that costs {formatScore(rules.extraLeaveScore)}.
            </ListItem>
            <ListItem>
              <b>Team switches (impact):</b> {rules.maxImpact} times, you can
              change to the other team in the first {rules.impactWindowMinutes}{" "}
              minutes of a game. Your confidence stays the same.
            </ListItem>
            <ListItem>Picks lock when the game starts. Others see yours only after that.</ListItem>
          </UnorderedList>
        </Card>
        <Button as={Link} to="/duels/how" variant="outline">
          How duels work
        </Button>
      </Stack>
    </>
  );
}
