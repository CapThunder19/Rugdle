import { ACTIONS_HEADERS } from "@/lib/actions.ts";

/** Maps rugdle URLs to their Action API, so sharing the site link on X unfurls as a playable Blink. */
export function GET() {
  return new Response(
    JSON.stringify({
      rules: [
        { pathPattern: "/play", apiPath: "/api/actions/play" },
        { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
      ],
    }),
    { headers: ACTIONS_HEADERS },
  );
}

export const OPTIONS = GET;
