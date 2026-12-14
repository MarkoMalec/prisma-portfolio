"use client";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { identity } from "@/content/en";

export function Contact() {
  const [state, setState] = useState<"idle" | "pending" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setState("pending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
      });
      const data = await res.json();
      if (!res.ok || !data.accepted) {
        setMessage(data.error || "Delivery couldn’t be confirmed.");
        setState("error");
        return;
      }
      setState("sent");
      form.reset();
    } catch {
      setMessage(
        "Delivery couldn’t be confirmed. Please try again or email me directly.",
      );
      setState("error");
    }
  }
  return (
    <form
      method="post"
      action="/api/contact"
      className="inquiry"
      onSubmit={submit}
      // WebMCP declarative tool, so browser agents can send an inquiry. Spread because React's types don't know these attributes yet.
      {...{
        toolname: "send_project_inquiry",
        tooldescription:
          "Send Marko Malec a project inquiry with your name, email address and a short description of what you want to build.",
      }}
    >
      <fieldset disabled={state === "pending"}>
        <label htmlFor="name">
          Your name
          <Input
            id="name"
            required
            autoComplete="name"
            name="name"
            maxLength={100}
            pattern=".*\S.*"
            placeholder="Full name"
          />
        </label>
        <label htmlFor="email">
          Email address
          <Input
            id="email"
            required
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            placeholder="you@company.com"
          />
        </label>
        <label className="wide" htmlFor="project">
          About your project
          <Textarea
            id="project"
            name="project"
            required
            rows={3}
            minLength={10}
            maxLength={4000}
            placeholder="What would you like to build?"
          />
        </label>
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          hidden
          aria-hidden="true"
        />
      </fieldset>
      <Button className="solid" type="submit" disabled={state === "pending"}>
        {state === "pending" ? "Sending…" : "Send inquiry"} <ArrowUpRight />
      </Button>
      <output aria-live="polite">
        {state === "sent" && (
          <span className="flex items-center gap-2">
            <Check />
            Thanks. Your inquiry was sent.
          </span>
        )}
        {state === "error" && (
          <span>
            {message} <a href={"mailto:" + identity.email}>{identity.email}</a>
          </span>
        )}
      </output>
    </form>
  );
}
