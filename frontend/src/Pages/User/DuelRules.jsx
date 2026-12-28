import { Badge, Box, Button, Flex, Heading, Stack, Table, Tbody, Td, Text, Tfoot, Th, Thead, Tr } from "@chakra-ui/react";
import { Link } from "react-router-dom";
import { useMe } from "../../components/Layout";
import { Card, PageHeader } from "../../components/ui";
import { costIfRight, costIfWrong, formatScore } from "../../lib/scoring";

export default function DuelRules() {
  return (
    <>
      <PageHeader title="How duels work">
        You against one other player, over three games.
      </PageHeader>
      <Stack spacing={4}>
        <DuelExplainer />
        <Button as={Link} to="/duels" variant="outline">
          Go to duels
        </Button>
      </Stack>
    </>
  );
}

const STEPS = [
  ["Get an opponent", "Everyone is paired up for the next 3 games. The first draw is random. After that you face someone close to you in the duel table."],
  ["Make your normal picks", "There is nothing extra to fill in. The picks you already make count for your duel too."],
  ["Lowest average wins", "We average what your picks cost over the 3 games. The lower number wins the duel."],
  ["Collect points", "2 for a win, 1 for a draw, 0 for a loss. Then the next opponents are drawn."],
];

const ROAD = [
  ["Games 1 to 18", "Six duels", "3 games each, with a new opponent where possible"],
  ["Games 19 and 20", "Semi-finals", "Top 4 in the duel table: 1st v 4th, 2nd v 3rd"],
  ["Eliminator and Final", "Duel final", "The two winners play for the title"],
];

export function DuelExplainer() {
  const { rules } = useMe();
  const missed = rules.extraLeaveScore;
  const example = [
    ["Game 1", "75%, right", costIfRight(75), "90%, right", costIfRight(90)],
    ["Game 2", "60%, right", costIfRight(60), "Didn't pick", missed],
    ["Game 3", "80%, wrong", costIfWrong(80), "70%, right", costIfRight(70)],
  ];
  const average = (column) => example.reduce((sum, row) => sum + row[column], 0) / example.length;
  return (
    <Stack spacing={4}>
      <Card>
        <Stack as="ol" spacing={5} listStyleType="none">
          {STEPS.map(([title, text], index) => (
            <Flex as="li" key={title}>
              <Flex
                flexShrink={0}
                boxSize="36px"
                mr={4}
                align="center"
                justify="center"
                borderRadius="full"
                bg="brand.300"
                color="gray.900"
                fontFamily="heading"
                fontWeight="bold"
                fontSize="xl"
                aria-hidden
              >
                {index + 1}
              </Flex>
              <Box>
                <Text fontWeight="bold" color="white">{title}</Text>
                <Text>{text}</Text>
              </Box>
            </Flex>
          ))}
        </Stack>
      </Card>
      <Card>
        <Heading as="h2" fontSize="2xl" mb={3}>An example</Heading>
        <Table size="sm" sx={{ "td, th": { px: 2 } }}>
          <Thead>
            <Tr><Th /><Th>You</Th><Th>Asha</Th></Tr>
          </Thead>
          <Tbody>
            {example.map(([game, mine, myCost, theirs, theirCost]) => (
              <Tr key={game}>
                <Td>{game}</Td>
                <Td>{mine}<br /><b>{formatScore(myCost)}</b></Td>
                <Td>{theirs}<br /><b>{formatScore(theirCost)}</b></Td>
              </Tr>
            ))}
          </Tbody>
          <Tfoot>
            <Tr>
              <Td fontWeight="bold">Average</Td>
              <Td fontWeight="bold" color="red.200">{formatScore(average(2))}</Td>
              <Td fontWeight="bold" color="green.200">
                {formatScore(average(4))} <Badge colorScheme="green">Won</Badge>
              </Td>
            </Tr>
          </Tfoot>
        </Table>
        <Text mt={3}>
          Asha missed a game and still won, because being 80% sure and wrong cost
          you more than a missed pick.
        </Text>
      </Card>
      <Card>
        <Heading as="h2" fontSize="2xl" mb={3}>The road to the title</Heading>
        <Stack spacing={3}>
          {ROAD.map(([when, what, detail]) => (
            <Box key={what} pl={4} borderLeftWidth="3px" borderColor="brand.300">
              <Text fontSize="sm" color="whiteAlpha.700">{when}</Text>
              <Text fontWeight="bold" color="white">{what}</Text>
              <Text>{detail}</Text>
            </Box>
          ))}
        </Stack>
      </Card>
      <Card>
        <Heading as="h2" fontSize="2xl" mb={3}>Good to know</Heading>
        <Stack as="ul" spacing={3} pl={5}>
          <li><b>Don't skip.</b> A missed game costs {formatScore(missed)} in your duel, even when you have free skips left in the league.</li>
          <li><b>Odd number of players?</b> One person plays the average of everyone else, and it won't be the same person every time.</li>
          <li><b>No peeking.</b> You see your opponent's pick only once the game starts.</li>
          <li><b>Abandoned games</b> don't count. The duel is decided on the games that were played.</li>
          <li><b>Level on points?</b> The better league score is placed higher. A level semi-final or final goes to the higher placed player.</li>
          <li><b>Joining late?</b> Make a pick and you're in the next duel that hasn't started.</li>
          <li><b>The league isn't affected.</b> Duels are a separate contest with their own table.</li>
        </Stack>
      </Card>
    </Stack>
  );
}
