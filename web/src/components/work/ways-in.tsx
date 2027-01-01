"use client";
import { Bookmark, ChevronDown, Smartphone } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { BrandLogo } from "@/components/brand-logos";
import "./ways-in.css";

/** Ways work gets here from where they already are. Only ones that work today: GitHub and AI tools leave drafts, the browser
 *  button and an Android phone's Share menu fill the box. Nothing is saved without a press. */
export function WaysIn() {
  const btn = useRef<HTMLAnchorElement>(null);
  // Set here because React refuses to write a javascript: address. It opens this page with the address and title in the box, and reads nothing else.
  useEffect(() => { btn.current?.setAttribute("href", `javascript:void(open(${JSON.stringify(`${window.location.origin}/projects?link=`)}+encodeURIComponent(location.href)+"&add="+encodeURIComponent((getSelection()+"").trim()||document.title)))`); }, []);
  return (
    <details className="wi">
      <summary>Send work here from where you do it <ChevronDown aria-hidden="true" /></summary>
      <ul>
        <li className="pane"><BrandLogo mark="github" className="size-6" /><h3>GitHub</h3><p>Merged work arrives as a draft. You keep it with one press.</p><Link href="/settings/tools">Connect it</Link></li>
        <li className="pane"><BrandLogo mark="claude" className="size-6" /><h3>Claude, Cursor, Codex</h3><p>Say &ldquo;log this on Brazework&rdquo; where you&apos;re working. It asks before it adds anything.</p><Link href="/settings/tools">Connect it</Link></li>
        <li className="pane"><Bookmark aria-hidden="true" /><h3>Any web page</h3><p>Drag this to your bookmarks bar. Press it on a page and that page is in your box.</p><a ref={btn} className="wi-mark" draggable onClick={(e) => e.preventDefault()}>Log on Brazework</a></li>
        <li className="pane"><Smartphone aria-hidden="true" /><h3>Your phone</h3><p>On Android, add Brazework to your home screen and it&apos;s in the Share menu. An iPhone can add it too, but Apple keeps its Share menu for App Store apps.</p></li>
      </ul>
    </details>
  );
}
