import { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Select,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { DownloadIcon } from "@chakra-ui/icons";
import { useAction, useApi } from "../../api/hooks";
import {
  Card,
  Empty,
  Loaded,
  PageHeader,
  PickTime,
  TeamLogo,
  formatTime,
} from "../../components/ui";
import SharePicks from "../../components/SharePicks";
import { SHARE_MESSAGES, buildPredictionsImage, shareImage } from "../../lib/shareImages";

export default function Results() {
  const api = useApi("/game/completed");
  const [team, setTeam] = useState("");
  return (
    <>
      <PageHeader title="Results">Games that have started, and who picked what.</PageHeader>
      <Loaded api={api}>
        {(games) => {
          if (!games.length) return <Empty>No games have started yet.</Empty>;
          const names = [
            ...new Set(games.flatMap((game) => [game.team1.fullName, game.team2.fullName])),
          ].sort();
          const shown = games
            .filter((game) => !team || [game.team1.fullName, game.team2.fullName].includes(team))
            .reverse();
          return (
            <Stack spacing={4}>
              <SharePicks game={games[games.length - 1]} />
              <FormControl>
                <FormLabel fontSize="sm">Team</FormLabel>
                <Select value={team} onChange={(e) => setTeam(e.target.value)}>
                  <option value="">All teams</option>
                  {names.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </Select>
              </FormControl>
              {shown.map((game) => (
                <ResultCard key={game.gameId} game={game} />
              ))}
            </Stack>
          );
        }}
      </Loaded>
    </>
  );
}

function ResultCard({ game }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Text fontSize="sm" mb={2}>
        Game {game.gameNumber} · {formatTime(game.startTime)}
      </Text>
      <Flex align="center" justify="space-between">
        <Stack spacing={2}>
          {[game.team1, game.team2].map((team) => {
            const won = team._id === game.winner?._id;
            return (
              <Flex key={team._id} align="center">
                <TeamLogo team={team} size="36px" />
                <Text ml={3} fontFamily="heading" fontSize="xl" lineHeight="1.1" fontWeight={won ? "bold" : "normal"} color={won ? "white" : undefined}>
                  {team.fullName}
                </Text>
                {won && (
                  <Badge ml={2} colorScheme="green">
                    Won
                  </Badge>
                )}
              </Flex>
            );
          })}
        </Stack>
        <Button
          size="sm"
          variant="outline"
          flexShrink={0}
          ml={2}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Hide" : "See picks"}
        </Button>
      </Flex>
      {!game.winner?._id && (
        <Text fontSize="sm" mt={2}>
          No result yet.
        </Text>
      )}
      {open && <GamePicks game={game} />}
    </Card>
  );
}

function GamePicks({ game }) {
  const api = useApi(`/prediction/sorted/game/${game.gameId}`);
  const [run, sharing] = useAction();
  return (
    <Box mt={4}>
      <Loaded api={api}>
        {(picks) =>
          picks.length === 0 ? (
            <Text>Nobody picked this game.</Text>
          ) : (
            <Stack spacing={5}>
              <PickSplit game={game} picks={picks} />
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
                {[game.team1, game.team2].map((team) => (
                  <Backers
                    key={team._id}
                    team={team}
                    picks={picks.filter((pick) => pick.prediction.predictedTeam._id === team._id)}
                  />
                ))}
              </SimpleGrid>
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<DownloadIcon />}
                isLoading={sharing}
                onClick={() =>
                  run(async () => {
                    const label = `Game ${game.gameNumber} - ${game.team1.fullName} vs ${game.team2.fullName}`;
                    return shareImage(
                      await buildPredictionsImage(picks, label),
                      `game-${game.gameNumber}-predictions.png`,
                      label
                    );
                  }, (result) => SHARE_MESSAGES[result])
                }
              >
                Share image
              </Button>
            </Stack>
          )
        }
      </Loaded>
    </Box>
  );
}

function PickSplit({ game, picks }) {
  return (
    <Flex h="10px" borderRadius="full" overflow="hidden" aria-hidden>
      {[game.team1, game.team2].map((team) => (
        <Box
          key={team._id}
          bg={team.colorCode}
          flex={picks.filter((pick) => pick.prediction.predictedTeam._id === team._id).length}
        />
      ))}
    </Flex>
  );
}

function Backers({ team, picks }) {
  return (
    <Box>
      <Text fontFamily="heading" fontWeight="bold" fontSize="xl" color="white" mb={1}>
        {team.shortName}: {picks.length} {picks.length === 1 ? "pick" : "picks"}
      </Text>
      {picks.map(({ username, prediction }) => (
        <Flex
          key={prediction.predictionId}
          justify="space-between"
          align="center"
          py={2}
          borderTopWidth="1px"
          borderColor="whiteAlpha.200"
        >
          <Box minW={0}>
            <Text color="white" isTruncated>
              {username}
            </Text>
            <PickTime time={prediction.predictionTime} isImpact={prediction.isImpact} />
          </Box>
          <Text flexShrink={0} ml={3} fontFamily="heading" fontWeight="bold" fontSize="xl" color="white">
            {prediction.confidence === "FH" ? "Free hit" : `${prediction.confidence}%`}
          </Text>
        </Flex>
      ))}
    </Box>
  );
}
