import { useEffect, useState } from "react";
import { Button } from "@chakra-ui/react";
import { apiRequest } from "../api/client";
import { useAction } from "../api/hooks";
import { SHARE_MESSAGES, buildPredictionsImage, shareImage } from "../lib/shareImages";

// The picture is made before the tap: iPhones refuse to share when there is a wait after it.
export default function SharePicks({ game, ...props }) {
  const [blob, setBlob] = useState(null);
  const [run, busy] = useAction();
  const label = `Game ${game.gameNumber} - ${game.team1.fullName} vs ${game.team2.fullName}`;

  useEffect(() => {
    let current = true;
    const prepare = () => {
      if (document.hidden) return;
      apiRequest(`/prediction/sorted/game/${game.gameId}`)
        .then((picks) => (picks.length ? buildPredictionsImage(picks, label) : null))
        .then((image) => current && setBlob(image))
        .catch(() => {}); // Without a picture there is no button.
    };
    prepare();
    // Team switches change picks after the start, so a reopened app gets a new picture.
    document.addEventListener("visibilitychange", prepare);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", prepare);
    };
  }, [game.gameId, label]);

  if (!blob) return null;
  return (
    <Button
      w="full"
      size="lg"
      bg="#1fa855"
      color="white"
      _hover={{ bg: "#188a45" }}
      _active={{ bg: "#188a45" }}
      isLoading={busy}
      onClick={() =>
        run(
          () => shareImage(blob, `game-${game.gameNumber}-predictions.png`, label),
          (result) => SHARE_MESSAGES[result]
        )
      }
      {...props}
    >
      Send game {game.gameNumber} picks to WhatsApp
    </Button>
  );
}
