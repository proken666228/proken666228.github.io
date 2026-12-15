(function () {
  "use strict";

  const ASCII_RAMP = " .,:;irsXA253hMHGS#9B&@";
  const FONT_SIZE = 8.5;
  const CELL_WIDTH = FONT_SIZE * 0.6;
  const CELL_HEIGHT = 8.9;
  const FIXED_COLUMNS = 180;
  const TONE_BINS = 12;
  const TONE_FLOOR = 18;
  const TONE_CEILING = 210;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function hashUnit(index, frame, seed) {
    let value = (index + 1) ^ Math.imul(frame + 1, 0x9e3779b1) ^ Math.imul(seed + 1, 0x85ebca6b);
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    value ^= value >>> 16;
    return (value >>> 0) / 4_294_967_296;
  }

  function decodeLuminanceMap(payload) {
    if (payload.encoding !== "base64-luminance-u8") {
      throw new Error(`Unsupported ASCII source map encoding: ${payload.encoding}`);
    }

    const binary = atob(payload.data);
    const luminance = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      luminance[index] = binary.charCodeAt(index);
    }

    if (luminance.length !== payload.width * payload.height) {
      throw new Error("ASCII source map has an invalid pixel count.");
    }

    return { width: payload.width, height: payload.height, luminance };
  }

  function buildTextMap(text, { width = 1600, height = 560, weight = 900 } = {}) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Canvas 2D context is unavailable for the text map.");

    context.fillStyle = "#000000";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#ffffff";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";

    const family = '"Arial Black", Impact, "Arial", sans-serif';
    let fontSize = Math.round(height * 0.82);
    context.font = `${weight} ${fontSize}px ${family}`;

    const widest = context.measureText(text).width;
    const maxWidth = width * 0.92;
    if (widest > maxWidth) {
      fontSize = Math.max(10, Math.floor((fontSize * maxWidth) / widest));
      context.font = `${weight} ${fontSize}px ${family}`;
    }

    const metrics = context.measureText(text);
    const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.72;
    const descent = metrics.actualBoundingBoxDescent || fontSize * 0.2;
    const baseline = (height - (ascent + descent)) / 2 + ascent;
    context.fillText(text, width / 2, baseline);

    const pixels = context.getImageData(0, 0, width, height).data;

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (pixels[(y * width + x) * 4] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      return { width, height, luminance: new Uint8Array(width * height) };
    }

    const pad = Math.max(2, Math.round(Math.min(width, height) * 0.02));
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(width - 1, maxX + pad);
    maxY = Math.min(height - 1, maxY + pad);

    const cropWidth = maxX - minX + 1;
    const cropHeight = maxY - minY + 1;
    const luminance = new Uint8Array(cropWidth * cropHeight);
    for (let y = 0; y < cropHeight; y += 1) {
      for (let x = 0; x < cropWidth; x += 1) {
        const source = ((minY + y) * width + (minX + x)) * 4;
        luminance[y * cropWidth + x] = pixels[source];
      }
    }

    return { width: cropWidth, height: cropHeight, luminance };
  }

  function sampleLuminance(map, x, y) {
    const x0 = clamp(Math.floor(x), 0, map.width - 1);
    const y0 = clamp(Math.floor(y), 0, map.height - 1);
    const x1 = Math.min(x0 + 1, map.width - 1);
    const y1 = Math.min(y0 + 1, map.height - 1);
    const fx = clamp(x - x0, 0, 1);
    const fy = clamp(y - y0, 0, 1);
    const top = map.luminance[y0 * map.width + x0] * (1 - fx) + map.luminance[y0 * map.width + x1] * fx;
    const bottom = map.luminance[y1 * map.width + x0] * (1 - fx) + map.luminance[y1 * map.width + x1] * fx;
    return Math.round(top * (1 - fy) + bottom * fy);
  }

  function buildAsciiField(map, { seed = 1, columns = FIXED_COLUMNS } = {}) {
    const width = columns * CELL_WIDTH;
    const sourceAspect = map.width / map.height;
    const rows = Math.max(1, Math.round((width / sourceAspect) / CELL_HEIGHT));
    const height = rows * CELL_HEIGHT;
    const luminance = new Uint8Array(columns * rows);

    for (let row = 0; row < rows; row += 1) {
      const sourceY = ((row + 0.5) * map.height) / rows - 0.5;
      for (let column = 0; column < columns; column += 1) {
        const sourceX = ((column + 0.5) * map.width) / columns - 0.5;
        luminance[row * columns + column] = sampleLuminance(map, sourceX, sourceY);
      }
    }

    return { sourceMap: map, luminance, width, height, columns, rows, seed };
  }

  function animatedGlyphIndex(baseIndex, cellIndex, frame, seed) {
    const variation = hashUnit(cellIndex, frame, seed);
    const offset = variation < 0.22 ? -1 : variation > 0.78 ? 1 : 0;
    return clamp(baseIndex + offset, 1, ASCII_RAMP.length - 1);
  }

  function toneBin(tone) {
    const normalized = (tone - TONE_FLOOR) / (TONE_CEILING - TONE_FLOOR);
    return clamp(1 + Math.round(normalized * (TONE_BINS - 2)), 1, TONE_BINS - 1);
  }

  function renderAsciiField(
    context,
    field,
    {
      x,
      y,
      width,
      height,
      frame = 0,
      dissolveProgress = 0,
      reveal = 1,
      revealSeed = 0,
      noise = 0,
      animateGlyphs = true,
      toneCeiling = TONE_CEILING,
    } = {},
  ) {
    if (width <= 0 || height <= 0) return;

    const progress = clamp(dissolveProgress, 0, 1);
    const revealAmount = clamp(reveal, 0, 1);
    const noiseAmount = clamp(noise, 0, 1);
    const toneLimit = clamp(toneCeiling, TONE_FLOOR + 1, TONE_CEILING);
    const fadeSteps = progress === 0 ? 0 : Math.floor(progress * (TONE_BINS - 1) + 1e-6);

    context.save();
    context.translate(x, y);
    context.scale(width / field.width, height / field.height);
    context.font = `${FONT_SIZE}px "Courier New", "Liberation Mono", monospace`;
    context.textAlign = "left";
    context.textBaseline = "middle";

    for (let row = 0; row < field.rows; row += 1) {
      let activeBin = 0;
      let runStart = 0;
      let run = "";

      const flushRun = () => {
        if (activeBin > 0 && run.length > 0) {
          const gray = Math.round(28 + (activeBin / (TONE_BINS - 1)) * 182);
          context.fillStyle = `rgb(${gray}, ${gray}, ${gray})`;
          context.fillText(run, runStart * CELL_WIDTH, (row + 0.5) * CELL_HEIGHT);
        }
      };

      for (let column = 0; column < field.columns; column += 1) {
        const index = row * field.columns + column;
        const sourceLevel = field.luminance[index];
        const revealed = revealAmount >= 1 || hashUnit(index, 0, revealSeed) <= revealAmount;
        let character = " ";
        let bin = 0;

        if (sourceLevel >= TONE_FLOOR && revealed) {
          const level = clamp((sourceLevel - TONE_FLOOR) / (255 - TONE_FLOOR), 0, 1);
          const baseIndex = Math.round(level * (ASCII_RAMP.length - 1));

          if (baseIndex > 0) {
            const tone = Math.round(TONE_FLOOR + Math.pow(level, 0.9) * (toneLimit - TONE_FLOOR));
            const remainingBin = toneBin(tone) - fadeSteps;

            if (remainingBin > 0) {
              const glyphIndex = animateGlyphs
                ? animatedGlyphIndex(baseIndex, index, frame, field.seed)
                : baseIndex;
              character = ASCII_RAMP[glyphIndex];
              bin = remainingBin;
            }
          }
        }

        if (character === " " && noiseAmount > 0) {
          const noisePick = hashUnit(index, frame, revealSeed + 104_729);
          if (noisePick < noiseAmount) {
            const glyphPick = hashUnit(index, frame, revealSeed + 130_363);
            const tonePick = hashUnit(index, 0, revealSeed + 155_921);
            character = ASCII_RAMP[1 + Math.floor(glyphPick * 11)];
            bin = 2 + Math.floor(tonePick * 4);
          }
        }

        if (column === 0) {
          activeBin = bin;
          runStart = 0;
        } else if (bin !== activeBin) {
          flushRun();
          activeBin = bin;
          runStart = column;
          run = "";
        }
        run += character;
      }

      flushRun();
    }

    context.restore();
  }

  window.NNOS = window.NNOS || {};
  window.NNOS.decodeLuminanceMap = decodeLuminanceMap;
  window.NNOS.buildTextMap = buildTextMap;
  window.NNOS.buildAsciiField = buildAsciiField;
  window.NNOS.renderAsciiField = renderAsciiField;
})();
