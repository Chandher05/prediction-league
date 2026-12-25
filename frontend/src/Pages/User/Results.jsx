import { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Select,
  Stack,
  Text,
} from "@chakra-ui/react";
import { DownloadIcon } from "@chakra-ui/icons";
import { useAction, useApi } from "../../api/hooks";
import { Card, Empty, Loaded, PageHeader, TeamLogo, formatTime } from "../../components/ui";
import { buildPredictionsImage, shareImage } from "../../lib/shareImages";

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
                <TeamLogo team={team} size="28px" />
                <Text ml={2} fontWeight={won ? "bold" : "normal"} color={won ? "white" : undefined}>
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
          {open ? "Hide" : "Picks"}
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
            <Stack spacing={4}>
              {[game.team1, game.team2].map((team) => {
                const backers = picks.filter(
                  (pick) => pick.prediction.predictedTeam._id === team._id
                );
                return (
                  <Box key={team._id}>
                    <Text fontWeight="bold" color="white" mb={1}>
                      {team.shortName}: {backers.length}
                    </Text>
                    {backers.map((pick) => (
                      <Flex
                        key={pick.prediction.predictionId}
                        justify="space-between"
                        py={1}
                        borderBottomWidth="1px"
                        borderColor="whiteAlpha.100"
                      >
                        <Text fontSize="sm" isTruncated>
                          {pick.username}
                        </Text>
                        <Text fontSize="sm" flexShrink={0} ml={3}>
                          {pick.prediction.isImpact && "Switched · "}
                          {pick.prediction.confidence === "FH"
                            ? "Free hit"
                            : `${pick.prediction.confidence}%`}
                        </Text>
                      </Flex>
                    ))}
                  </Box>
                );
              })}
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<DownloadIcon />}
                isLoading={sharing}
                onClick={() =>
                  run(async () => {
                    const label = `Game ${game.gameNumber} - ${game.team1.fullName} vs ${game.team2.fullName}`;
                    await shareImage(
                      await buildPredictionsImage(picks, label),
                      `game-${game.gameNumber}-predictions.png`,
                      label
                    );
                  }, "Picks image ready")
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
