import { useState } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  Stack,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react";
import { DownloadIcon } from "@chakra-ui/icons";
import { useAction, useApi } from "../../api/hooks";
import { Card, Empty, Loaded, PageHeader } from "../../components/ui";
import { LEAGUE_NAME } from "../../lib/constants";
import { buildLeaderboardImage, shareImage } from "../../lib/shareImages";

const MEDALS = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function Leaderboard() {
  const api = useApi("/prediction/leaderboard");
  return (
    <>
      <PageHeader title="Leaderboard">Lowest score wins.</PageHeader>
      <Loaded api={api}>
        {(rows) =>
          rows.length ? <Standings rows={rows} /> : <Empty>No players yet.</Empty>
        }
      </Loaded>
    </>
  );
}

function Standings({ rows }) {
  const [showStrategies, setShowStrategies] = useState(false);
  const completed = useApi("/game/completed");
  const [run, sharing] = useAction();
  const players = rows.filter((row) => !row.isAdmin);
  const me = players.find((row) => row.isMe);
  const shown = showStrategies ? rows : players;
  const last = (completed.data || []).filter((game) => game.winner?._id).pop();

  const share = () =>
    run(async () => {
      const label = last
        ? `${last.gameNumber} (${last.team1.shortName} vs ${last.team2.shortName})`
        : "0";
      await shareImage(
        await buildLeaderboardImage(players, label),
        "leaderboard.png",
        `${LEAGUE_NAME} leaderboard`
      );
    }, "Leaderboard image ready");

  return (
    <Stack spacing={4}>
      {me && (
        <Card bg="brand.800" borderColor="brand.600">
          <Flex align="center">
            <Text fontFamily="heading" fontWeight="bold" fontSize="5xl" lineHeight="1" color="brand.200">
              #{me.position}
            </Text>
            <Box ml={4}>
              <Text fontWeight="bold" color="white">
                Your score is {Number(me.score).toFixed(5)}
              </Text>
              <Text fontSize="sm">
                {me.position === 1
                  ? `You're leading ${players.length} players.`
                  : `${(me.score - players[0].score).toFixed(5)} behind ${players[0].username} in first.`}
              </Text>
            </Box>
          </Flex>
        </Card>
      )}
      {last && (
        <Text fontSize="sm">
          After game {last.gameNumber}: {last.team1.shortName} v {last.team2.shortName}
        </Text>
      )}
      <HStack>
        <Button size="sm" leftIcon={<DownloadIcon />} onClick={share} isLoading={sharing}>
          Share image
        </Button>
        {players.length < rows.length && (
          <Button
            size="sm"
            variant="outline"
            aria-pressed={showStrategies}
            onClick={() => setShowStrategies(!showStrategies)}
          >
            {showStrategies ? "Hide strategies" : "Show strategies"}
          </Button>
        )}
      </HStack>
      <Card p={0} overflow="hidden">
        <Table size="sm" sx={{ tableLayout: "fixed", fontVariantNumeric: "tabular-nums", "th, td": { px: { base: 2, md: 4 }, py: 3 } }}>
          <Thead>
            <Tr>
              <Th w={{ base: "44px", md: "72px" }}>#</Th>
              <Th>Player</Th>
              <Th w={{ base: "76px", md: "120px" }} isNumeric>
                Score
              </Th>
              {[
                ["FH", "Free hits left"],
                ["SK", "Free skips left"],
                ["SW", "Team switches left"],
              ].map(([short, full]) => (
                <Th key={short} w={{ base: "38px", md: "64px" }} isNumeric title={full} aria-label={full}>
                  {short}
                </Th>
              ))}
            </Tr>
          </Thead>
          <Tbody>
            {shown.map((row, index) => (
              <Tr
                key={index}
                bg={row.isMe ? "brand.800" : row.isAdmin ? "whiteAlpha.100" : undefined}
                aria-current={row.isMe || undefined}
              >
                <Td fontSize={MEDALS[row.position] ? "lg" : "sm"}>
                  <Box as="span" aria-label={row.position ? `Position ${row.position}` : "Strategy"}>
                    {MEDALS[row.position] || row.position || "–"}
                  </Box>
                </Td>
                <Td fontWeight={row.isMe ? "bold" : "normal"} isTruncated title={row.username}>
                  {row.username}
                  {row.isMe && " (you)"}
                </Td>
                <Td isNumeric title={Number(row.score).toFixed(7)}>
                  {Number(row.score).toFixed(5)}
                </Td>
                <Td isNumeric>{row.freeHitsRemaining}</Td>
                <Td isNumeric>{row.leavesRemaining}</Td>
                <Td isNumeric>{row.impactRemaining}</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Card>
      <Text fontSize="xs">
        FH: free hits left. SK: free skips left. SW: team switches left.
        {showStrategies && " Rows without a position are automatic strategies, not players."}
      </Text>
    </Stack>
  );
}
