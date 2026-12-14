/**
 * Plan step 7, stage 7B: the port that holds a three-tier fixture's full launch (with every player's true skills), from
 * the career worker to the match worker. The page only holds it between the career screen and the match screen and
 * hands it on with the match worker's first message; it never starts the port, so it never reads what is in it.
 */
let held: MessagePort | null = null;
/**
 * The sending end, which the career worker hands back after posting the launch into it: Firefox drops a message still
 * queued from a port whose worker has ended, so the page keeps that end (and never uses it) until the next launch.
 */
let sender: MessagePort | null = null;

export function holdLaunchPort(port: MessagePort, sendingEnd: MessagePort): void {
  held?.close();
  sender?.close();
  held = port;
  sender = sendingEnd;
}

/** The held port as a transfer list (empty when there is none), handed over once. */
export function takeLaunchPort(): MessagePort[] {
  const port = held;
  held = null;
  return port ? [port] : [];
}
