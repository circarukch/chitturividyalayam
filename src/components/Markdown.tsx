"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function Markdown({ children, lang }: { children: string; lang?: string }) {
  return (
    <div className="lesson break-words leading-relaxed" lang={lang}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
