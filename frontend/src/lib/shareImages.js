import { formatScore } from "./scoring";
import { LEAGUE_NAME } from "./constants";

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function buildLeaderboardImage(rows, lastCompletedGame) {
  const columns = [
    { key: "position", label: "#", width: 80 },
    { key: "username", label: "Name", width: 320 },
    { key: "score", label: "Score", width: 250 },
    { key: "freeHitsRemaining", label: "FH", width: 120 },
    { key: "impactRemaining", label: "IMP", width: 120 },
    { key: "leavesRemaining", label: "L", width: 120 },
  ];

  const width = 1080;
  const topPadding = 230;
  const rowHeight = 56;
  const tableHeaderHeight = 56;
  const bottomPadding = 50;
  const height =
    topPadding + tableHeaderHeight + rows.length * rowHeight + bottomPadding;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.max(height, 420);
  const ctx = canvas.getContext("2d");

  const bgGradient = ctx.createLinearGradient(0, 0, width, canvas.height);
  bgGradient.addColorStop(0, "#f8fbff");
  bgGradient.addColorStop(1, "#eef4ff");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, canvas.height);

  ctx.fillStyle = "#1e3a8a";
  ctx.font = "bold 54px Arial";
  ctx.fillText(LEAGUE_NAME, 56, 86);

  ctx.fillStyle = "#2563eb";
  ctx.font = "bold 36px Arial";
  ctx.fillText("Leaderboard Snapshot after Match " + lastCompletedGame, 56, 132);

  ctx.fillStyle = "#64748b";
  ctx.font = "24px Arial";
  const generatedOn = new Date().toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  });
  ctx.fillText(`Generated on ${generatedOn} (IST)`, 56, 170);

  const tableX = 56;
  const tableY = 198;
  const tableWidth = columns.reduce((sum, col) => sum + col.width, 0);

  ctx.fillStyle = "#ffffff";
  drawRoundedRect(
    ctx,
    tableX,
    tableY - 2,
    tableWidth,
    tableHeaderHeight + rows.length * rowHeight + 4,
    18
  );
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.stroke();

  ctx.fillStyle = "#dbeafe";
  drawRoundedRect(ctx, tableX, tableY, tableWidth, tableHeaderHeight, 14);
  ctx.fill();

  let currentX = tableX;
  ctx.fillStyle = "#1e40af";
  ctx.font = "bold 24px Arial";
  columns.forEach((col) => {
    ctx.fillText(col.label, currentX + 16, tableY + 36);
    currentX += col.width;
  });

  rows.forEach((row, index) => {
    const y = tableY + tableHeaderHeight + index * rowHeight;
    const isEven = index % 2 === 0;
    ctx.fillStyle = row.isAdmin ? "#fef9c3" : isEven ? "#ffffff" : "#f8fafc";
    ctx.fillRect(tableX + 1, y, tableWidth - 2, rowHeight);

    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(tableX, y);
    ctx.lineTo(tableX + tableWidth, y);
    ctx.stroke();

    const values = [
      row.position,
      row.username || "-",
      row.hasScore ? formatScore(row.score) : "-",
      row.freeHitsRemaining,
      row.impactRemaining,
      row.leavesRemaining,
    ];

    let cellX = tableX;
    ctx.fillStyle = "#0f172a";
    ctx.font = "22px Arial";
    values.forEach((value, valueIndex) => {
      const text = String(value ?? "-");
      const limit = valueIndex === 1 ? 20 : valueIndex === 2 ? 12 : 8;
      const trimmed =
        text.length > limit ? `${text.slice(0, Math.max(limit - 1, 1))}...` : text;
      if (valueIndex === 0 && row.hasScore && Number(value) <= 3) {
        const medal = Number(value) === 1 ? "🥇" : Number(value) === 2 ? "🥈" : "🥉";
        ctx.fillText(medal, cellX + 12, y + 36);
        ctx.fillText(trimmed, cellX + 44, y + 36);
      } else {
        ctx.fillText(trimmed, cellX + 16, y + 36);
      }
      cellX += columns[valueIndex].width;
    });
  });

  ctx.fillStyle = "#64748b";
  ctx.font = "18px Arial";
  ctx.fillText("prediction-league", 56, canvas.height - 18);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export async function buildPredictionsImage(predictions, gameLabel) {
  const hexToRgb = (hex) => {
    if (!hex) return null;
    const clean = hex.replace("#", "");
    if (clean.length !== 6) return null;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return { r, g, b };
  };

  const blend = (c1, c2, amount) => {
    const mix = (a, b) => Math.round(a + (b - a) * amount);
    return {
      r: mix(c1.r, c2.r),
      g: mix(c1.g, c2.g),
      b: mix(c1.b, c2.b),
    };
  };

  const toFill = (rgb) => `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;

  const isLight = (rgb) => {
    const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    return luminance > 0.6;
  };

  const width = 1080;
  const rowHeight = 56;
  const tableHeaderHeight = 56;
  const top = 240;
  const bottom = 50;
  const height = Math.max(top + tableHeaderHeight + predictions.length * rowHeight + bottom, 360);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#1e40af";
  ctx.font = "bold 52px Arial";
  ctx.fillText("Past Game Predictions", 56, 82);

  ctx.fillStyle = "#2563eb";
  ctx.font = "bold 34px Arial";
  ctx.fillText(gameLabel || "Game", 56, 130);

  ctx.fillStyle = "#64748b";
  ctx.font = "24px Arial";
  const istDate = new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  ctx.fillText(`Generated on ${istDate} IST`, 56, 172);

  const pickedAt = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  });

  const tableX = 0;
  const tableY = 206;
  const columns = [
    { label: "Name", width: 300 },
    { label: "Team", width: 310 },
    { label: "Prediction", width: 200 },
    { label: "Picked (IST)", width: 270 },
  ];
  const tableWidth = width;

  ctx.fillStyle = "#dbeafe";
  ctx.fillRect(tableX, tableY, tableWidth, tableHeaderHeight);

  const tableHeight = tableHeaderHeight + predictions.length * rowHeight;
  ctx.fillStyle = "#bfdbfe";
  ctx.fillRect(tableX, tableY, tableWidth, 1);
  ctx.fillRect(tableX, tableY + tableHeight - 1, tableWidth, 1);
  ctx.fillRect(tableX, tableY, 1, tableHeight);
  ctx.fillRect(tableX + tableWidth - 1, tableY, 1, tableHeight);

  let x = tableX;
  ctx.fillStyle = "#1e3a8a";
  ctx.font = "bold 24px Arial";
  columns.forEach((c) => {
    ctx.fillText(c.label, x + 16, tableY + 35);
    x += c.width;
  });

  predictions.forEach((p, index) => {
    const y = tableY + tableHeaderHeight + index * rowHeight;
    const currentTeam = p.prediction?.predictedTeam?.fullName || "";
    const previousTeam =
      index > 0 ? predictions[index - 1]?.prediction?.predictedTeam?.fullName || "" : "";
    const hasTeamBreak = index > 0 && currentTeam !== previousTeam;
    const baseRgb = hexToRgb(p.prediction?.predictedTeam?.colorCode) || {
      r: 45,
      g: 55,
      b: 72,
    };
    const rowRgb = index % 2 === 0 ? baseRgb : blend(baseRgb, { r: 255, g: 255, b: 255 }, 0.12);
    ctx.fillStyle = toFill(rowRgb);
    ctx.fillRect(tableX, y, tableWidth, rowHeight);
    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(tableX, y);
    ctx.lineTo(tableX + tableWidth, y);
    ctx.stroke();
    if (hasTeamBreak) {
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tableX, y);
      ctx.lineTo(tableX + tableWidth, y);
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    const vals = [
      p.username || "-",
      p.prediction?.predictedTeam?.fullName || "-",
      `${p.prediction?.confidence || "-"}${p.prediction?.isImpact ? " - IMP" : ""}`,
      p.prediction?.predictionTime ? pickedAt.format(new Date(p.prediction.predictionTime)) : "-",
    ];

    let cx = tableX;
    ctx.fillStyle = isLight(rowRgb) ? "#0f172a" : "#ffffff";
    ctx.font = "22px Arial";
    vals.forEach((v, i) => {
      const txt = String(v);
      const limit = i === 0 ? 22 : 20;
      const trimmed = txt.length > limit ? `${txt.slice(0, limit - 1)}...` : txt;
      ctx.fillText(trimmed, cx + 16, y + 36);
      cx += columns[i].width;
    });
  });

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export const SHARE_MESSAGES = {
  copied: "Picture copied. Paste it into WhatsApp.",
  saved: "Picture saved. Attach it in WhatsApp.",
};

// Phones get the share sheet, computers get the picture on the clipboard. Saves a file if neither works.
// Resolves to "shared", "copied" or "saved".
export async function shareImage(blob, filename, text) {
  const file = new File([blob], filename, { type: "image/png" });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ title: text, text, files: [file] });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error.name !== "AbortError") throw error;
    }
    return "shared";
  }
  try {
    await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    downloadBlob(blob, filename);
    return "saved";
  }
}
