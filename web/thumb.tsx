import { useEffect, useRef } from "react";
import { demo, media } from "./demo";
export function Thumb({
  id,
  at = 0,
  ready = true,
}: {
  id: string;
  at?: number;
  ready?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ready || !ref.current) return;
    const canvas = ref.current;
    const video = document.createElement("video");
    const stop = () => {
      video.onseeked = null;
      video.onloadedmetadata = null;
      video.removeAttribute("src");
      video.load();
    };
    const obs = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      obs.disconnect();
      video.muted = true;
      video.preload = "metadata";
      video.onloadedmetadata = () =>
        (video.currentTime = Math.min(at || 0.12, video.duration / 1.01));
      video.onseeked = () => {
        const s = Math.min(400 / video.videoWidth, 225 / video.videoHeight),
          w = video.videoWidth * s,
          h = video.videoHeight * s;
        canvas
          .getContext("2d")
          ?.drawImage(video, (400 - w) / 2, (225 - h) / 2, w, h);
        stop();
      };
      video.src = demo ? media.get(id) || "" : "/api/video/" + id;
    });
    obs.observe(canvas);
    return () => {
      obs.disconnect();
      stop();
    };
  }, [id, at, ready]);
  return <canvas width="400" height="225" aria-hidden ref={ref} />;
}
