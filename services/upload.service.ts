import axios from "axios";
import { ApiError, http } from "@/lib/http";

// Files go straight from the browser to Wasabi, the way Keyed uploads homework:
//   1. ask keyed-backend to sign the upload (/api/arrivee/uploads/sign/)
//   2. PUT the file to the signed URL
//   3. save the returned key on the campus or person; the server checks it's really there

export type UploadKind = "campus_logo" | "staff_photo" | "fee_policy" | "brand_image" | "visitor_photo" | "visitor_id";
export type Uploaded = { key: string; url: string };

type Signed = { key: string; content_type: string; upload_url: string; view_url: string };

/** signUrl: who signs it. The admin's set-up uses uploads/sign/; reception signs visitor photos at reception/upload/. */
export async function uploadFile(kind: UploadKind, file: File, onProgress?: (percent: number) => void, signUrl = "/arrivee/uploads/sign/"): Promise<Uploaded> {
  const contentType = file.type || "application/octet-stream";
  const { data: signed } = await http.post<Signed>(signUrl, {
    kind, filename: file.name, content_type: contentType, size: file.size,
  });

  try {
    // Plain axios, not `http`: this goes to Wasabi, not our API, and must carry no cookies.
    // The Content-Type must match what was signed, byte for byte.
    await axios.put(signed.upload_url, file, {
      headers: { "Content-Type": signed.content_type },
      onUploadProgress: (event) => event.total && onProgress?.(Math.round((event.loaded / event.total) * 100)),
    });
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    throw new ApiError(
      status === 403 ? "The upload link expired. Try again."
        // The browser hides why a cross-origin request failed; a missing CORS rule on the bucket is the usual cause
        : status === undefined ? "The file storage refused the upload. Check your connection, or ask support to allow this site on the bucket."
        : `The upload failed (${status}). Try again.`,
      status ?? 0,
    );
  }
  return { key: signed.key, url: signed.view_url };
}
