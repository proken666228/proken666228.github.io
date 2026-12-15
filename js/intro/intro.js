(function () {
  "use strict";

  const { decodeLuminanceMap, buildAsciiField, buildTextMap, IntroAnimation } = window.NNOS;

  async function playIntro({ canvas, onComplete }) {
    const leftMap = decodeLuminanceMap(window.NNOS_MAPS.left);
    const rightMap = decodeLuminanceMap(window.NNOS_MAPS.right);

    const leftField = buildAsciiField(leftMap, { seed: 17 });
    const rightField = buildAsciiField(rightMap, { seed: 43 });
    const nnosMap = buildTextMap("NNOS");
    const animation = new IntroAnimation({ canvas, leftField, rightField, nnosMap, onComplete });
    animation.start();
    return animation;
  }

  window.NNOS = window.NNOS || {};
  window.NNOS.playIntro = playIntro;
})();
