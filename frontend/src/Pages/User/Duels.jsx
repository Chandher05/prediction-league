import { Badge, Box, Button, Flex, Grid, Heading, Select, Stack, Table, Tbody, Td, Text, Th, Thead, Tr } from "@chakra-ui/react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useApi } from "../../api/hooks";
import { Card, Loaded, PageHeader, formatTime } from "../../components/ui";
import { duelStatus, fromMySide, opponentName, roundTitle } from "../../lib/duels";
import { formatScore } from "../../lib/scoring";
import { DuelExplainer } from "./DuelRules";

const scoreText = (score) => (score === null ? "–" : formatScore(score));

export default function Duels() {
  const api = useApi("/duel");
  return (
    <>
      <PageHeader title="Duels">You against one other player, over three games.</PageHeader>
      <Loaded api={api}>
        {(data) => (data.rounds.length ? <Season {...data} /> : <BeforeTheDraw {...data} />)}
      </Loaded>
    </>
  );
}

function BeforeTheDraw({ drawTime }) {
  const waiting = drawTime && new Date(drawTime) > Date.now();
  return (
    <Stack spacing={4}>
      <Card borderColor="brand.600" bg="brand.800">
        <Text fontWeight="bold" color="white">
          {waiting ? `First opponents are drawn ${formatTime(drawTime)}` : "No opponents drawn yet"}
        </Text>
        <Text fontSize="sm">
          {waiting ? "Everyone who has signed in by then is in the draw." : "The draw needs at least two players and an upcoming game."}
        </Text>
      </Card>
      <DuelExplainer />
    </Stack>
  );
}

function Season({ rounds, table }) {
  const [number, setNumber] = useState(rounds.length);
  const round = rounds[number - 1];
  const mine = round.duels.map(fromMySide).find(Boolean);
  const others = round.duels.filter((duel) => !fromMySide(duel));
  const last = rounds[rounds.length - 1];
  const champion = last.kind === "final" && last.done && last.duels[0][last.duels[0].result];
  return (
    <Stack spacing={4}>
      {champion && (
        <Card borderColor="brand.600" bg="brand.800" textAlign="center">
          <Text fontSize="4xl" aria-hidden>🏆</Text>
          <Heading as="h2" fontSize="3xl">
            {champion.isMe ? "You are the duel champion!" : `${champion.username} is the duel champion`}
          </Heading>
        </Card>
      )}
      <Flex align="center" justify="space-between">
        <Select
          aria-label="Round"
          w="auto"
          value={number}
          onChange={(event) => setNumber(Number(event.target.value))}
        >
          {rounds.map((item) => (
            <option key={item.number} value={item.number}>
              {roundTitle(item)}
            </option>
          ))}
        </Select>
        <Button as={Link} to="/duels/how" variant="link" size="sm" ml={3}>
          How duels work
        </Button>
      </Flex>
      {mine ? (
        <MyDuel duel={mine} round={round} />
      ) : (
        <Card>
          <Text>
            {round.kind === "duel"
              ? "You're not in this duel. Make a pick and you'll be in the next one that hasn't started."
              : "The top 4 in the duel table play the semi-finals, and the winners meet in the final."}
          </Text>
        </Card>
      )}
      {round.gamesMissing > 0 && (
        <Text fontSize="sm">
          Waiting for {round.gamesMissing} more {round.gamesMissing === 1 ? "game" : "games"} to be added to the schedule.
        </Text>
      )}
      {others.length > 0 && (
        <Card>
          <Heading as="h2" fontSize="xl" mb={2}>
            {mine ? "Other duels" : roundTitle(round)}
          </Heading>
          {others.map((duel) => (
            <OtherDuel key={duel.a.username + duel.b?.username} duel={duel} />
          ))}
        </Card>
      )}
      <DuelTable rows={table} />
    </Stack>
  );
}

function MyDuel({ duel, round }) {
  const them = opponentName(duel, duel.b);
  const { result } = duel;
  const leader = result || (duel.scoreA === duel.scoreB ? null : duel.scoreA < duel.scoreB ? "a" : "b");
  const side = (key, name, score) => (
    <Box textAlign="center" minW={0}>
      <Text isTruncated title={name}>{name}</Text>
      <Text
        fontFamily="heading"
        fontWeight="bold"
        fontSize="4xl"
        lineHeight="1.2"
        color={leader === key ? "green.200" : "white"}
      >
        {scoreText(score)}
      </Text>
    </Box>
  );
  return (
    <Card borderColor="brand.600">
      <Grid templateColumns="1fr auto 1fr" alignItems="center" gap={3}>
        {side("a", "You", duel.scoreA)}
        <Text fontWeight="bold" color="whiteAlpha.700">v</Text>
        {side("b", them, duel.scoreB)}
      </Grid>
      <Text textAlign="center" mt={1} mb={4} fontWeight="semibold" color="white">
        {duelStatus(duel, round)}
      </Text>
      <Stack spacing={0}>
        {round.games.map((game, index) => (
          <Box key={game.gameId} py={3} borderTopWidth="1px" borderColor="whiteAlpha.200">
            <Text fontSize="sm" textAlign="center" color="whiteAlpha.700">
              Game {game.gameNumber}: {game.teams.join(" v ")}
              {game.winner ? `. ${game.winner} won.` : ` · ${formatTime(game.startTime)}`}
            </Text>
            <Grid templateColumns="1fr 1fr" gap={3} mt={1}>
              <Pick pick={duel.picks[index].a} game={game} />
              {duel.b ? (
                <Pick pick={duel.picks[index].b} game={game} />
              ) : (
                <Text textAlign="center" color="whiteAlpha.700">{them}</Text>
              )}
            </Grid>
          </Box>
        ))}
      </Stack>
    </Card>
  );
}

function Pick({ pick, game }) {
  if (!pick) return <Text textAlign="center" color="whiteAlpha.700">Hidden until it starts</Text>;
  const made = pick.team && `${pick.team} ${pick.confidence === "FH" ? "free hit" : `${pick.confidence}%`}`;
  return (
    <Text textAlign="center" color={made ? "white" : "whiteAlpha.700"}>
      {made || (game.started ? "Didn't pick" : "No pick yet")}
      {pick.points !== null && <b> +{formatScore(pick.points)}</b>}
    </Text>
  );
}

function OtherDuel({ duel }) {
  const name = (key, player) => (
    <Text isTruncated textAlign={key === "a" ? "right" : "left"} fontWeight={duel.result === key ? "bold" : "normal"} color={duel.result === key ? "green.200" : "white"}>
      {opponentName(duel, player)}
    </Text>
  );
  return (
    <Grid templateColumns="1fr auto 1fr" gap={3} py={2} borderTopWidth="1px" borderColor="whiteAlpha.200" alignItems="center">
      {name("a", duel.a)}
      <Text fontSize="sm">
        {scoreText(duel.scoreA)} v {scoreText(duel.scoreB)}
        {duel.result === "draw" && " (draw)"}
      </Text>
      {name("b", duel.b)}
    </Grid>
  );
}

function DuelTable({ rows }) {
  return (
    <Card px={0} pb={0}>
      <Flex px={4} mb={2} align="center" justify="space-between">
        <Heading as="h2" fontSize="xl">Duel table</Heading>
        <Badge colorScheme="green">Top 4 go through</Badge>
      </Flex>
      <Table size="sm" sx={{ "td, th": { px: 3 }, tableLayout: "fixed" }}>
        <Thead>
          <Tr>
            <Th w="44px">#</Th>
            <Th>Player</Th>
            <Th isNumeric w="42px">W</Th>
            <Th isNumeric w="42px">D</Th>
            <Th isNumeric w="42px">L</Th>
            <Th isNumeric w="54px">Pts</Th>
          </Tr>
        </Thead>
        <Tbody>
          {rows.map((row) => (
            <Tr key={row.position} bg={row.isMe ? "brand.800" : undefined}>
              <Td borderLeftWidth="3px" borderLeftColor={row.position <= 4 ? "green.300" : "transparent"}>{row.position}</Td>
              <Td isTruncated title={row.username} fontWeight={row.isMe ? "bold" : "normal"}>
                {row.username}
                {row.isMe && " (you)"}
              </Td>
              <Td isNumeric>{row.won}</Td>
              <Td isNumeric>{row.drawn}</Td>
              <Td isNumeric>{row.lost}</Td>
              <Td isNumeric fontWeight="bold">{row.points}</Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </Card>
  );
}
