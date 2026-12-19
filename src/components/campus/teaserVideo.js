// One shared <video> for the teaser: the 3D amphitheatre screen shows it,
// the Teaser section's buttons control it.
let video = null;

export function getTeaserVideo(src) {
  if (!video) {
    video = document.createElement("video");
    video.src = src;
    video.muted = true; // browsers only autoplay muted video; the visitor can turn sound on
    video.loop = true;
    video.playsInline = true;
    video.preload = "metadata"; // the file itself is fetched when it starts playing
  }
  return video;
}
