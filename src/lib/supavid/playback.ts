/** Only one gallery video plays at a time: starting one pauses whichever was playing before. */
let current: HTMLVideoElement | null = null;

export function claimPlayback(video: HTMLVideoElement): void {
  if (current && current !== video) current.pause();
  current = video;
}

export function releasePlayback(video: HTMLVideoElement): void {
  if (current === video) current = null;
}
