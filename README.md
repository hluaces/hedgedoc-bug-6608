# HedgeDoc reconnect data loss

After a short connection drop, the editor keeps accepting input and keeps reporting ONLINE,
but nothing it sends ever reaches the server again. The text stays on screen, so there is no
sign anything is wrong until the page is reloaded, at which point everything is lost.

Reproduces on 1.12.0 and 1.10.8.

Two connections to the note are needed. With a single editor you get a different and much
milder (albeit not un-problematic) result.

## Requirements

Docker and Node.

## Run

```
docker compose up -d
node netblip.js
```

Give HedgeDoc about 30 seconds to start.

`netblip.js` is a small TCP proxy. Its cut mode keeps the TCP connection open and throws the
bytes away, which is what a flaky link looks like to the browser. Closing the socket cleanly
does not work here: HedgeDoc sees that immediately and makes the editor read only, so there
is never anything unsent.

Open three windows:

```
Alice   http://127.0.0.1:3011/blip-demo    through the proxy
Bob     http://127.0.0.1:3010/blip-demo    direct, stays online
Panel   http://127.0.0.1:3012/             cut and restore buttons
```

Use a fresh note name on each run. HedgeDoc only puts you straight into the editor when the
note is empty, so a second pass over `blip-demo` opens in view mode and you cannot type.

## Steps

1. In Alice, type `Line one from Alice`. Wait a few seconds. The badge shows `1 ONLINE`.
2. Open Bob. He should see the line. Do not type in him, he is only there to keep the note
   open.
3. Panel: **Cut Alice's network**.
4. Within a few seconds, type `This paragraph will be lost` in Alice. The badge still says
   ONLINE and the editor still accepts input.
5. Wait about 30 seconds. The badge changes to OFFLINE and the editor goes read only.
6. Panel: **Restore**. Wait about 40 seconds. The badge goes back to ONLINE and the editor
   is writable again.
7. Type `Typed after recovery` in Alice. The network is fine now and everything looks right.
8. `curl http://127.0.0.1:3010/blip-demo/download`
9. Reload Alice.

## Result

At step 7 Alice's editor holds three lines:

```
Typed after recovery
This paragraph will be lost
Line one from Alice
```

At step 8 the server returns one:

```
Line one from Alice
```

Bob shows the same single line. After the reload at step 9, so does Alice.

Step 7 is the part worth looking at. This is not a few seconds of edits lost during the
outage. Once reconnected the client never sends anything again for the life of the page,
while reporting ONLINE and accepting input the whole time.

## Why two windows

With one editor the server drops the note from memory while the client is away, then
recreates it from the database.That loses the text typed during the outage, visibly,
but it also resets the client to a clean state so it saves normally afterwards.

A second connection keeps the note in memory. The revisions still agree when the first client
comes back and it ends up holding an unsent operation with nothing left to clear it.

The second window does not need to type and does not need to be another person. Any
incognito open tab will do (or maybe a regular tab as well).

## Other versions

Change the image tag in `docker-compose.yml`. Tested with 1.12.0 and 1.10.8.
