/* Story card for the OFFSCRIPT Lab. Draws a 1080×1920 JPEG on the page,
   keeps a chosen gallery photo on the device, and shares or downloads it. */
(function () {
  const W = 1080;
  const H = 1920;
  const PAD = 84;

  const style = document.createElement("style");
  style.textContent = `
    .story { margin-top: 22px; }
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
    .story-blur { margin-top: 14px; }
    .story-blur[hidden] { display: none; }
    .story-blur span { display: flex; justify-content: space-between; align-items: baseline; font-size: 13px; font-weight: 800; margin-bottom: 8px; }
    .story-blur small { color: #e8c39a; font: 600 10px "JetBrains Mono", monospace; letter-spacing: 0.08em; text-transform: uppercase; }
    .story-blur input { width: 100%; accent-color: #e8c39a; }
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

  function drawCover(ctx, img, blurPx) {
    const pad = blurPx * 3;
    const scale = Math.max((W + pad * 2) / img.width, (H + pad * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    if (blurPx > 0) ctx.filter = `blur(${blurPx}px)`;
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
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

  function paintBackdrop(ctx, image, tone, blurPx) {
    const tones = {
      Classic: ["#2a160e", "#6b3a1f", "#e8c39a"],
      Chocolate: ["#160c09", "#4a2614", "#b98768"],
      Caramel: ["#241208", "#8a4b22", "#f2d09b"],
      Vanilla: ["#24180f", "#8a6240", "#f4dfc4"],
      Default: ["#140b07", "#6b3a1f", "#e8c39a"]
    };
    const [deep, mid, light] = tones[tone] || tones.Default;
    const wash = ctx.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, deep);
    wash.addColorStop(0.55, mid);
    wash.addColorStop(1, "#0c0705");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.7, H * 0.32, 40, W * 0.7, H * 0.32, 640);
    glow.addColorStop(0, light);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    if (!image) return;
    ctx.save();
    drawCover(ctx, image, blurPx);
    ctx.restore();
    if (blurPx > 0) {
      ctx.fillStyle = `rgba(0,0,0,${0.16 + blurPx / 80})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function paintWash(ctx, hasPhoto) {
    const top = ctx.createLinearGradient(0, 0, 0, H * 0.34);
    top.addColorStop(0, hasPhoto ? "rgba(12,7,5,0.55)" : "rgba(12,7,5,0.2)");
    top.addColorStop(1, "rgba(12,7,5,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, H * 0.34);
    const bottom = ctx.createLinearGradient(0, H * 0.38, 0, H);
    bottom.addColorStop(0, "rgba(12,7,5,0)");
    bottom.addColorStop(0.42, hasPhoto ? "rgba(12,7,5,0.72)" : "rgba(12,7,5,0.35)");
    bottom.addColorStop(1, "rgba(12,7,5,0.94)");
    ctx.fillStyle = bottom;
    ctx.fillRect(0, H * 0.38, W, H * 0.62);
  }

  function paintLogo(ctx, logo) {
    if (!logo) return;
    const size = 156;
    const x = W - PAD - size;
    const y = 210;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    rounded(ctx, x, y, size, size, 36);
    ctx.fillStyle = "#5b2db5";
    ctx.fill();
    ctx.restore();
    ctx.save();
    rounded(ctx, x, y, size, size, 36);
    ctx.clip();
    ctx.drawImage(logo, x, y, size, size);
    ctx.restore();
    ctx.save();
    rounded(ctx, x, y, size, size, 36);
    ctx.strokeStyle = "rgba(243,220,192,0.9)";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  function paintCopy(ctx, story) {
    const maxW = W - PAD * 2;
    const bottom = H - 250;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

    ctx.font = "800 30px Manrope, sans-serif";
    const foot = String(story.foot || "").toUpperCase();
    let footSize = 30;
    while (ctx.measureText(foot).width > maxW - 64 && footSize > 20) {
      footSize -= 2;
      ctx.font = `800 ${footSize}px Manrope, sans-serif`;
    }
    const pillW = Math.min(maxW, ctx.measureText(foot).width + 56);
    const pillH = 68;
    const pillY = bottom - pillH;
    rounded(ctx, PAD, pillY, pillW, pillH, 34);
    ctx.fillStyle = "rgba(139,227,196,0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(139,227,196,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#8be3c4";
    ctx.fillText(foot, PAD + 28, pillY + (pillH - footSize) / 2 - 2);

    ctx.font = "500 36px Manrope, sans-serif";
    let bodyLines = wrap(ctx, story.body, maxW).slice(0, 5);
    if (wrap(ctx, story.body, maxW).length > 5) {
      bodyLines[4] = bodyLines[4].replace(/\s+\S+$/, "") + "…";
    }
    const bodyH = bodyLines.length * 50;
    let y = pillY - 36 - bodyH;
    ctx.fillStyle = "rgba(251,244,236,0.9)";
    bodyLines.forEach((line) => {
      ctx.fillText(line, PAD, y);
      y += 50;
    });

    let titleSize = 108;
    let titleLines = [];
    const fitTitle = () => {
      ctx.font = `400 ${titleSize}px "Instrument Serif", Georgia, serif`;
      titleLines = wrap(ctx, story.title, maxW);
    };
    fitTitle();
    while (titleSize > 64 && (titleLines.length > 3 || titleLines.some((line) => ctx.measureText(line).width > maxW))) {
      titleSize -= 4;
      fitTitle();
    }
    const titleH = titleLines.length * (titleSize + 8);
    y = pillY - 36 - bodyH - 28 - titleH;
    ctx.fillStyle = "#fbf4ec";
    titleLines.forEach((line) => {
      ctx.fillText(line, PAD, y);
      y += titleSize + 8;
    });

    y = pillY - 36 - bodyH - 28 - titleH - 56;
    ctx.fillStyle = "#e8c39a";
    ctx.font = '600 26px "JetBrains Mono", ui-monospace, monospace';
    if ("letterSpacing" in ctx) ctx.letterSpacing = "5px";
    ctx.fillText(String(story.kicker || "").toUpperCase(), PAD, y);
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }

  window.createShareCard = function (container, options) {
    const opts = options || {};
    const onToast = opts.onToast || function () {};
    container.innerHTML = `
      <div class="story">
        <p class="story-label">Instagram story</p>
        <div class="story-frame"><canvas width="${W}" height="${H}" aria-label="Story card preview"></canvas></div>
        <div class="story-actions">
          <button class="story-btn" type="button" data-share>Share card</button>
          <label class="story-btn ghost">Change background
            <input class="story-file" type="file" accept="image/*" data-file />
          </label>
          <button class="story-btn ghost" type="button" data-clear hidden>Use original</button>
        </div>
        <label class="story-blur" data-blur-wrap hidden>
          <span>Black blur <small data-blur-value>Soft</small></span>
          <input type="range" min="0" max="28" value="12" data-blur aria-label="Black blur" />
        </label>
        <p class="story-note">Your photo stays on this phone.</p>
      </div>`;

    const canvas = container.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const shareBtn = container.querySelector("[data-share]");
    const fileInput = container.querySelector("[data-file]");
    const clearBtn = container.querySelector("[data-clear]");
    const blurWrap = container.querySelector("[data-blur-wrap]");
    const blurInput = container.querySelector("[data-blur]");
    const blurValue = container.querySelector("[data-blur-value]");

    let story = { kicker: "", title: "", body: "", foot: "", tone: "Default" };
    let logo = null;
    let defaultUrl = "";
    let defaultImage = null;
    let userUrl = "";
    let userImage = null;
    let fontsReady = null;
    let blurAmount = 12;

    const blurLabel = (amount) => {
      if (amount <= 0) return "Off";
      if (amount < 14) return "Soft";
      if (amount < 22) return "Medium";
      return "Strong";
    };

    const syncBlur = () => {
      const on = Boolean(userImage);
      blurWrap.hidden = !on;
      blurValue.textContent = blurLabel(on ? blurAmount : 0);
    };

    const ensureFonts = () => {
      if (!fontsReady) {
        fontsReady = document.fonts
          ? document.fonts.load('400 108px "Instrument Serif"').then(() => document.fonts.load("500 36px Manrope"))
          : Promise.resolve();
      }
      return fontsReady.catch(() => {});
    };

    const draw = () => {
      const photo = userImage || defaultImage;
      const blur = userImage ? blurAmount : 0;
      paintBackdrop(ctx, photo, story.tone, blur);
      paintWash(ctx, Boolean(photo));
      paintCopy(ctx, story);
      paintLogo(ctx, logo);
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
        syncBlur();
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
      syncBlur();
      draw();
    });

    blurInput.addEventListener("input", () => {
      blurAmount = Number(blurInput.value);
      syncBlur();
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
