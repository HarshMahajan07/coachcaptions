export function probeVideo(file: File): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    const finish = (duration: number) => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      video.load();
      if (!Number.isFinite(duration) || duration <= 0 || width === 0 || height === 0) {
        reject(new Error("Could not read that video. Try another MP4 or MOV."));
        return;
      }
      resolve({ duration, width, height });
    };

    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration)) {
        finish(video.duration);
        return;
      }
      const onTime = () => {
        video.removeEventListener("timeupdate", onTime);
        finish(video.duration);
      };
      video.addEventListener("timeupdate", onTime);
      video.currentTime = 1e10;
    };

    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that video. Try another MP4 or MOV."));
    };

    video.src = url;
  });
}
