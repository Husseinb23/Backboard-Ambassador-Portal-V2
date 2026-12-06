"use client";

import { useUI } from "@/lib/store";

export default function ShareButtons({ link }: { link: string }) {
  const { toast } = useUI();
  const copy = () => navigator.clipboard?.writeText(link).then(() => toast("Copied"), () => toast("Copy failed. Select the text manually."));
  const u = encodeURIComponent(link);
  return (
    <>
      <button className="btn" onClick={copy}>Copy</button>
      <a className="btn no-underline" style={{ color: "inherit" }} target="_blank" rel="noopener noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${u}`}>Share on LinkedIn</a>
      <a className="btn no-underline" style={{ color: "inherit" }} target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?url=${u}`}>Share on X</a>
      <button className="btn" onClick={() => {
        if (navigator.share) navigator.share({ title: "Backboard", url: link }).catch(() => {});
        else copy();
      }}>Share with friends</button>
    </>
  );
}
