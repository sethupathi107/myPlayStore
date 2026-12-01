import { GitBranch, ImagePlus, ListChecks, Send } from "lucide-react";

export const LIMITS = { name: 150, summary: 200, description: 2000, descriptionMin: 20, screenshots: 8, imageBytes: 5 * 1024 * 1024 };
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const PUBLISH_STEPS = [
  { id: "source", icon: GitBranch, title: "GitHub repo", text: "Paste your repository; hommer fills in the rest from GitHub." },
  { id: "details", icon: ListChecks, title: "Details", text: "Name, category, summary and description." },
  { id: "media", icon: ImagePlus, title: "Icon & screenshots", text: "A square icon and up to 8 phone screenshots." },
  { id: "review", icon: Send, title: "Review & submit", text: "Check the listing, then publish. It goes live right away." },
];
