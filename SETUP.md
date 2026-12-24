# Leonida Radio Live

Private player at https://leonida-radio-live.mrmangoeater.chatgpt.site

The Worker reads library.json from main and serves media only from media/. It requires a server-side Sites secret named RADIO_GITHUB_READ. Use a fine-grained GitHub token restricted to this repository with read-only Contents. Never commit a token or add it to player files. Redeploy after changing the secret. Changes to the library are read on page load. Player code changes require a separate Sites deployment.

Use audio and images you have permission to host. Example manifest shape for your own files

```json
{
  "version": 1,
  "cue": "media/tune.wav",
  "stations": [{
    "name": "My station",
    "logo": "media/cover.png",
    "tracks": [
      {"title":"Track title","artist":"Artist","kind":"Song","file":"media/song.opus","seconds":180},
      {"kind":"Station ident","file":"media/ident.wav","seconds":5},
      {"kind":"DJ banter","file":"media/dj.wav","seconds":12},
      {"kind":"Advert","file":"media/ad.wav","seconds":20}
    ]
  }]
}
```

Omit missing optional files. Use exact durations for elapsed-time tuning. Build with Node 22 or newer using node build.mjs. Source and library remain separate from the local game installation.
