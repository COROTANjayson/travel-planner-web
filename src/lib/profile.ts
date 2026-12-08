"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ApiUser, useApi } from "@/lib/api";

const photoSize = 512;

// Shrinks the photo to 512 px and re-encodes it as JPEG: about 100 KB, so it uploads
// quickly on slow networks, and the camera's location metadata is dropped.
async function shrinkPhoto(photo: File) {
  const image = await createImageBitmap(photo).catch(() => {
    throw new Error("Choose a JPEG, PNG, GIF or WebP image.");
  });
  const scale = Math.min(1, photoSize / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the photo.");
  context.fillStyle = "#fff"; // JPEG has no transparency.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("Could not prepare the photo.");
  return blob;
}

/** Saves the signed-in user's name, or uploads (File) / removes (null) their photo. */
export function useUpdateProfile() {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      display_name?: string;
      photo?: File | null;
    }) => {
      if (input.photo === undefined)
        return api<ApiUser>("/api/v1/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ display_name: input.display_name }),
        });
      if (input.photo === null)
        return api<ApiUser>("/api/v1/me/avatar", { method: "DELETE" });
      const form = new FormData();
      form.append("photo", await shrinkPhoto(input.photo), "avatar.jpg");
      return api<ApiUser>("/api/v1/me/avatar", { method: "PUT", body: form });
    },
    onSuccess: (user, input) => {
      if (user) queryClient.setQueryData(["me"], user);
      // The account menu and profile page show the photo; names also appear in trip and invitation data.
      if (input.display_name !== undefined) {
        void queryClient.invalidateQueries({ queryKey: ["trip"] });
        void queryClient.invalidateQueries({ queryKey: ["invitations"] });
      }
    },
  });
}
