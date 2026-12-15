(function () {
  "use strict";

  const { buildAsciiField, renderAsciiField } = window.NNOS;

  const LEFT_TIP = { x: 0.94, y: 0.46 };
  const RIGHT_TIP = { x: 0.20, y: 0.345 };
  const MAX_CANVAS_PIXELS = 4_194_304;
  const FRAME_INTERVAL = 1000 / 30;
  const NNOS_SEED = 211;
  const NNOS_TONE_CEILING = 150;
  const NNOS_NOISE_STRENGTH = 0.32;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(start, end, progress) {
    return start + (end - start) * progress;
  }

  function easeOutCubic(progress) {
    return 1 - Math.pow(1 - progress, 3);
  }

  function getHandWidths(viewportWidth) {
    const gap = viewportWidth * 0.018;
    const meetingX = viewportWidth / 2;
    const leftTipX = meetingX - gap / 2;
    const rightTipX = meetingX + gap / 2;

    return {
      left: leftTipX / LEFT_TIP.x,
      right: (viewportWidth - rightTipX) / (1 - RIGHT_TIP.x),
    };
  }

  class IntroAnimation {
    constructor({ canvas, leftField, rightField, nnosMap, onComplete }) {
      this.canvas = canvas;
      this.leftField = leftField;
      this.rightField = rightField;
      this.nnosMap = nnosMap;
      this.onComplete = onComplete;
      this.context = canvas.getContext("2d", { alpha: false, desynchronized: true });
      if (!this.context) throw new Error("Canvas 2D context is unavailable.");

      this.timings = {
        travel: 2800,
        dissolve: 1200,
        textAppear: 500,
        textHold: 1000,
        textDissolve: 500,
        loading: 2000,
      };
      this.startedAt = null;
      this.lastRenderedAt = null;
      this.frameId = null;
      this.finished = false;
      this.viewport = { width: window.innerWidth, height: window.innerHeight };

      this.handleResize = this.resize.bind(this);
      this.tick = this.tick.bind(this);
    }

    start() {
      this.resize();
      window.addEventListener("resize", this.handleResize, { passive: true });
      this.frameId = window.requestAnimationFrame(this.tick);
    }

    resize() {
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      const requestedDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const pixelLimitedDpr = Math.sqrt(MAX_CANVAS_PIXELS / (width * height));
      this.dpr = Math.max(0.5, Math.min(requestedDpr, pixelLimitedDpr));
      this.viewport = { width, height };

      this.canvas.width = Math.max(1, Math.round(width * this.dpr));
      this.canvas.height = Math.max(1, Math.round(height * this.dpr));
      this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.layout = this.createLayout(width, height);
    }

    createLayout(viewportWidth, viewportHeight) {
      const widths = getHandWidths(viewportWidth);
      const leftWidth = widths.left;
      const rightWidth = widths.right;
      const leftAspect = this.leftField.sourceMap.width / this.leftField.sourceMap.height;
      const rightAspect = this.rightField.sourceMap.width / this.rightField.sourceMap.height;
      const leftHeight = leftWidth / leftAspect;
      const rightHeight = rightWidth / rightAspect;
      const centerY = viewportHeight / 2;
      const verticalReach = viewportWidth * 0.0306;

      const leftFinalY = centerY + verticalReach - leftHeight * LEFT_TIP.y;
      const rightFinalY = centerY - verticalReach * 0.38 - rightHeight * RIGHT_TIP.y;
      const verticalTravel = viewportWidth * 0.014;

      const textAspect = this.nnosMap.width / this.nnosMap.height;
      const textWidth = Math.min(viewportWidth * 0.58, viewportHeight * 0.42 * textAspect);
      const glyphWidth = viewportWidth < 700 ? 4.5 : 8;
      const textColumns = clamp(Math.round(textWidth / glyphWidth), 32, 180);
      const textField = buildAsciiField(this.nnosMap, { seed: NNOS_SEED, columns: textColumns });
      const textHeight = textWidth * (textField.height / textField.width);

      return {
        leftWidth,
        rightWidth,
        leftHeight,
        rightHeight,
        left: {
          startX: -leftWidth - 2,
          finalX: 0,
          startY: leftFinalY + verticalTravel,
          finalY: leftFinalY,
        },
        right: {
          startX: viewportWidth + 2,
          finalX: viewportWidth - rightWidth,
          startY: rightFinalY - verticalTravel,
          finalY: rightFinalY,
        },
        text: {
          x: (viewportWidth - textWidth) / 2,
          y: (viewportHeight - textHeight) / 2,
          width: textWidth,
          height: textHeight,
          field: textField,
        },
      };
    }

    clearToBlack() {
      this.context.fillStyle = "#000000";
      this.context.fillRect(0, 0, this.viewport.width, this.viewport.height);
    }

    drawHands(leftX, rightX, frame, dissolveProgress = 0, leftYOffset = 0, rightYOffset = 0) {
      const layout = this.layout;
      renderAsciiField(this.context, this.leftField, {
        x: leftX,
        y: layout.left.finalY + leftYOffset,
        width: layout.leftWidth,
        height: layout.leftHeight,
        frame,
        dissolveProgress,
      });
      renderAsciiField(this.context, this.rightField, {
        x: rightX,
        y: layout.right.finalY + rightYOffset,
        width: layout.rightWidth,
        height: layout.rightHeight,
        frame,
        dissolveProgress,
      });
    }

    drawNnos(frame, reveal, noise) {
      const text = this.layout.text;
      renderAsciiField(this.context, text.field, {
        x: text.x,
        y: text.y,
        width: text.width,
        height: text.height,
        frame,
        reveal,
        revealSeed: NNOS_SEED,
        noise,
        animateGlyphs: false,
        toneCeiling: NNOS_TONE_CEILING,
      });
    }

    drawLoading(frame) {
      const { width, height } = this.viewport;
      const fontSize = clamp(Math.round(width * 0.012), 10, 20);
      const radius = fontSize * 1.8;
      const segments = 12;
      const head = Math.floor(frame / 2.5) % segments;
      const cx = width / 2;
      const cy = height / 2;
      const context = this.context;

      context.save();
      context.font = `${fontSize}px "Courier New", "Liberation Mono", monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";

      for (let index = 0; index < segments; index += 1) {
        const angle = -Math.PI / 2 + (index / segments) * Math.PI * 2;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;
        const distance = (head - index + segments) % segments;
        const character = distance === 0 ? "@" : distance === 1 ? "#" : distance === 2 ? "+" : ".";
        context.fillStyle =
          distance === 0
            ? "rgb(190, 190, 190)"
            : distance === 1
              ? "rgb(150, 150, 150)"
              : distance === 2
                ? "rgb(110, 110, 110)"
                : "rgb(65, 65, 65)";
        context.fillText(character, x, y);
      }

      context.restore();
    }

    tick(timestamp) {
      if (this.finished) return;

      if (this.lastRenderedAt !== null && timestamp - this.lastRenderedAt < FRAME_INTERVAL - 1) {
        this.frameId = window.requestAnimationFrame(this.tick);
        return;
      }
      this.lastRenderedAt = timestamp;
      if (this.startedAt === null) this.startedAt = timestamp;

      const elapsed = timestamp - this.startedAt;
      const { travel, dissolve, textAppear, textHold, textDissolve, loading } = this.timings;
      const handsGoneAt = travel + dissolve;
      const textAppearEnd = handsGoneAt + textAppear;
      const textHoldEnd = textAppearEnd + textHold;
      const textGoneAt = textHoldEnd + textDissolve;
      const totalDuration = textGoneAt + loading;
      const frame = Math.floor(elapsed / FRAME_INTERVAL);
      const { left, right } = this.layout;

      this.clearToBlack();

      if (elapsed < travel) {
        const progress = easeOutCubic(clamp(elapsed / travel, 0, 1));
        const drift = Math.sin(Math.PI * progress) ** 2;
        const leftX = lerp(left.startX, left.finalX, progress) + Math.sin(timestamp * 0.0021 + 0.35) * 1.4 * drift;
        const rightX = lerp(right.startX, right.finalX, progress) + Math.sin(timestamp * 0.0019 + 1.15) * 1.2 * drift;
        const leftY = lerp(left.startY, left.finalY, progress) - left.finalY + Math.sin(timestamp * 0.0023 + 0.2) * 2.2 * drift;
        const rightY = lerp(right.startY, right.finalY, progress) - right.finalY + Math.sin(timestamp * 0.002 + 1.6) * 1.8 * drift;
        this.drawHands(leftX, rightX, frame, 0, leftY, rightY);
      } else if (elapsed < handsGoneAt) {
        const progress = clamp((elapsed - travel) / dissolve, 0, 1);
        this.drawHands(left.finalX, right.finalX, frame, progress);
      } else if (elapsed < textAppearEnd) {
        const progress = clamp((elapsed - handsGoneAt) / textAppear, 0, 1);
        this.drawNnos(frame, progress, Math.sin(Math.PI * progress) * NNOS_NOISE_STRENGTH);
      } else if (elapsed < textHoldEnd) {
        this.drawNnos(frame, 1, 0);
      } else if (elapsed < textGoneAt) {
        const progress = clamp((elapsed - textHoldEnd) / textDissolve, 0, 1);
        this.drawNnos(frame, 1 - progress, Math.sin(Math.PI * progress) * NNOS_NOISE_STRENGTH);
      } else if (elapsed < totalDuration) {
        this.drawLoading(frame);
      } else {
        this.finish();
        return;
      }

      this.frameId = window.requestAnimationFrame(this.tick);
    }

    finish() {
      if (this.finished) return;
      this.finished = true;
      if (this.frameId !== null) window.cancelAnimationFrame(this.frameId);
      window.removeEventListener("resize", this.handleResize);
      this.onComplete?.();
    }

    cancel() {
      if (this.finished) return;
      this.finished = true;
      if (this.frameId !== null) window.cancelAnimationFrame(this.frameId);
      window.removeEventListener("resize", this.handleResize);
    }
  }

  window.NNOS = window.NNOS || {};
  window.NNOS.IntroAnimation = IntroAnimation;
})();
