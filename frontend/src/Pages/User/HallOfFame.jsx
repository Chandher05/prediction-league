import { Box, Flex, SimpleGrid, Text } from "@chakra-ui/react";
import { Card, PageHeader } from "../../components/ui";

const SEASONS = [
  {
    winners: ["🥇Rhea Miranda", "🥈Abhishek Gupta", "🥉Jayasurya Pinaki"],
    year: "2026",
    event: "IPL",
  },
  {
    winners: ["🥇Gurumoorthy Baskar", "🥈Abhishek Gupta", "🥉Barath C"],
    year: "2026",
    event: "T20 World Cup",
  },
  {
    winners: ["🥇Chandher Shekar", "🥈Jayasurya Pinaki", "🥉Abhishek Gupta"],
    year: "2025",
    event: "IPL",
  },
  {
    winners: ["🥇Himavarshith", "🥈Jayasurya Pinaki", "🥉Gurumoorthy Baskar"],
    year: "2024",
    event: "IPL",
  },
  {
    winners: ["🥇Barath C", "🥈Harikumar Shastry", "🥉Aditya Ranjan"],
    year: "2023",
    event: "Cricket World Cup",
  },
  {
    winners: ["🥇Prajwal Prasad", "🥈Barath C", "🥉Jayasurya P"],
    year: "2023",
    event: "IPL",
  },
  {
    winners: ["🥇Sujith R", "🥈Chandher Shekar", "🥉Abhishek Gupta"],
    year: "2023",
    event: "WPL",
  },
  {
    winners: ["🥇KAUSHAL DONGRE", "🥈Jayasurya Pinaki", "🥉Barath C"],
    year: "2022",
    event: "IPL",
  },
  {
    winners: ["🥇Sujith", "🥈Abhishek Gupta", "🥉Barath C"],
    year: "2021",
    event: "T20 World Cup",
  },
  {
    winners: ["🥇Abhishek Gupta"],
    year: "2021",
    event: "IPL",
  },
];

export default function HallOfFame() {
  return (
    <>
      <PageHeader title="Hall of Fame">Podiums from past tournaments.</PageHeader>
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
        {SEASONS.map(({ winners, year, event }) => (
          <Card key={`${event}-${year}`}>
            <Flex justify="space-between" mb={3}>
              <Text fontFamily="heading" fontWeight="bold" fontSize="xl" color="brand.200">
                {event}
              </Text>
              <Text>{year}</Text>
            </Flex>
            {winners.map((winner, index) => (
              <Box key={winner} fontSize={index === 0 ? "xl" : "md"} fontWeight={index === 0 ? "bold" : "normal"}>
                {winner}
              </Box>
            ))}
          </Card>
        ))}
      </SimpleGrid>
    </>
  );
}
