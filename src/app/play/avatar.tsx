"use client";

import { useRef, useState } from "react";
import { api } from "./client";

const changed = "whorunshere:avatar";
export const avatarChanged = changed;

/** A round photo with a ring in the player's colour; their initial until there is one. */
export function Avatar({ src, name, colour, size = 36 }: { src: string | null; name: string; colour?: string; size?: number }) {
  const [broken, setBroken] = useState("");
  return <span className="rw-face" style={{ ["--ring" as string]: colour ?? "#ff7137", width: size, height: size, fontSize: size * .42 }} aria-hidden="true">
    {src && broken !== src
      // eslint-disable-next-line @next/next/no-img-element -- a tiny private image; the optimiser cannot fetch it with the cookie
      ? <img src={src} alt="" onError={() => setBroken(src)}/>
      : (name.trim()[0] ?? "?").toUpperCase()}
  </span>;
}

/** Centre-crop to a 256px square JPEG, so only a few kilobytes leave the phone. */
async function shrink(file: File) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(image.width, image.height), canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
  image.close();
  return canvas.toDataURL("image/jpeg", .82);
}

export async function uploadAvatar(photo: string) {
  await api("/avatar", "PUT", { image: photo });
  dispatchEvent(new Event(changed));
}
export async function deleteAvatar() {
  await api("/avatar", "DELETE", {});
  dispatchEvent(new Event(changed));
}

/** Choose a photo. It is shown at once; the caller decides when to upload it. */
export function PhotoPicker({ value, current = null, name, onPick, hint }: {
  value: string; current?: string | null; name: string; onPick: (photo: string) => void; hint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return <div className="rw-photo">
    <Avatar src={value || current} name={name || "?"} size={64}/>
    <div>
      <button type="button" className="rw-secondary" onClick={() => input.current?.click()}>{value || current ? "Change photo" : "Add your photo"}</button>
      <p className="rw-note">{error || hint || "Optional. Only people in your leagues see it, on the board and the map."}</p>
    </div>
    <input ref={input} type="file" accept="image/*" hidden onChange={async event => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      try { setError(""); onPick(await shrink(file)); }
      catch { setError("That file could not be read. Try a JPEG or PNG."); }
    }}/>
  </div>;
}
