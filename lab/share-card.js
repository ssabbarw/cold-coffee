/* Story card for the OFFSCRIPT Lab. Draws a 1080×1920 JPEG on the page,
   keeps a chosen gallery photo on the device, and shares or downloads it. */
(function () {
  const W = 1080;
  const H = 1920;
  const MARGIN = 64;
  const PHOTO_X = MARGIN;
  const PHOTO_Y = MARGIN;
  const PHOTO_W = W - MARGIN * 2;
  const PHOTO_H = 950;
  const PHOTO_BOTTOM = PHOTO_Y + PHOTO_H;

  const style = document.createElement("style");
  style.textContent = `
    .story { margin-top: 22px; }
    .story.story-inline { margin-top: 14px; }
    .story-frame[hidden] { display: none; }
    .story-label {
      font-family: "JetBrains Mono", monospace; font-size: 11px; font-weight: 600;
      letter-spacing: 0.16em; text-transform: uppercase; color: #e8c39a; margin-bottom: 12px;
    }
    .story-frame {
      width: min(100%, 250px); aspect-ratio: 9 / 16; margin: 0 auto 14px;
      border-radius: 22px; overflow: hidden;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
      background: #140b07;
    }
    .story-frame canvas { width: 100%; height: 100%; display: block; }
    .story-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .story-btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 48px; padding: 12px 18px; border-radius: 999px; cursor: pointer;
      background: linear-gradient(140deg, #f3dcc0, #e8c39a); color: #140b07;
      font-weight: 800; font-size: 14px; border: 0;
    }
    .story-btn.ghost { background: transparent; color: #e8c39a; border: 1px solid rgba(232, 195, 154, 0.45); }
    .story-btn:disabled { opacity: 0.6; }
    .story-btn[hidden] { display: none; }
    .story-note { margin-top: 10px; color: rgba(251, 244, 236, 0.62); font-size: 12px; font-weight: 600; }
    .story-file { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  `;
  document.head.appendChild(style);

  function rounded(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrap(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    words.forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function drawCoverIn(ctx, img, x, y, w, h, blurPx) {
    const pad = blurPx ? blurPx * 3 : 0;
    const scale = Math.max((w + pad * 2) / img.width, (h + pad * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    if (blurPx > 0) ctx.filter = `blur(${blurPx}px)`;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.filter = "none";
  }

  function loadImage(url, cors) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (cors) img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image"));
      img.src = url;
    });
  }

  function paintBackdrop(ctx, image, tone) {
    const tones = {
      Classic: ["#2a160e", "#6b3a1f", "#e8c39a"],
      Chocolate: ["#160c09", "#4a2614", "#b98768"],
      Caramel: ["#241208", "#8a4b22", "#f2d09b"],
      Vanilla: ["#24180f", "#8a6240", "#f4dfc4"],
      Default: ["#140b07", "#6b3a1f", "#e8c39a"]
    };
    const [deep, mid, light] = tones[tone] || tones.Default;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#1d110a");
    bg.addColorStop(0.55, deep);
    bg.addColorStop(1, "#0c0705");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    rounded(ctx, PHOTO_X, PHOTO_Y, PHOTO_W, PHOTO_H, 40);
    ctx.clip();
    if (image) {
      drawCoverIn(ctx, image, PHOTO_X, PHOTO_Y, PHOTO_W, PHOTO_H, 0);
      ctx.fillStyle = "rgba(12,7,5,0.08)";
      ctx.fillRect(PHOTO_X, PHOTO_Y, PHOTO_W, PHOTO_H);
    } else {
      const panel = ctx.createLinearGradient(PHOTO_X, PHOTO_Y, PHOTO_X + PHOTO_W, PHOTO_BOTTOM);
      panel.addColorStop(0, light);
      panel.addColorStop(0.45, mid);
      panel.addColorStop(1, deep);
      ctx.fillStyle = panel;
      ctx.fillRect(PHOTO_X, PHOTO_Y, PHOTO_W, PHOTO_H);
      const glow = ctx.createRadialGradient(PHOTO_X + PHOTO_W * 0.72, PHOTO_Y + PHOTO_H * 0.3, 40, PHOTO_X + PHOTO_W * 0.72, PHOTO_Y + PHOTO_H * 0.3, 640);
      glow.addColorStop(0, light);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = glow;
      ctx.fillRect(PHOTO_X, PHOTO_Y, PHOTO_W, PHOTO_H);
      ctx.globalAlpha = 1;
    }
    const topScrim = ctx.createLinearGradient(0, PHOTO_Y, 0, PHOTO_Y + 420);
    topScrim.addColorStop(0, "rgba(12,7,5,0.78)");
    topScrim.addColorStop(0.55, "rgba(12,7,5,0.34)");
    topScrim.addColorStop(1, "rgba(12,7,5,0)");
    ctx.fillStyle = topScrim;
    ctx.fillRect(PHOTO_X, PHOTO_Y, PHOTO_W, 420);

    const cornerScrim = ctx.createRadialGradient(
      PHOTO_X + PHOTO_W - 60, PHOTO_Y + 90, 40,
      PHOTO_X + PHOTO_W - 60, PHOTO_Y + 90, 440
    );
    cornerScrim.addColorStop(0, "rgba(12,7,5,0.72)");
    cornerScrim.addColorStop(0.55, "rgba(12,7,5,0.36)");
    cornerScrim.addColorStop(1, "rgba(12,7,5,0)");
    ctx.fillStyle = cornerScrim;
    ctx.fillRect(PHOTO_X, PHOTO_Y, PHOTO_W, PHOTO_H);

    const bottomScrim = ctx.createLinearGradient(0, PHOTO_BOTTOM - 520, 0, PHOTO_BOTTOM);
    bottomScrim.addColorStop(0, "rgba(12,7,5,0)");
    bottomScrim.addColorStop(0.62, "rgba(12,7,5,0.42)");
    bottomScrim.addColorStop(1, "rgba(12,7,5,0.68)");
    ctx.fillStyle = bottomScrim;
    ctx.fillRect(PHOTO_X, PHOTO_BOTTOM - 520, PHOTO_W, 520);
    ctx.restore();

    rounded(ctx, PHOTO_X, PHOTO_Y, PHOTO_W, PHOTO_H, 40);
    ctx.strokeStyle = "rgba(255,244,236,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function paintInstaIcon(ctx, x, y, size, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = size * 0.1;
    const inset = ctx.lineWidth / 2;
    rounded(ctx, x + inset, y + inset, size - inset * 2, size - inset * 2, size * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + size * 0.74, y + size * 0.26, size * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function paintTopRight(ctx, logo) {
    const right = PHOTO_X + PHOTO_W - 36;
    const top = PHOTO_Y + 34;
    const logoSize = 104;
    const logoX = right - logoSize;
    const logoY = top + 42;
    ctx.save();
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(251,244,236,0.94)";
    ctx.font = '600 23px "JetBrains Mono", ui-monospace, monospace';
    ctx.shadowColor = "rgba(10,5,3,0.55)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "4px";
    ctx.fillText("POWERED BY", right, top);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    if (logo) {
      ctx.save();
      rounded(ctx, logoX, logoY, logoSize, logoSize, 24);
      ctx.clip();
      ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);
      ctx.restore();
    }
    ctx.fillStyle = "rgba(251,244,236,0.95)";
    ctx.font = '600 23px "JetBrains Mono", ui-monospace, monospace';
    ctx.shadowColor = "rgba(10,5,3,0.6)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0.5px";
    const handle = "@go_offscript.business";
    const handleY = logoY + logoSize + 14;
    ctx.fillText(handle, right, handleY);
    const iconSize = 24;
    paintInstaIcon(ctx, right - ctx.measureText(handle).width - iconSize - 10, handleY + 0.5, iconSize, ctx.fillStyle);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    ctx.restore();
  }

  function paintHeading(ctx, story) {
    const text = String(story.kicker || "").trim();
    if (!text) return;
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = 'italic 400 92px "Instrument Serif", Georgia, serif';
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    const lines = wrap(ctx, text, 620);
    const lineH = 104;
    const blockH = lines.length * lineH;
    let y = PHOTO_BOTTOM - 46 - blockH;
    ctx.fillStyle = "#fbf4ec";
    ctx.shadowColor = "rgba(10,5,3,0.45)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    lines.forEach((line) => {
      ctx.fillText(line, PHOTO_X + 44, y);
      y += lineH;
    });
    ctx.restore();
  }

  function paintCopy(ctx, story) {
    const maxW = W - MARGIN * 2;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

    let titleSize = 112;
    let titleLines = [];
    const fitTitle = () => {
      ctx.font = `400 ${titleSize}px "Instrument Serif", Georgia, serif`;
      titleLines = wrap(ctx, story.title, maxW);
    };
    fitTitle();
    while (titleSize > 64 && (titleLines.length > 2 || titleLines.some((line) => ctx.measureText(line).width > maxW))) {
      titleSize -= 4;
      fitTitle();
    }
    const titleH = titleLines.length * (titleSize + 10);

    ctx.font = "500 40px Manrope, sans-serif";
    let bodyLines = wrap(ctx, story.body, maxW).slice(0, 5);
    if (wrap(ctx, story.body, maxW).length > 5) {
      bodyLines[4] = bodyLines[4].replace(/\s+\S+$/, "") + "…";
    }
    const bodyLineH = 58;
    const bodyH = bodyLines.length * bodyLineH;

    ctx.font = "800 30px Manrope, sans-serif";
    const foot = String(story.foot || "").toUpperCase();
    let footSize = 30;
    while (ctx.measureText(foot).width > maxW - 64 && footSize > 18) {
      footSize -= 2;
      ctx.font = `800 ${footSize}px Manrope, sans-serif`;
    }
    const pillW = Math.min(maxW, ctx.measureText(foot).width + 56);
    const pillH = 72;

    const gapAfterTitle = 34;
    const gapAfterBody = 46;
    const blockH = titleH + gapAfterTitle + bodyH + gapAfterBody + pillH;

    const belowTop = PHOTO_BOTTOM + 48;
    const belowBottom = H - 72;
    const availH = Math.max(0, belowBottom - belowTop);
    let y = belowTop + Math.max(0, (availH - blockH) / 2);

    ctx.fillStyle = "#e8c39a";
    ctx.font = `400 ${titleSize}px "Instrument Serif", Georgia, serif`;
    titleLines.forEach((line) => {
      ctx.fillText(line, MARGIN, y);
      y += titleSize + 10;
    });

    y += gapAfterTitle;
    ctx.font = "500 40px Manrope, sans-serif";
    ctx.fillStyle = "rgba(251,244,236,0.82)";
    bodyLines.forEach((line) => {
      ctx.fillText(line, MARGIN, y);
      y += bodyLineH;
    });

    y += gapAfterBody;
    const pillY = y;
    rounded(ctx, MARGIN, pillY, pillW, pillH, 36);
    ctx.fillStyle = "rgba(139,227,196,0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(139,227,196,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#8be3c4";
    ctx.font = `800 ${footSize}px Manrope, sans-serif`;
    ctx.fillText(foot, MARGIN + 28, pillY + (pillH - footSize) / 2 - 2);

    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }

  window.createShareCard = function (container, options) {
    const opts = options || {};
    const onToast = opts.onToast || function () {};
    const showPreview = opts.showPreview !== false;
    const shareLabel = opts.shareLabel || "Share card";
    const onImageChange = opts.onImageChange || function () {};
    container.innerHTML = `
      <div class="story${showPreview ? "" : " story-inline"}">
        ${showPreview ? '<p class="story-label">Instagram story</p>' : ""}
        <div class="story-frame"${showPreview ? "" : " hidden"}><canvas width="${W}" height="${H}" aria-label="Story card preview"></canvas></div>
        <div class="story-actions">
          <button class="story-btn" type="button" data-share>${shareLabel}</button>
          <label class="story-btn ghost">Change background
            <input class="story-file" type="file" accept="image/*" data-file />
          </label>
          <button class="story-btn ghost" type="button" data-clear hidden>Use original</button>
        </div>
        <p class="story-note">Your photo stays on this phone.</p>
      </div>`;

    const canvas = container.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const shareBtn = container.querySelector("[data-share]");
    const fileInput = container.querySelector("[data-file]");
    const clearBtn = container.querySelector("[data-clear]");
    let story = { kicker: "", title: "", body: "", foot: "", tone: "Default" };
    let logo = null;
    let defaultUrl = "";
    let defaultImage = null;
    let userUrl = "";
    let userImage = null;
    let fontsReady = null;

    const ensureFonts = () => {
      if (!fontsReady) {
        fontsReady = document.fonts
          ? Promise.all([
              document.fonts.load('italic 400 92px "Instrument Serif"'),
              document.fonts.load('400 112px "Instrument Serif"'),
              document.fonts.load("500 40px Manrope"),
              document.fonts.load("800 30px Manrope"),
              document.fonts.load('600 23px "JetBrains Mono"'),
            ]).then(() => {})
          : Promise.resolve();
      }
      return fontsReady.catch(() => {});
    };

    const draw = () => {
      const photo = userImage || defaultImage;
      paintBackdrop(ctx, photo, story.tone);
      paintTopRight(ctx, logo);
      paintHeading(ctx, story);
      paintCopy(ctx, story);
    };

    const set = (next) => {
      story = next || story;
      const url = story.imageUrl || "";
      if (url !== defaultUrl) {
        defaultUrl = url;
        defaultImage = null;
        if (url) {
          loadImage(url, true).then((img) => {
            if (defaultUrl === url) {
              defaultImage = img;
              draw();
            }
          }).catch(() => {});
        }
      }
      ensureFonts().then(draw);
    };

    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (!file) return;
      const url = URL.createObjectURL(file);
      loadImage(url, false).then((img) => {
        if (userUrl) URL.revokeObjectURL(userUrl);
        userUrl = url;
        userImage = img;
        clearBtn.hidden = false;
        onImageChange(url);
        draw();
      }).catch(() => {
        URL.revokeObjectURL(url);
        onToast("That photo couldn't be used. Try another.");
      });
    });

    clearBtn.addEventListener("click", () => {
      if (userUrl) URL.revokeObjectURL(userUrl);
      userUrl = "";
      userImage = null;
      clearBtn.hidden = true;
      onImageChange("");
      draw();
    });

    const blobFromCanvas = () => new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("blob"))), "image/jpeg", 0.92);
    });

    shareBtn.addEventListener("click", async () => {
      shareBtn.disabled = true;
      try {
        await ensureFonts();
        draw();
        let blob;
        try {
          blob = await blobFromCanvas();
        } catch {
          const saved = defaultImage;
          defaultImage = null;
          draw();
          blob = await blobFromCanvas();
          defaultImage = saved;
          draw();
        }
        const file = new File([blob], "offscript-story.jpg", { type: "image/jpeg" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: "Go OFFSCRIPT" });
        } else {
          const href = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = href;
          link.download = "offscript-story.jpg";
          link.click();
          URL.revokeObjectURL(href);
          onToast("Card saved. Share it from your photos.");
        }
      } catch (error) {
        if (!error || error.name !== "AbortError") onToast("Couldn't share the card.");
      } finally {
        shareBtn.disabled = false;
      }
    });

    loadImage(opts.logoUrl, false).then((img) => {
      logo = img;
      draw();
    }).catch(() => {});
    ensureFonts();

    return { set };
  };
})();
