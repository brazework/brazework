"use client";
import { useState } from "react";
import { cleanBuild, signupHref } from "@/lib/front-door";

// The one thing to do: say what you built, and sign-up starts with it (?build=, lib/front-door.ts). The
// live site's white pill with its ink button (home.css .bw-ask). Without JavaScript the form still gets there.
export function StartBox({ id = "start-build", cta = "Prove your work" }: { id?: string; cta?: string }) {
  const [typed, setTyped] = useState("");
  return (
    <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="w-full max-w-[32rem]">
      <label htmlFor={id} className="sr-only">What did you build?</label>
      <div className="bw-ask">
        <input id={id} name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" onChange={(e) => setTyped(e.target.value)} placeholder="What did you build?" className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none" />
        <button type="submit" className="bw-btn shrink-0">{cta}</button>
      </div>
    </form>
  );
}
