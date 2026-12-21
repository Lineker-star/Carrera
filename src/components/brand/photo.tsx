import Image from "next/image";
import { cn } from "@/lib/utils";

/** Curated photos in /public/images. Decorative: callers pass alt only when the photo carries meaning. */
export const PHOTOS = {
  learner: { src: "/images/learner-smile.jpg", pos: "50% 30%" },
  mentoring: { src: "/images/mentoring.jpg", pos: "55% 40%" },
  friends: { src: "/images/friends-laptop.webp", pos: "50% 30%" },
  studyPair: { src: "/images/study-pair.webp", pos: "60% 40%" },
  tablets: { src: "/images/tablets.webp", pos: "60% 35%" },
  campus: { src: "/images/campus-training.jpg", pos: "50% 50%" },
  classroom: { src: "/images/classroom.jpg", pos: "50% 40%" },
  handsOn: { src: "/images/hands-on-solar.jpg", pos: "50% 45%" },
  learners: { src: "/images/two-learners.jpg", pos: "55% 35%" },
  videoStudy: { src: "/images/video-study.jpg", pos: "40% 50%" },
} as const;
export type PhotoKey = keyof typeof PHOTOS;

const POOL: PhotoKey[] = [
  "studyPair",
  "learners",
  "friends",
  "tablets",
  "videoStudy",
  "handsOn",
  "mentoring",
];

/** Stable pick so the same course keeps the same thumbnail. */
export function photoFor(seed: string): PhotoKey {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return POOL[h % POOL.length]!;
}

export function Photo({
  name,
  alt = "",
  className,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
}: {
  name: PhotoKey;
  alt?: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const p = PHOTOS[name];
  return (
    <Image
      src={p.src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      style={{ objectPosition: p.pos }}
      className={cn("object-cover", className)}
    />
  );
}
