import { useEffect } from "react";
import { Instagram } from "lucide-react";

const INSTAGRAM_PROFILE_URL = "https://www.instagram.com/mits_madanapalle/";
const INSTAGRAM_HANDLE = "mits_madanapalle";
const CURATOR_FEED_ID = "68b9a853-f0ff-4369-b268-a07b146db634";
const CURATOR_SCRIPT_SRC = `https://cdn.curator.io/published/${CURATOR_FEED_ID}.js`;

const InstagramFeed = () => {
  useEffect(() => {
    const container = document.getElementById("curator-feed-default-feed-layout");
    if (!container) return;

    const existing = document.querySelector(`script[data-curator-feed="${CURATOR_FEED_ID}"]`);
    if (existing) {
      existing.remove();
    }

    const script = document.createElement("script");
    script.async = true;
    script.charset = "UTF-8";
    script.src = CURATOR_SCRIPT_SRC;
    script.dataset.curatorFeed = CURATOR_FEED_ID;

    const firstScript = document.getElementsByTagName("script")[0];
    if (firstScript?.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.body.appendChild(script);
    }

    return () => {
      script.remove();
    };
  }, []);

  return (
    <div className="flex flex-col w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <h3 className="font-display text-2xl md:text-3xl font-bold text-[#0f172a] leading-tight">
            Whats Trending <span className="text-[#b30000]">On</span>
          </h3>
        </div>

        <a
          href={INSTAGRAM_PROFILE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0f172a] shadow-xs hover:border-[#b30000] hover:text-[#b30000] transition-colors"
        >
          <Instagram className="w-3.5 h-3.5 text-[#E1306C]" /> @{INSTAGRAM_HANDLE}
        </a>
      </div>

      {/* Official Curator.io Instagram Feed Widget */}
      <div className="w-full min-h-[260px]">
        <div id="curator-feed-default-feed-layout">
          <a
            href="https://curator.io"
            target="_blank"
            rel="noopener noreferrer"
            className="crt-logo crt-tag"
          >
            Powered by Curator.io
          </a>
        </div>
      </div>
    </div>
  );
};

export default InstagramFeed;
