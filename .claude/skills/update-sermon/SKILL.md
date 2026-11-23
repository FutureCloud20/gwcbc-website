---
name: update-sermon
description: Updates the Sermons page of the God's Way Christian Baptist Church website (gwcbc-website / gwcbc.org) with this week's scheduled YouTube live-stream video, previews it, and pushes it live after approval. Use this whenever the user pastes a YouTube link (youtube.com/live/..., youtube.com/watch?v=..., or youtu.be/...) in the context of this project and says something like "update the stream," "here's this week's link," "update the sermon video," or just drops a YouTube link with little other context while working on this repo.
---

# Update Sermon Live-Stream Video

Every week the user schedules a YouTube live stream for Sunday service and sends its share link. The Sermons page (`public/sermons.html`) embeds that specific video by ID rather than YouTube's generic "currently live" embed, because the generic one shows an error box whenever nothing is actively streaming — embedding the exact scheduled video avoids that entirely (countdown before go-live, live feed during, replay after). See the project's `project-gwcbc-sermons-live-video` memory for the full background if you want it; you don't need it to run this skill.

## 1. Extract the video ID

YouTube share links carry the ID in different spots. Pull the 11-character ID from whichever form the user pasted:

- `youtube.com/live/VIDEOID?feature=share` → ID is the path segment after `/live/`
- `youtube.com/watch?v=VIDEOID` → ID is the `v` query param
- `youtu.be/VIDEOID` → ID is the path segment

Strip any trailing query string/params. If the link doesn't match one of these shapes, ask the user for a clean link rather than guessing.

## 2. Edit data/sermon.json

In `public/data/sermon.json`, update the `liveVideoId` field with the new ID:

```json
{
  "liveVideoId": "..."
}
```

This is the only file that needs to change (`sermons.html` fetches this JSON at page load — the non-technical path for this same edit is the `/admin` CMS's "Sermon Live Stream" entry, but when the user pastes a link in chat, just edit the file directly).

## 3. Preview before pushing — never skip this

This project has a standing rule: always preview and get explicit approval before pushing, since a push to `main` auto-deploys to the live site. Don't shortcut it just because this is a one-line, routine change.

Publish `public/sermons.html` and `public/data/sermon.json` to the project's existing Claude Artifact preview using the `claude-artifacts` MCP tools:

1. `get_artifact` with slug `21196a02-6d11-4cc1-aeef-a8254d46ede7` to get the current `version` (use as `base_version`).
2. `publish_files` with that `slug`, `base_version`, and `files: [{"as": "sermons.html", "path": "<absolute path to public/sermons.html>"}, {"as": "data/sermon.json", "path": "<absolute path to public/data/sermon.json>"}]`.

Tell the user the preview link (`https://claude.ai/artifact/564UTo6FXZdeSkpGDSthux`) and what changed, then wait for clear approval (e.g. "looks good," "go ahead") before touching git. If they ask for a different video or a correction, just redo steps 1–3 with the new ID — don't push a version they haven't approved.

## 4. Commit and push

Once approved:

```
git add public/data/sermon.json
git commit -m "Update sermons player to this week's scheduled stream"
git push
```

Use the commit attribution footer the session's system reminder specifies.

## 5. Verify the deploy actually landed — don't just assume it

Cloudflare's auto-deploy can fail silently (this has happened before on this project), and a push succeeding on GitHub's side says nothing about whether the live site updated. Confirm before telling the user it's done:

```
curl -s https://gwcbc.org/data/sermon.json | grep -q 'VIDEOID' && echo DEPLOYED || echo NOT_YET
```

Poll for up to ~2 minutes (e.g. a short retry loop with a few seconds between attempts). If it's still not showing after that, say so plainly and point the user at Cloudflare's dashboard (Workers & Pages → gwcbc-website → Deployments) to check for a failed build, rather than claiming success. Only report "it's live" once you've actually confirmed the new ID is being served.
