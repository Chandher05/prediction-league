import { Box, Text } from "@chakra-ui/react";
import { Line } from "react-chartjs-2";
import { useApi } from "../../api/hooks";
import { useMe } from "../../components/Layout";
import { Card, Empty, Loaded, PageHeader } from "../../components/ui";

const TEXT = "rgba(255,255,255,0.8)";
const GRID = "rgba(255,255,255,0.1)";

const options = {
  maintainAspectRatio: false,
  interaction: { mode: "nearest", intersect: false },
  plugins: {
    legend: { position: "bottom", labels: { color: TEXT, boxWidth: 12, padding: 14 } },
    tooltip: {
      callbacks: {
        title: ([item]) => `After game ${item.label}`,
        label: (item) => `${item.dataset.label}: #${item.raw}`,
      },
    },
  },
  scales: {
    x: { title: { display: true, text: "Game", color: TEXT }, ticks: { color: TEXT }, grid: { color: GRID } },
    y: {
      reverse: true,
      min: 1,
      title: { display: true, text: "Position", color: TEXT },
      ticks: { color: TEXT, precision: 0 },
      grid: { color: GRID },
    },
  },
};

export default function Trends() {
  const me = useMe();
  const api = useApi("/prediction/graph");
  return (
    <>
      <PageHeader title="Trends">Everyone's position after each game.</PageHeader>
      <Loaded api={api}>
        {({ gameNumbers, userScores }) => {
          if (!gameNumbers.length) return <Empty>Trends appear after the first result.</Empty>;
          const players = Object.values(userScores).sort(
            (a, b) => a.scores[a.scores.length - 1] - b.scores[b.scores.length - 1]
          );
          const byName = players.map((player) => player.username).sort();
          const datasets = players.map((player, index) => {
            const isMe = player.username === me.username;
            // The golden angle keeps neighbouring hues far apart; sorting by name keeps them stable.
            const hue = (byName.indexOf(player.username) * 137.5) % 360;
            const color = isMe ? "#ffffff" : `hsl(${hue}, 75%, 65%)`;
            return {
              label: isMe ? `${player.username} (you)` : player.username,
              data: player.scores,
              borderColor: color,
              backgroundColor: color,
              borderWidth: isMe ? 4 : 2,
              pointRadius: 2,
              hidden: index >= 5 && !isMe,
            };
          });
          return (
            <Card>
              <Box h={{ base: "65vh", md: "480px" }}>
                <Line data={{ labels: gameNumbers, datasets }} options={options} />
              </Box>
              <Text fontSize="sm" mt={3}>
                Showing the top 5 and you. Tap a name to show or hide a player.
              </Text>
            </Card>
          );
        }}
      </Loaded>
    </>
  );
}
