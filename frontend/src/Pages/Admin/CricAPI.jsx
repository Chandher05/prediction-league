import { useState } from "react";
import {
  Button,
  Checkbox,
  FormControl,
  FormHelperText,
  FormLabel,
  Input,
  Select,
  Stack,
  Text,
} from "@chakra-ui/react";
import { apiRequest } from "../../api/client";
import { useAction, useApi } from "../../api/hooks";
import { Card, ErrorState, formatTime } from "../../components/ui";
import AdminPage from "./AdminPage";

export default function CricAPI() {
  return (
    <AdminPage>
      <Import />
    </AdminPage>
  );
}

// CricAPI sends UTC times without a zone.
const asUtc = (time) => (/Z|[+-]\d\d:?\d\d$/.test(time) ? time : `${time}Z`);

function Import() {
  const series = useApi("/cricapi/series-id");
  const [seriesId, setSeriesId] = useState("");
  const [games, setGames] = useState([]);
  const [selected, setSelected] = useState([]);
  const [run, busy] = useAction();

  const loadGames = async () => {
    const data = await apiRequest(
      `/cricapi/get-games?seriesId=${encodeURIComponent(seriesId)}`
    );
    setGames(data.games);
    setSelected([]);
  };
  const post = (path, body) =>
    apiRequest(`/cricapi/${path}`, { method: "POST", body: { seriesId, ...body } });

  const available = games.filter((game) => !game.inDB).map((game) => game.matchId);
  const changeSeries = (event) => {
    setSeriesId(event.target.value.trim());
    setGames([]);
    setSelected([]);
  };

  return (
    <Stack spacing={4}>
      <Card>
        <Stack spacing={4}>
          <Text fontWeight="bold" color="white">
            1. Choose a series
          </Text>
          {series.error && <ErrorState error={series.error} onRetry={series.reload} />}
          <FormControl>
            <FormLabel>Series</FormLabel>
            <Select value={seriesId} onChange={changeSeries} isDisabled={series.loading}>
              <option value="">{series.loading ? "Loading..." : "Select a series"}</option>
              {(series.data?.series || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel>Series ID</FormLabel>
            <Input value={seriesId} onChange={changeSeries} />
            <FormHelperText>Paste one if the series isn't in the list.</FormHelperText>
          </FormControl>
        </Stack>
      </Card>
      <Card>
        <Stack spacing={4}>
          <Text fontWeight="bold" color="white">
            2. Add its teams, then its games
          </Text>
          <Button
            isDisabled={!seriesId || busy}
            onClick={() => run(() => post("validate-and-add"), "Teams are ready")}
          >
            Add teams
          </Button>
          <Button
            variant="outline"
            isDisabled={!seriesId || busy}
            onClick={() => run(loadGames, "Games loaded")}
          >
            Show games
          </Button>
        </Stack>
      </Card>
      {games.length > 0 && (
        <Card>
          <Stack spacing={3}>
            <Checkbox
              isDisabled={!available.length}
              isChecked={available.length > 0 && selected.length === available.length}
              isIndeterminate={selected.length > 0 && selected.length < available.length}
              onChange={(e) => setSelected(e.target.checked ? available : [])}
            >
              Select all new games ({available.length})
            </Checkbox>
            {games.map((game) => (
              <Checkbox
                key={game.matchId}
                isDisabled={game.inDB}
                isChecked={game.inDB || selected.includes(game.matchId)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, game.matchId]
                      : selected.filter((id) => id !== game.matchId)
                  )
                }
              >
                <Text fontSize="sm">
                  {game.gameNumber}. {game.team1} v {game.team2}
                  {game.startTime && `, ${formatTime(asUtc(game.startTime))}`}
                  {game.inDB && " (added)"}
                </Text>
              </Checkbox>
            ))}
            <Button
              isDisabled={!selected.length}
              isLoading={busy}
              onClick={() =>
                run(async () => {
                  const { invalid } = await post("add-games", { matchIds: selected });
                  await loadGames();
                  if (invalid.length)
                    throw new Error(
                      `${invalid.length} games were not added. Add the teams first; games with undecided teams can't be added yet.`
                    );
                }, "Games added")
              }
            >
              Add {selected.length} games
            </Button>
          </Stack>
        </Card>
      )}
    </Stack>
  );
}
