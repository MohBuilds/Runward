import { lanePath } from "./mark";

/** Draws the takeover picture and shares it, or downloads it where file sharing is unavailable. */
export async function shareTakeover(place: string, holder: string, colour: string, message: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const c = canvas.getContext("2d")!;
  const family = getComputedStyle(document.querySelector(".rw") ?? document.body).fontFamily;
  c.fillStyle = "#07080a";
  c.fillRect(0, 0, 1080, 1080);

  c.save();
  c.translate(90, 70);
  c.scale(4.4, 4.4);
  c.lineCap = "round";
  c.strokeStyle = "#f4f5f6"; c.lineWidth = 10; c.stroke(new Path2D(lanePath));
  c.strokeStyle = "#07080a"; c.lineWidth = 1.6; c.stroke(new Path2D(lanePath));
  c.fillStyle = colour; c.beginPath(); c.arc(33, 55, 7, 0, 7); c.fill();
  c.restore();

  c.fillStyle = colour;
  c.font = `800 76px ${family}`;
  c.fillText(`${holder} holds`, 96, 500, 890);
  c.fillStyle = "#f4f5f6";
  let size = 150;
  do { c.font = `800 ${size}px ${family}`; size -= 6; } while (c.measureText(place).width > 890 && size > 56);
  c.fillText(place, 96, 660, 890);
  c.fillStyle = "#9aa0a8";
  c.font = `500 44px ${family}`;
  c.fillText("Walk or run further to take it back.", 96, 790, 890);
  c.font = `700 40px ${family}`;
  c.fillStyle = "#f4f5f6";
  c.fillText("Who Runs Here", 96, 980);

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) return "Could not make the picture.";
  const file = new File([blob], "who-runs-here.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text: message }); return ""; }
    catch (error) { if ((error as Error).name === "AbortError") return ""; }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  return "Picture saved. Add it to your chat or status.";
}
