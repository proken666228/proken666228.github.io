import { buildAsciiField, buildTextMap, loadLuminanceMap } from "./ascii-renderer.js?v=31";
import { IntroAnimation } from "./animation.js?v=31";

const LEFT_MAP_URL = new URL("../../assets/maps/left-hand.json?v=31", import.meta.url).href;
const RIGHT_MAP_URL = new URL("../../assets/maps/right-hand.json?v=31", import.meta.url).href;

export async function playIntro({ canvas, onComplete }) {
  const [leftMap, rightMap] = await Promise.all([
    loadLuminanceMap(LEFT_MAP_URL),
    loadLuminanceMap(RIGHT_MAP_URL),
  ]);

  const leftField = buildAsciiField(leftMap, { seed: 17 });
  const rightField = buildAsciiField(rightMap, { seed: 43 });
  const nnosMap = buildTextMap("NNOS");
  const animation = new IntroAnimation({ canvas, leftField, rightField, nnosMap, onComplete });
  animation.start();
  return animation;
}
