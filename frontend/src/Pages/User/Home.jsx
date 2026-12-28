import { useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Link,
  SimpleGrid,
  Slider,
  SliderFilledTrack,
  SliderThumb,
  SliderTrack,
  Stack,
  Text,
} from "@chakra-ui/react";
import { AddIcon, MinusIcon } from "@chakra-ui/icons";
import { Link as RouterLink, useLocation, useParams } from "react-router-dom";
import { apiRequest } from "../../api/client";
import { useAction, useApi } from "../../api/hooks";
import { useMe } from "../../components/Layout";
import {
  Card,
  ConfirmButton,
  Empty,
  Loaded,
  PageHeader,
  PickTime,
  TeamLogo,
  formatTime,
  pickLabel,
  teamTint,
} from "../../components/ui";
import SharePicks from "../../components/SharePicks";
import { duelStatus, fromMySide, opponentName, roundTitle } from "../../lib/duels";
import { costIfRight, costIfWrong, formatScore } from "../../lib/scoring";

const FIRST_GAMES = 4;

const SAVED_LINES = [
  "May the force be with you!",
  "Confidence submitted. Accuracy pending.",
  "Reality is preparing its response.",
];
const BOLD_LINES = [
  "Strong opinions about a future that hasn't happened yet. Respect.",
  "Either genius or chaos. Time will reveal which.",
  "This will either age like fine wine or unrefrigerated milk.",
];
const randomLine = (confidence) => {
  const lines = Number(confidence) >= 70 ? BOLD_LINES : SAVED_LINES;
  return lines[Math.floor(Math.random() * lines.length)];
};

export default function Home() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const games = useApi("/game/scheduled");
  const [showAll, setShowAll] = useState(false);

  return (
    <>
      <PageHeader title="Make your picks">
        Tap a team and say how sure you are. You can change it until the game starts.
      </PageHeader>
      <Allowance />
      <LatestPicks />
      <DuelStrip />
      <ImpactBanner showInactive={pathname === "/impact"} />
      <Loaded api={games}>
        {(list) => {
          if (list.length === 0) return <Empty>No upcoming games right now.</Empty>;
          const linked = list.find((game) => game.gameId === id);
          const shown = list.filter(
            (game, index) => showAll || index < FIRST_GAMES || game === linked
          );
          return (
            <Stack spacing={4}>
              {id && !linked && (
                <Card role="status">
                  <Text>
                    The game in your link has already started or doesn't exist.
                    Here is what's next.
                  </Text>
                </Card>
              )}
              {shown.map((game) => (
                <GameCard
                  key={game.gameId}
                  game={game}
                  isNext={game === list[0]}
                  isLinked={game === linked}
                  onStarted={games.reload}
                />
              ))}
              {shown.length < list.length && (
                <Button variant="outline" onClick={() => setShowAll(true)}>
                  Show {list.length - shown.length} more games
                </Button>
              )}
            </Stack>
          );
        }}
      </Loaded>
    </>
  );
}

// Once a game starts its picks are public, and that is when people want them in the group.
function LatestPicks() {
  const { data } = useApi("/game/completed");
  const game = data?.[data.length - 1];
  if (!game || new Date(game.startTime) < Date.now() - 12 * 60 * 60 * 1000) return null;
  return <SharePicks game={game} mb={5} />;
}

// The signed-in player's current duel, in one line. Picks matter more, so it stays out of the way on errors.
function DuelStrip() {
  const { data } = useApi("/duel");
  const round = data?.rounds[data.rounds.length - 1];
  const duel = round?.duels.map(fromMySide).find(Boolean);
  if (!duel) return null;
  return (
    <Card as={RouterLink} to="/duels" display="block" mb={5} py={3} borderColor="brand.600">
      <Text fontWeight="bold" color="white">
        {roundTitle(round)}: you v {opponentName(duel, duel.b)}
        {duel.scoreA !== null && duel.scoreB !== null &&
          `, ${formatScore(duel.scoreA)} to ${formatScore(duel.scoreB)}`}
      </Text>
      <Text fontSize="sm">{duelStatus(duel, round)}</Text>
    </Card>
  );
}

function Allowance() {
  const me = useMe();
  const items = [
    ["Free hits", me.freeHitsRemaining],
    ["Free skips", me.leavesRemaining],
    ["Team switches", me.impactRemaining],
  ];
  return (
    <Box mb={5}>
      <Card p={0}>
        <SimpleGrid columns={3}>
          {items.map(([label, value], index) => (
            <Box
              key={label}
              py={3}
              textAlign="center"
              borderLeftWidth={index ? "1px" : 0}
              borderColor="whiteAlpha.200"
            >
              <Text fontFamily="heading" fontSize="3xl" fontWeight="bold" lineHeight="1" color="white">
                {value}
              </Text>
              <Text fontSize="xs" mt={1}>
                {label} left
              </Text>
            </Box>
          ))}
        </SimpleGrid>
      </Card>
      <Link as={RouterLink} to="/rules" fontSize="sm" color="brand.200" mt={2} display="inline-block">
        How scoring works
      </Link>
    </Box>
  );
}

function ImpactBanner({ showInactive }) {
  const me = useMe();
  const impact = useApi("/game/impact/active");
  const [run] = useAction();

  if (impact.error)
    return showInactive ? (
      <Card mb={5} role="status">
        <Text>You can't switch teams now: {impact.error.message}</Text>
      </Card>
    ) : null;
  if (!impact.data) return null;

  const { confidence, predictedTeam, game } = impact.data;
  const other = game.team1._id === predictedTeam._id ? game.team2 : game.team1;
  const switchTeam = async () => {
    const ok = await run(
      () =>
        apiRequest("/prediction/impact", {
          method: "POST",
          body: { gameId: game.gameId, predictedTeamId: other._id, confidence },
        }),
      `Switched to ${other.shortName}`
    );
    if (ok) {
      impact.reload();
      me.reload();
    }
  };

  return (
    <Card mb={5} borderColor="purple.300" borderWidth="2px">
      <Stack spacing={3}>
        <Text fontWeight="bold" color="purple.200">
          Game {game.gameNumber} has started. Changed your mind?
        </Text>
        <Text>
          You picked {predictedTeam.fullName} ({pickLabel(confidence)}). For the
          first {me.rules.impactWindowMinutes} minutes you can switch to the
          other team with the same confidence. This uses 1 of your{" "}
          {me.impactRemaining} team switches.
        </Text>
        <ConfirmButton
          colorScheme="purple"
          title={`Switch to ${other.fullName}?`}
          body="You can't undo this."
          confirmLabel="Switch team"
          onConfirm={switchTeam}
        >
          Switch to {other.shortName}
        </ConfirmButton>
      </Stack>
    </Card>
  );
}

function Countdown({ startTime, onStarted }) {
  const [now, setNow] = useState(Date.now());
  const left = Math.floor((new Date(startTime) - now) / 1000);
  const started = left <= 0;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (started) onStarted();
  }, [started, onStarted]);

  if (started) return <Badge colorScheme="red">Started</Badge>;
  const days = Math.floor(left / 86400);
  const hours = Math.floor((left % 86400) / 3600);
  const minutes = Math.floor((left % 3600) / 60);
  return (
    <Badge colorScheme="brand" fontSize="sm" borderRadius="md" px={2} py={1} textTransform="none">
      {days > 0
        ? `Starts in ${days}d ${hours}h`
        : `Starts in ${hours}h ${minutes}m ${left % 60}s`}
    </Badge>
  );
}

function GameCard({ game, isNext, isLinked, onStarted }) {
  const me = useMe();
  const card = useRef();
  const [run, busy] = useAction();
  const [saved, setSaved] = useState(game.myPrediction);
  const [open, setOpen] = useState(isLinked);
  const [teamId, setTeamId] = useState(saved?.predictedTeamId);
  const [freeHit, setFreeHit] = useState(saved?.confidence === "FH");
  const [percent, setPercent] = useState(Number(saved?.confidence) || 75);

  useEffect(() => {
    if (isLinked) card.current.scrollIntoView({ block: "center" });
  }, [isLinked]);

  const teams = [game.team1, game.team2];
  const savedTeam = teams.find((team) => team._id === saved?.predictedTeamId);
  const confidence = freeHit ? "FH" : String(percent);
  const changed =
    teamId !== saved?.predictedTeamId || confidence !== saved?.confidence;

  const post = (body) =>
    apiRequest("/prediction/new", {
      method: "POST",
      body: { gameId: game.gameId, ...body },
    });

  const save = async () => {
    const pick = { predictedTeamId: teamId, confidence };
    const team = teams.find((item) => item._id === teamId);
    const ok = await run(
      async () => {
        const { predictionTime } = await post(pick);
        pick.predictionTime = predictionTime;
      },
      `Saved: ${team.shortName}, ${pickLabel(confidence)}`,
      randomLine(confidence)
    );
    if (ok) {
      setSaved(pick);
      setOpen(false);
    }
  };

  const skip = async () => {
    if (await run(() => post({ confidence: "L" }), "Pick removed. You're skipping this game.")) {
      setSaved(null);
      setTeamId(undefined);
      setOpen(false);
    }
  };

  return (
    <Card ref={card} borderColor={isNext || isLinked ? "brand.400" : "whiteAlpha.100"}>
      <Flex justify="space-between" align="center" wrap="wrap" mb={3}>
        <Text fontSize="sm">
          Game {game.gameNumber} · {formatTime(game.startTime)}
        </Text>
        {isNext && <Countdown startTime={game.startTime} onStarted={onStarted} />}
      </Flex>

      <HStack spacing={3} position="relative" role="group" aria-label={`Pick the winner of game ${game.gameNumber}`}>
        {teams.map((team) => {
          const selected = team._id === teamId;
          return (
            <Button
              key={team._id}
              variant="unstyled"
              flex={1}
              minW={0}
              h="auto"
              py={4}
              px={2}
              borderWidth="2px"
              borderRadius="xl"
              borderColor={selected ? "brand.200" : "transparent"}
              bgColor="whiteAlpha.50"
              bgImage={teamTint(team, selected ? "99" : "44")}
              opacity={teamId && !selected ? 0.6 : 1}
              transition="opacity 0.15s, border-color 0.15s"
              _hover={{ borderColor: selected ? "brand.200" : "whiteAlpha.500", opacity: 1 }}
              aria-pressed={selected}
              aria-label={`${team.fullName} to win`}
              whiteSpace="normal"
              onClick={() => {
                setTeamId(team._id);
                setOpen(true);
              }}
            >
              <Stack align="center" spacing={2}>
                <TeamLogo team={team} size="68px" />
                <Text fontFamily="heading" fontWeight="bold" fontSize="2xl" lineHeight="1" color="white">
                  {team.shortName}
                </Text>
                <Text fontSize="xs" fontWeight="normal" display={{ base: "none", sm: "block" }}>
                  {team.fullName}
                </Text>
              </Stack>
            </Button>
          );
        })}
        <Text
          position="absolute"
          left="50%"
          top="50%"
          transform="translate(-50%, -50%)"
          m="0 !important"
          px={2}
          borderRadius="full"
          bg="surface"
          fontFamily="heading"
          fontWeight="bold"
          fontSize="md"
          pointerEvents="none"
          aria-hidden
        >
          v
        </Text>
      </HStack>

      {open && teamId ? (
        <Stack spacing={4} mt={5}>
          {!freeHit && (
            <Box>
              <Text mb={2}>
                How sure are you?{" "}
                <Text as="span" fontFamily="heading" fontWeight="bold" fontSize="4xl" lineHeight="1" color="white">
                  {percent}%
                </Text>
              </Text>
              <HStack spacing={4}>
                <IconButton
                  aria-label="Less sure"
                  icon={<MinusIcon />}
                  variant="outline"
                  isDisabled={percent <= 51}
                  onClick={() => setPercent(percent - 1)}
                />
                <Slider
                  aria-label="Confidence"
                  min={51}
                  max={100}
                  value={percent}
                  onChange={setPercent}
                  colorScheme="brand"
                >
                  <SliderTrack h="8px" borderRadius="full">
                    <SliderFilledTrack />
                  </SliderTrack>
                  <SliderThumb boxSize={7} />
                </Slider>
                <IconButton
                  aria-label="More sure"
                  icon={<AddIcon />}
                  variant="outline"
                  isDisabled={percent >= 100}
                  onClick={() => setPercent(percent + 1)}
                />
              </HStack>
            </Box>
          )}
          <Button
            variant={freeHit ? "solid" : "outline"}
            colorScheme="purple"
            aria-pressed={freeHit}
            onClick={() => setFreeHit(!freeHit)}
          >
            {freeHit ? "Using a free hit (tap to undo)" : "Use a free hit"}
          </Button>
          {freeHit && me.freeHitsRemaining === 0 && (
            <Text fontSize="sm" color="purple.200">
              You have no free hits left, so a wrong pick costs the full 1.00.
            </Text>
          )}
          <SimpleGrid columns={2} spacing={3} textAlign="center">
            <Cost label="If right" color="green.200" value={costIfRight(confidence)} />
            <Cost
              label="If wrong"
              color="red.200"
              value={costIfWrong(confidence, me.freeHitsRemaining)}
            />
          </SimpleGrid>
          <Text fontSize="xs" textAlign="center">
            These points go into your average. Lower is better.
          </Text>
          <Button size="lg" onClick={save} isLoading={busy} isDisabled={!changed}>
            {changed ? "Save pick" : "Saved"}
          </Button>
          {saved && (
            <Button variant="ghost" colorScheme="red" onClick={skip} isDisabled={busy}>
              Remove pick and skip this game
            </Button>
          )}
        </Stack>
      ) : (
        <Flex mt={4} justify="space-between" align="center" minH="32px">
          {saved ? (
            <>
              <Box>
                <Text>
                  Your pick:{" "}
                  <Text as="span" fontWeight="bold" color="white">
                    {savedTeam?.shortName}, {pickLabel(saved.confidence)}
                  </Text>
                </Text>
                <PickTime time={saved.predictionTime} />
              </Box>
              <Button
                size="sm"
                variant="outline"
                aria-label={`Change your pick for game ${game.gameNumber}`}
                onClick={() => setOpen(true)}
              >
                Change
              </Button>
            </>
          ) : (
            <Text fontSize="sm">No pick yet. Not picking counts as a skip.</Text>
          )}
        </Flex>
      )}
    </Card>
  );
}

function Cost({ label, color, value }) {
  return (
    <Box bg="whiteAlpha.100" borderRadius="lg" p={2}>
      <Text fontSize="xs">{label}</Text>
      <Text fontWeight="bold" fontSize="lg" color={color}>
        +{formatScore(value)}
      </Text>
    </Box>
  );
}
