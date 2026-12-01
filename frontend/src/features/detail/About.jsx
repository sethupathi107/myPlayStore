import { useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { SectionHeader } from "../../components";

const CLIP_AT = 420;
const BULLET = /^(?:[•*·▪◦-]|\d+[.)])\s+/;
const URL = /(https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])/g;

function toBlocks(text) {
  const blocks = [];
  for (const chunk of text.split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((line) => line.trim()).filter(Boolean);
    let para = null;
    let list = null;
    lines.forEach((line, i) => {
      if (BULLET.test(line)) {
        para = null;
        if (!list) blocks.push((list = { type: "ul", items: [] }));
        list.items.push(line.replace(BULLET, ""));
        return;
      }
      list = null;
      if (i === 0 && lines.length > 1 && line.length <= 64 && line.endsWith(":")) blocks.push({ type: "h", text: line.slice(0, -1) });
      else {
        if (!para) blocks.push((para = { type: "p", lines: [] }));
        para.lines.push(line);
      }
    });
  }
  return blocks;
}

function clip(text, limit) {
  const cut = text.slice(0, limit + 1).search(/\s\S*$/);
  return `${text.slice(0, cut > 0 ? cut : limit).trimEnd().replace(/[.,;:!?…]+$/, "")}…`;
}

const linkify = (text) =>
  text.split(URL).map((part, i) =>
    i % 2 ? (
      <a key={i} className="link detail-about__url" href={part} target="_blank" rel="noopener noreferrer nofollow ugc">
        {part.replace(/^https?:\/\/(www\.)?/, "")}
      </a>
    ) : (
      part
    )
  );

export function About({ app }) {
  const text = String(app.description || "").trim();
  const [expanded, setExpanded] = useState(false);
  const sectionRef = useRef(null);
  const bodyId = useId();
  if (!text) return null;
  const long = text.length > CLIP_AT + 80;
  const clipped = long && !expanded;
  const toggle = () => {
    if (expanded) sectionRef.current?.scrollIntoView({ block: "nearest" });
    setExpanded(!expanded);
  };
  return (
    <section className="detail-about" aria-labelledby="detail-about-title" ref={sectionRef}>
      <SectionHeader id="detail-about-title" title="About this app" />
      <div id={bodyId} className={`detail-about__body ${clipped ? "is-clipped" : ""}`}>
        {toBlocks(clipped ? clip(text, CLIP_AT) : text).map((block, i) =>
          block.type === "h" ? (
            <h3 key={i} className="detail-about__heading">{linkify(block.text)}</h3>
          ) : block.type === "ul" ? (
            <ul key={i} className="detail-about__list">{block.items.map((item, j) => <li key={j}>{linkify(item)}</li>)}</ul>
          ) : (
            <p key={i}>
              {block.lines.map((line, j) => (
                <span key={j}>
                  {j ? <br /> : null}
                  {linkify(line)}
                </span>
              ))}
            </p>
          )
        )}
      </div>
      {long ? (
        <button type="button" className="detail-about__toggle" aria-expanded={expanded} aria-controls={bodyId} onClick={toggle}>
          {expanded ? "Show less" : "Read more"}
          <ChevronDown size={16} aria-hidden="true" className={expanded ? "is-flipped" : ""} />
        </button>
      ) : null}
    </section>
  );
}
