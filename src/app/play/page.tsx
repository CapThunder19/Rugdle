import { redirect } from "next/navigation";

/** Share target for the Blink: X unfurls /play via actions.json, browsers just go to the game. */
export default function Play() {
  redirect("/");
}
