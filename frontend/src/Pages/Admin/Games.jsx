import {
  Badge,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Input,
  SimpleGrid,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  Stack,
  Text,
  Wrap,
  WrapItem,
  useClipboard,
  useDisclosure,
} from "@chakra-ui/react";
import { useState } from "react";
import { DateTime } from "luxon";
import { apiRequest } from "../../api/client";
import { useAction, useApi } from "../../api/hooks";
import { Card, ConfirmButton, Empty, Loaded, TeamLogo, formatTime } from "../../components/ui";
import AdminPage from "./AdminPage";

export default function Games() {
  return (
    <AdminPage>
      <GameList />
    </AdminPage>
  );
}

function GameList() {
  const games = useApi("/game/all");
  const teams = useApi("/teams/all");
  const users = useApi("/users/all");
  return (
    <Loaded api={games}>
      {(list) => {
        const needsResult = (game) =>
          !game.winner?._id && new Date(game.startTime) < Date.now();
        // Games waiting for a result come first; the rest stay in start order.
        const sorted = [
          ...list.filter(needsResult),
          ...list.filter((game) => !needsResult(game)),
        ];
        return (
          <Stack spacing={4}>
            <Wrap>
              <WrapItem>
                <AddGame teams={teams.data || []} onSaved={games.reload} />
              </WrapItem>
              <WrapItem>
                <AddPrediction users={users.data || []} games={list} />
              </WrapItem>
            </Wrap>
            {list.length === 0 && (
              <Empty>No games yet. Import a series, or add teams and games by hand.</Empty>
            )}
            {sorted.map((game) => (
              <GameRow
                key={game.gameId}
                game={game}
                teams={teams.data || []}
                needsResult={needsResult(game)}
                onSaved={games.reload}
              />
            ))}
          </Stack>
        );
      }}
    </Loaded>
  );
}

function GameRow({ game, teams, needsResult, onSaved }) {
  const [run, busy] = useAction();
  const { hasCopied, onCopy } = useClipboard(
    `${window.location.origin}/predict/${game.gameId}`
  );
  const act = async (path, method, title) => {
    if (await run(() => apiRequest(path, { method }), title)) onSaved();
  };
  const undo = async () => {
    if (await run(() => updateGame(game, {}), "Result removed")) onSaved();
  };
  const setWinner = async (team) => {
    const ok = await run(
      () => updateGame(game, { winner: team._id }),
      `${team.shortName} won game ${game.gameNumber}`,
      <Button size="sm" variant="link" color="inherit" textDecoration="underline" onClick={undo}>
        Undo
      </Button>
    );
    if (ok) onSaved();
  };
  return (
    <Card>
      <Flex justify="space-between" align="flex-start" mb={3}>
        <div>
          <Text fontWeight="bold" color="white">
            {game.gameNumber}. {game.team1.shortName} v {game.team2.shortName}
          </Text>
          <Text fontSize="sm">{formatTime(game.startTime)}</Text>
        </div>
        {game.winner?._id ? (
          <Badge colorScheme="green">{game.winner.shortName} won</Badge>
        ) : (
          needsResult && <Badge colorScheme="orange">Needs result</Badge>
        )}
      </Flex>
      {needsResult && (
        <>
          <Text mb={2}>Who won?</Text>
          <SimpleGrid columns={2} spacing={3} mb={4}>
            {[game.team1, game.team2].map((team) => (
              <Button
                key={team._id}
                h="64px"
                variant="outline"
                leftIcon={<TeamLogo team={team} size="36px" />}
                isDisabled={busy}
                onClick={() => setWinner(team)}
              >
                {team.shortName} won
              </Button>
            ))}
          </SimpleGrid>
        </>
      )}
      <Wrap>
        <WrapItem>
          <SetResult game={game} onSaved={onSaved} />
        </WrapItem>
        {needsResult && (
          <WrapItem>
            <Button
              size="sm"
              variant="outline"
              isLoading={busy}
              onClick={() =>
                act(`/game/update-winner/${game.gameId}`, "PUT", "Result fetched")
              }
            >
              Fetch result
            </Button>
          </WrapItem>
        )}
        <WrapItem>
          <EditGame game={game} teams={teams} onSaved={onSaved} />
        </WrapItem>
        <WrapItem>
          <ViewPicks game={game} />
        </WrapItem>
        <WrapItem>
          <Button size="sm" variant="outline" onClick={onCopy}>
            {hasCopied ? "Copied" : "Copy link"}
          </Button>
        </WrapItem>
        <WrapItem>
          <ConfirmButton
            size="sm"
            variant="ghost"
            title={`Delete game ${game.gameNumber}?`}
            body="This can't be undone. Scores are recalculated without it."
            confirmLabel="Delete"
            onConfirm={() => act(`/game/delete/${game.gameId}`, "DELETE", "Game deleted")}
          >
            Delete
          </ConfirmButton>
        </WrapItem>
      </Wrap>
    </Card>
  );
}

// A button that opens a form. onSubmit gets the form's values and resolves to true to close it.
function FormModal({ label, title, onSubmit, children, ...buttonProps }) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    setBusy(true);
    const ok = await onSubmit(values);
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <>
      <Button onClick={onOpen} {...buttonProps}>
        {label}
      </Button>
      <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent as="form" onSubmit={submit} bg="surfaceMuted" mx={4}>
          <ModalHeader>{title}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Stack spacing={4}>{children}</Stack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={busy}>
              Save
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}

function Field({ label, name, options, isRequired = true, ...props }) {
  return (
    <FormControl isRequired={isRequired} id={`field-${name}`}>
      <FormLabel>{label}</FormLabel>
      {options ? (
        <Select name={name} {...props}>
          <option value="">Select</option>
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Select>
      ) : (
        <Input name={name} {...props} />
      )}
    </FormControl>
  );
}

const teamOptions = (teams) => teams.map((team) => [team.teamId, team.fullName]);
const playing = (game) =>
  [game.team1, game.team2].map((team) => [team._id, team.fullName]);
const toIso = (local) => new Date(local).toISOString();

function AddGame({ teams, onSaved }) {
  const [run] = useAction();
  const save = async (values) => {
    const ok = await run(
      () =>
        apiRequest("/game/add", {
          method: "POST",
          body: { ...values, startTime: toIso(values.startTime) },
        }),
      "Game added"
    );
    if (ok) onSaved();
    return ok;
  };
  return (
    <FormModal label="Add game" title="Add game" onSubmit={save}>
      <Field label="Game number" name="gameNumber" type="number" min={1} />
      <Field label="Team 1" name="team1" options={teamOptions(teams)} />
      <Field label="Team 2" name="team2" options={teamOptions(teams)} />
      <Field label="Start time (your time zone)" name="startTime" type="datetime-local" />
      <Field label="CricAPI match ID (optional)" name="cricApiMatchId" isRequired={false} />
    </FormModal>
  );
}

// The update endpoint replaces every field, so send the current ones along with the changes.
const updateGame = (game, changes) =>
  apiRequest("/game/update", {
    method: "PUT",
    body: {
      gameId: game.gameId,
      gameNumber: game.gameNumber,
      team1: game.team1._id,
      team2: game.team2._id,
      startTime: game.startTime,
      toss: game.toss?._id || "",
      battingFirst: game.battingFirst?._id || "",
      winner: game.winner?._id || "",
      ...changes,
    },
  });

function EditGame({ game, teams, onSaved }) {
  const [run] = useAction();
  const save = async (values) => {
    const ok = await run(
      () => updateGame(game, { ...values, startTime: toIso(values.startTime) }),
      "Game updated"
    );
    if (ok) onSaved();
    return ok;
  };
  return (
    <FormModal
      label="Edit"
      title={`Edit game ${game.gameNumber}`}
      onSubmit={save}
      size="sm"
      variant="outline"
      isDisabled={!teams.length}
    >
      <Field label="Game number" name="gameNumber" type="number" min={1} defaultValue={game.gameNumber} />
      <Field label="Team 1" name="team1" options={teamOptions(teams)} defaultValue={game.team1._id} />
      <Field label="Team 2" name="team2" options={teamOptions(teams)} defaultValue={game.team2._id} />
      <Field
        label="Start time (your time zone)"
        name="startTime"
        type="datetime-local"
        defaultValue={DateTime.fromISO(game.startTime).toFormat("yyyy-LL-dd'T'HH:mm")}
      />
    </FormModal>
  );
}

function SetResult({ game, onSaved }) {
  const [run] = useAction();
  const save = async (values) => {
    const ok = await run(() => updateGame(game, values), "Result saved");
    if (ok) onSaved();
    return ok;
  };
  return (
    <FormModal
      label={game.winner?._id ? "Change result" : "Toss and result"}
      title={`Result of game ${game.gameNumber}`}
      onSubmit={save}
      size="sm"
      variant="outline"
    >
      <Field label="Winner" name="winner" options={playing(game)} defaultValue={game.winner?._id} isRequired={false} />
      <Field label="Won the toss (optional)" name="toss" options={playing(game)} defaultValue={game.toss?._id} isRequired={false} />
      <Field label="Batted first (optional)" name="battingFirst" options={playing(game)} defaultValue={game.battingFirst?._id} isRequired={false} />
      <Text fontSize="sm">The toss and batting order are only used by the strategy bots.</Text>
    </FormModal>
  );
}

function AddPrediction({ users, games }) {
  const [run] = useAction();
  const [gameId, setGameId] = useState("");
  const game = games.find((item) => item.gameId === gameId);
  return (
    <FormModal
      label="Add pick for a player"
      title="Add pick for a player"
      variant="outline"
      onSubmit={(body) =>
        run(() => apiRequest("/prediction/admin/new", { method: "POST", body }), "Pick added")
      }
    >
      <Field
        label="Player"
        name="userId"
        options={users
          .filter((user) => !user.isAdmin)
          .map((user) => [user.mongoId, `${user.username} (${user.email})`])}
      />
      <Field
        label="Game"
        name="gameId"
        value={gameId}
        onChange={(e) => setGameId(e.target.value)}
        options={games.map((item) => [
          item.gameId,
          `${item.gameNumber}. ${item.team1.shortName} v ${item.team2.shortName}`,
        ])}
      />
      <Field label="Team" name="predictedTeamId" options={game ? playing(game) : []} />
      <Field
        label="Confidence (51 to 100, or FH)"
        name="confidence"
        pattern="5[1-9]|[6-9][0-9]|100|FH"
        title="A number from 51 to 100, or FH for a free hit"
      />
      <Field label="Prediction password" name="password" type="password" isRequired={false} autoComplete="off" />
    </FormModal>
  );
}

function ViewPicks({ game }) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  return (
    <>
      <Button size="sm" variant="outline" onClick={onOpen}>
        Picks
      </Button>
      <Modal isOpen={isOpen} onClose={onClose} scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent bg="surfaceMuted" mx={4}>
          <ModalHeader>Picks for game {game.gameNumber}</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            <PickHistory gameId={game.gameId} />
          </ModalBody>
        </ModalContent>
      </Modal>
    </>
  );
}

function PickHistory({ gameId }) {
  const api = useApi(`/prediction/game/${gameId}`);
  return (
    <Loaded api={api}>
      {(players) =>
        players.length === 0 ? (
          <Text>No picks yet.</Text>
        ) : (
          <Stack spacing={4}>
            {players.map((player) => (
              <div key={player.mongoId}>
                <Text fontWeight="bold" color="white">
                  {player.username}
                </Text>
                {player.prediction.map((pick) => (
                  <Text
                    key={pick.predictionId}
                    fontSize="sm"
                    color={pick.isConsidered ? "green.200" : "whiteAlpha.600"}
                  >
                    {pick.predictedTeam.shortName} {pick.confidence}
                    {pick.isImpact && ", switched"}
                    {pick.addedByAdmin && ", added by admin"}
                    {!pick.isConsidered && " (replaced)"}
                    {` · ${formatTime(pick.predictionTime)}`}
                  </Text>
                ))}
              </div>
            ))}
          </Stack>
        )
      }
    </Loaded>
  );
}
