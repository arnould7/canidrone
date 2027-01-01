# Reels and rule-change posts
Style approved by Arnould on 29 December 2026. English only.

Setup (about 2 minutes, set REELS_LIB to the folder used, default /home/claude/work):
- `pip install --break-system-packages kokoro-onnx soundfile` (playwright and ffmpeg are already there)
- `npm i d3-geo topojson-client`
- `kokoro-v1.0.onnx` and `voices-v1.0.bin` from github.com/thewh1teagle/kokoro-onnx, release `model-files-v1.0`

Videos: write `scripts.json` (see the examples), check with `python3 tools/reels/reel.py scripts.json out --stills`, look at the pictures, then run without `--stills` (about 2 minutes each, two in parallel).
Rule-change posts: `posts.json`, then `python3 tools/reels/post.py posts.json out` (3 pictures, Instagram and TikTok only).

Rules: say only what the page of the country says and what its official source says, re-read the same day. 20 to 35 seconds. The hook never says more than the rule. An item without `iso` shows the drawing instead of the map. Drawings: suitcase, scale, calendar, nofly, ok, card, battery.
`captions.json` is the log of what was posted: never repeat a subject within 60 days.
Every post has a short description and at most 5 hashtags in total (none in the YouTube title).

Publishing: Instagram (6b33cd3eff36e1dda22affed) and TikTok (6b33cdb3ff36e1dda22b0a19) through Buffer, organisation 6b33cbbe6477ba668b486548, at most 10 posts waiting per account. Buffer's free plan refuses automatic YouTube posts, so YouTube goes through Zernio (free for 2 accounts).
In `captions.json`, `due` is the date, `file` the video address, `youtube` is "to do" or "done".

YouTube through Zernio: account 6b33d5e0a65310f51c20dfa6. Do not use `posts_create` (it refuses the Buffer file address, which has no .mp4). Use `call_tool` with name `posts_create_post` and arguments: content (description), media_items [{"type":"video","url":<file>}], platforms [{"platform":"youtube","accountId":"6b33d5e0a65310f51c20dfa6","platformSpecificData":{"title":<yt>,"visibility":"public","madeForKids":false,"categoryId":"19"}}], scheduled_for "2027-01-06T18:00:00+01:00", timezone "Europe/Paris", external_id <id>, idempotency_key "canidrone-yt-<id>". `done` means scheduled.

TikTok (asked by Arnould on 29 December 2026): never "promotional content", so nothing about the site there. Videos: `python3 tools/reels/tiktok_cut.py scripts.json <folder>` makes `<id>-tiktok.mp4`, which stops before the page about the site; caption without canidrone.com. Keep the sound of the generator as it is.
Picture posts on TikTok go through Zernio (account 6b342b831ba91e4dc03dabe8), pictures 1 and 2 only, with a TikTok library track: `posts_create_post` with content (short title, no hashtag, under 90 characters), media_items (type image), platforms [{"platform":"tiktok","accountId":...}], tiktok_settings {"privacyLevel":"PUBLIC_TO_EVERYONE","allowComment":true,"commercialContentType":"none","contentPreviewConfirmed":true,"expressConsentGiven":true,"autoAddMusic":false,"musicSoundInfo":{"musicSoundId":<clip.id>},"description":<full caption with hashtags>}, scheduled_for, timezone, external_id, idempotency_key.
Used tracks: Sunset Lover, Petit Biscuit (news-serbia).
Picture posts on Instagram: no music, and never turned into a video.

TikTok by hand (asked by Arnould on 30 December 2026): automatic posts stayed at 0 views on the new account, so for now he posts himself from the TikTok app. Every day, send him 3 files and their captions, all at once (since 31 December 2026). `tiktok` in `captions.json` says what happened: "auto <date>" (sent by the tools), "given <date>" (sent to him), "posted <date>" (seen on the account). No `tiktok` field means it is still to be given. To make the file again: `reel.py` with a scripts file that holds only that id, then `tiktok_cut.py`.

Not scheduled yet: an entry of `captions.json` with `instagram` or `youtube` starting with "to do" is ready but was NOT sent. Make the files again from `scripts.json` or `posts.json`, read the official source again, choose a free date, schedule, then write `file` and remove `instagram`. On 30 December 2026 the session's network settings refused `uploads.buffer.com` (PUT of Buffer's `upload_asset`, the way to use when `upload_client_file` is refused). That evening, `upload_client_file` worked from a chat (files in /mnt/user-data/outputs, `sync` then `sha256sum`), and Arnould added `uploads.buffer.com` to his allowed websites: try `upload_client_file` first, then `upload_asset`.

On 1 January 2027, from the scheduled task, `upload_client_file` was refused ("this app can't send files") and `upload_asset` with `file` then a curl PUT worked. WebFetch opens only addresses that a web search has returned in the same session: search first (official domain), then open.
