// Site settings: the Course Back contract the site reads, the name it introduces itself with, and the repository.
//
// CONTRACT is the deployed Course Back contract on GenLayer Studio (chain 61999, GenVM v0.4). NEXT_PUBLIC_CONTRACT
// overrides it for a deploy that points at another one.

export const CONTRACT = "0xBF5C6005482cF188A7B12e13d1106BE1d3C5C8D0";

export const SITE_NAME = "Course Back";
export const SITE_TAGLINE = "Explain it in your own words. Get your deposit back, and the reward.";
export const SITE_LINE =
  "A sponsor puts up a reward per seat. A learner takes a seat with a small deposit and writes, in any language, an explanation of the course's question. GenLayer's validators read it against the sponsor's key ideas: cover them all and the deposit comes back with the reward.";

const builtFrom =
  process.env.NEXT_PUBLIC_VERCEL_GIT_PROVIDER === "github" && process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER && process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG
    ? `https://github.com/${process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER}/${process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG}`
    : "";
export const REPO_URL: string = process.env.NEXT_PUBLIC_REPO_URL || builtFrom || "https://github.com/hossein6191/course-back";

/** The contract in use: the deploy's environment first, then the committed address. */
export const contractAddress = (): string => (process.env.NEXT_PUBLIC_CONTRACT || CONTRACT).trim();
