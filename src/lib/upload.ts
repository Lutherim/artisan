const MAX_FILE_SIZE_MB = 20;
const ALLOWED_IMAGE_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/avif",
]);
const ALLOWED_VIDEO_TYPES = new Set([
    "video/mp4",
    "video/webm",
    "video/quicktime",
]);

export async function uploadJobMedia(
    file: File,
): Promise<{ url: string; type: "image" | "video" }> {
    const isImage = ALLOWED_IMAGE_TYPES.has(file.type);
    const isVideo = ALLOWED_VIDEO_TYPES.has(file.type);

    if (!isImage && !isVideo) {
        throw new Error(
            "Choose a JPG, PNG, WEBP, AVIF, MP4, WEBM or MOV file.",
        );
    }

    if (file.size === 0) {
        throw new Error("The selected file is empty.");
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        throw new Error(
            `File is too large. Maximum size is ${MAX_FILE_SIZE_MB}MB.`,
        );
    }

    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
        throw new Error(
            "Image uploads are not configured yet. Please contact SkillFinder support.",
        );
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", uploadPreset);
    formData.append("folder", "skillfinder");

    let response: Response;
    try {
        response = await fetch(
            `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
            {
                method: "POST",
                body: formData,
                signal: AbortSignal.timeout(120_000),
            },
        );
    } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
            throw new Error("The upload took too long. Please try again.");
        }
        throw new Error("Could not reach the image service. Check your connection and retry.");
    }

    const data = (await response.json().catch(() => null)) as
        | {
              secure_url?: string;
              resource_type?: string;
              error?: { message?: string };
          }
        | null;

    if (!response.ok || !data?.secure_url) {
        throw new Error(
            data?.error?.message || "Upload failed. Please try again.",
        );
    }

    return {
        url: data.secure_url,
        type: data.resource_type === "video" ? "video" : "image",
    };
}
