import { publicEnv } from "./env";

export const MAX_POST_PHOTOS = 4;
/** Same ceiling as the `post-media` bucket. Phones shrink photos well below it before sending. */
export const MAX_POST_PHOTO_BYTES = 800 * 1024;
export const MAX_PHOTO_EDGE = 1600;

export type PostPhoto = {
  path: string;
  alt: string;
  width: number;
  height: number;
};

/** Public URL of a photo stored in the `post-media` bucket. */
export function postPhotoUrl(path: string): string {
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/post-media/${path}`;
}

/** Scales a size down so its longest edge is at most `max`; never enlarges. */
export function fitWithin(width: number, height: number, max: number) {
  const k = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * k)),
    height: Math.max(1, Math.round(height * k)),
  };
}
