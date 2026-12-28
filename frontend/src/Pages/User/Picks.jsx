import { useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Collapse,
  Flex,
  HStack,
  SimpleGrid,
  Stack,
  Stat,
  StatLabel,
  StatNumber,
  Text,
} from "@chakra-ui/react";
import { Link } from "react-router-dom";
import { useApi } from "../../api/hooks";
import { useMe } from "../../components/Layout";
import {
  Card,
  Empty,
  Loaded,
  PageHeader,
  PickTime,
  TeamLogo,
  formatTime,
  pickLabel,
} from "../../components/ui";
import { formatScore, withPoints } from "../../lib/scoring";

const average = (rows) =>
  rows.length
    ? `${(
        rows.reduce((sum, row) => sum + (row.confidence === "FH" ? 50 : Number(row.confidence)), 0) /
        rows.length
      ).toFixed(0)}%`
    : "-";

const OUTCOMES = {
  right: ["green", "Right"],
  wrong: ["red", "Wrong"],
  skipped: ["gray", "Skipped"],
  pending: ["blue", "No result yet"],
};

export default function Picks() {
  const api = useApi("/prediction/user");
  return (
    <>
      <PageHeader title="My picks">Every game, what you picked and what it cost.</PageHeader>
      <Loaded api={api}>{(data) => <PickList data={data} />}</Loaded>
    </>
  );
}

function PickList({ data }) {
  const { rules } = useMe();
  const [finished, setFinished] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const rows = useMemo(
    () => withPoints(data.predictions, rules),
    [data.predictions, rules]
  );
  const right = rows.filter((row) => row.outcome === "right");
  const wrong = rows.filter((row) => row.outcome === "wrong");
  const judged = [...right, ...wrong];
  const shown = finished
    ? rows.filter((row) => row.gameStarted).reverse()
    : rows.filter((row) => !row.gameStarted);

  return (
    <Stack spacing={4}>
      <Card>
        <SimpleGrid columns={2} spacing={4}>
          <Stat>
            <StatLabel>Your score</StatLabel>
            <StatNumber fontFamily="heading" fontSize="4xl" lineHeight="1.1">{formatScore(data.score)}</StatNumber>
          </Stat>
          <Stat>
            <StatLabel>Right picks</StatLabel>
            <StatNumber fontFamily="heading" fontSize="4xl" lineHeight="1.1">
              {right.length} of {judged.length}
            </StatNumber>
          </Stat>
        </SimpleGrid>
        <Collapse in={showStats}>
          <SimpleGrid columns={3} spacing={4} pt={4}>
            {[
              ["Average confidence", judged],
              ["When right", right],
              ["When wrong", wrong],
            ].map(([label, list]) => (
              <Stat key={label}>
                <StatLabel>{label}</StatLabel>
                <StatNumber fontSize="lg">{average(list)}</StatNumber>
              </Stat>
            ))}
          </SimpleGrid>
        </Collapse>
        <Button mt={3} size="sm" variant="link" onClick={() => setShowStats(!showStats)}>
          {showStats ? "Hide details" : "More stats"}
        </Button>
      </Card>

      <HStack>
        {[
          [false, "Upcoming"],
          [true, "Finished"],
        ].map(([value, label]) => (
          <Button
            key={label}
            flex={1}
            variant={finished === value ? "solid" : "outline"}
            aria-pressed={finished === value}
            onClick={() => setFinished(value)}
          >
            {label}
          </Button>
        ))}
      </HStack>

      {shown.length === 0 && (
        <Empty>{finished ? "No games have been played yet." : "No upcoming games."}</Empty>
      )}
      {shown.map((row) => (
        <PickRow key={row.gameId} row={row} />
      ))}
    </Stack>
  );
}

function PickRow({ row }) {
  const [color, label] = OUTCOMES[row.outcome];
  const picked = row.predictedTeam?.shortName;
  return (
    <Card py={3}>
      <Flex justify="space-between" align="center">
        {picked && <TeamLogo team={row.predictedTeam} size="44px" />}
        <Box minW={0} flex={1} ml={picked ? 3 : 0}>
          <Text fontFamily="heading" fontWeight="bold" fontSize="xl" lineHeight="1.2" color="white">
            {row.team1.shortName} v {row.team2.shortName}
          </Text>
          <Text fontSize="sm">
            Game {row.gameNumber} · {formatTime(row.startTime)}
          </Text>
          <Text fontSize="sm">
            {picked
              ? `${picked}, ${pickLabel(row.confidence)}`
              : row.gameStarted
              ? "You didn't pick"
              : "No pick yet"}
            {row.winner?.shortName && `. ${row.winner.shortName} won.`}
          </Text>
          <PickTime time={row.predictionTime} isImpact={row.isImpact} />
        </Box>
        {row.gameStarted ? (
          <Box textAlign="right" flexShrink={0} ml={3}>
            <Badge colorScheme={color}>{label}</Badge>
            {row.outcome !== "pending" && (
              <Text fontSize="sm" mt={1}>
                {row.points === null ? "Free" : `+${formatScore(row.points)}`}
              </Text>
            )}
          </Box>
        ) : (
          <Button as={Link} to={`/predict/${row.gameId}`} size="sm" flexShrink={0} ml={3}>
            {picked ? "Change" : "Predict"}
          </Button>
        )}
      </Flex>
    </Card>
  );
}
