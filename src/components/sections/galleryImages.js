// Photos from the last forum, shown on the amphitheatre screen in the east wing.
export const GALLERY_IMAGES = Array.from({ length: 14 }, (_, i) => `/gallery/photo-${String(i + 1).padStart(2, "0")}.webp`);
