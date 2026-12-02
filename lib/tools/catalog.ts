export type ToolCategory = "Video" | "Audio" | "Image" | "Capture" | "Captions";
export type ToolKind = "convert" | "record" | "editor" | "speech" | "translate";
export type ToolInput = "video" | "many" | "audio" | "image" | "gif" | "pair-audio" | "pair-image";

export interface StudioTool {
  slug: string;
  name: string;
  summary: string;
  category: ToolCategory;
  kind: ToolKind;
  capture?: "screen" | "camera" | "audio";
  input?: ToolInput;
}

export const TOOLS: StudioTool[] = [
  { slug: "add-subtitles", name: "Add subtitles", summary: "Auto-caption, import an SRT, or fix the words.", category: "Captions", kind: "editor" },
  { slug: "translate", name: "Translate text", summary: "Translate a line with this browser's on-device translator, when it has one.", category: "Captions", kind: "translate" },
  { slug: "compress", name: "Compress", summary: "Smaller file, same picture.", category: "Video", kind: "convert" },
  { slug: "resize", name: "Resize", summary: "Reel, square, or landscape.", category: "Video", kind: "convert" },
  { slug: "crop", name: "Crop", summary: "Cut to 9:16, 1:1, or 16:9.", category: "Video", kind: "convert" },
  { slug: "rotate", name: "Rotate", summary: "Turn the frame 90, 180, or 270 degrees.", category: "Video", kind: "convert" },
  { slug: "flip", name: "Flip", summary: "Mirror the picture sideways or upside down.", category: "Video", kind: "convert" },
  { slug: "mute", name: "Mute", summary: "Drop the soundtrack.", category: "Video", kind: "convert" },
  { slug: "trim", name: "Trim", summary: "Keep only the part you want.", category: "Video", kind: "convert" },
  { slug: "split", name: "Split", summary: "Cut the clip into two files at one timestamp.", category: "Video", kind: "convert" },
  { slug: "merge", name: "Merge", summary: "Join videos and stills, in the order you add them.", category: "Video", kind: "convert", input: "many" },
  { slug: "loop", name: "Loop", summary: "Repeat the clip two to six times.", category: "Video", kind: "convert" },
  { slug: "reverse", name: "Reverse", summary: "Play the picture and sound backward. Clips under 20 seconds.", category: "Video", kind: "convert" },
  { slug: "speed", name: "Speed", summary: "Slow it down or speed it up.", category: "Video", kind: "convert" },
  { slug: "stop-motion", name: "Stop motion", summary: "Keep every few frames so the motion steps.", category: "Video", kind: "convert" },
  { slug: "convert", name: "Convert video", summary: "Save as MP4, MOV, or WebM.", category: "Video", kind: "convert" },
  { slug: "filter", name: "Filter", summary: "Grayscale, vivid, warm, cool, vintage, or fade.", category: "Video", kind: "convert" },
  { slug: "adjust", name: "Adjust", summary: "Brightness, contrast, saturation, and a vignette.", category: "Video", kind: "convert" },
  { slug: "add-text", name: "Add text", summary: "Burn a line of text into the frame.", category: "Video", kind: "convert" },
  { slug: "add-emoji", name: "Add emoji", summary: "Stamp an emoji on the picture.", category: "Video", kind: "convert" },
  { slug: "add-shape", name: "Add shape", summary: "Place a circle, box, or arrow on the frame.", category: "Video", kind: "convert" },
  { slug: "add-image", name: "Add image", summary: "Lay a logo or photo on top of the video.", category: "Video", kind: "convert", input: "pair-image" },
  { slug: "add-audio", name: "Add audio", summary: "Replace the soundtrack with another file.", category: "Video", kind: "convert", input: "pair-audio" },
  { slug: "volume", name: "Volume", summary: "Change loudness and fade the ends.", category: "Video", kind: "convert" },
  { slug: "gif-maker", name: "GIF maker", summary: "Turn a short clip into an animated GIF.", category: "Video", kind: "convert" },
  { slug: "slideshow", name: "Slideshow", summary: "Turn photos into a video, one still at a time.", category: "Video", kind: "convert", input: "many" },
  { slug: "extract-audio", name: "Extract audio", summary: "Pull the soundtrack out as WAV.", category: "Audio", kind: "convert", input: "audio" },
  { slug: "cut-audio", name: "Cut audio", summary: "Keep a slice of the soundtrack as WAV.", category: "Audio", kind: "convert", input: "audio" },
  { slug: "merge-audio", name: "Merge audio", summary: "Join audio files into one WAV.", category: "Audio", kind: "convert", input: "many" },
  { slug: "audio-convert", name: "Convert audio", summary: "Save the sound as WAV, plus Ogg, MP3, or FLAC when this browser can encode them.", category: "Audio", kind: "convert", input: "audio" },
  { slug: "text-to-speech", name: "Text to speech", summary: "Speak a line with this computer's voice.", category: "Audio", kind: "speech" },
  { slug: "meme", name: "Meme maker", summary: "Top and bottom caption on a still image.", category: "Image", kind: "convert", input: "image" },
  { slug: "image-convert", name: "Convert image", summary: "Save a picture as PNG, JPEG, WebP, BMP, or SVG.", category: "Image", kind: "convert", input: "image" },
  { slug: "dpi", name: "DPI", summary: "Set the print density on a PNG or JPEG.", category: "Image", kind: "convert", input: "image" },
  { slug: "gif-editor", name: "GIF editor", summary: "Trim, speed, or resize an animated GIF.", category: "Image", kind: "convert", input: "gif" },
  { slug: "screen-recorder", name: "Screen recorder", summary: "Record a tab, window, or the whole screen.", category: "Capture", kind: "record", capture: "screen" },
  { slug: "presentation-recorder", name: "Presentation recorder", summary: "Record the tab that has your slides.", category: "Capture", kind: "record", capture: "screen" },
  { slug: "camera-recorder", name: "Camera recorder", summary: "Record from the camera and mic.", category: "Capture", kind: "record", capture: "camera" },
  { slug: "audio-recorder", name: "Audio recorder", summary: "Record a voice memo.", category: "Capture", kind: "record", capture: "audio" },
];

export const CATEGORIES: Array<ToolCategory | "All"> = ["All", "Video", "Audio", "Image", "Capture", "Captions"];

export function toolBySlug(slug: string): StudioTool | undefined {
  return TOOLS.find((tool) => tool.slug === slug);
}
