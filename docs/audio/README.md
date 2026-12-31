# Game audio

[Little Brass Workshop](https://suno.com/song/6f21063c-549a-4bd7-a5fc-cefe8be9f459) is the first displayed take from one Suno v6.1 Advanced generation on December 31, 2026. The export dialog showed Premier. The native stereo WAV runs for 110 seconds. Its embedded song ID matches the selected take. No uploaded references, stems or additional generations were used. The generation credit charge was not displayed.

Six ElevenLabs Starter sound effects used the standard sound effects v2 model. The requests totaled 5.4 seconds and the account meter increased by 56 units. There were no retries or additional purchases. The generation tool returned audio without individual generation IDs.

See [prompts.json](prompts.json) for the exact prompts and settings. [manifest.json](manifest.json) records the file and decoded PCM hashes, media properties, measurements and encoder version. Original downloads and intermediate WAVs live in the project audio archive outside the site. Only the seven files under [public/audio](../../public/audio) go into the game.

## Sound design

| File | Trigger | Treatment |
| --- | --- | --- |
| workshop.mp3 | Play or resume | Beat-aligned 40-bar loop with a 335 ms overlap and quiet rhythmic echoes across short rests |
| release.wav | Screw starts moving | Shortened ratchet with a small playback speed variation |
| land.wav | Screw arrives in a tray or spare slot | A softer, lower click |
| blocked.wav | Covered screw tapped | Muted knock |
| tray.wav | Tray fills | Latch layered with the win recording |
| win.wav | Level cleared | Staggered glass chimes from one recording |
| loss.wav | Game over | Filtered wind-down layered with two pitches of the blocked knock |

The game loads enabled channels on play or preview. It keeps one decoded buffer per file, limits overlapping effects to eight, and combines near-simultaneous occurrences of the same effect. Missing audio is retried at the next unlock. The editor has no audio dependency.

## Rebuild and verify

Run from the repository root with FFmpeg and ffprobe on PATH. Point SOURCE at the archive directory containing the unmodified downloads and STAGE at a new directory.

```sh
node scripts/prepare-audio.mjs "$SOURCE" "$STAGE"
cmp docs/audio/manifest.json "$STAGE/manifest.json"
diff -qr public/audio "$STAGE/audio"
make checkall
node scripts/verify-audio.mjs
```

The music budget is 2 MiB for stereo MP3 at 48 kHz, −19 ±1 LUFS. Effects are mono 44.1 kHz PCM WAV under 160,000 bytes apiece with sample peaks between −15 and −9 dBFS. All runtime files must stay below −3 dBTP. Short impulses are padded to one 400 ms block for the loudness measurement only. The [mastering script](../../scripts/prepare-audio.mjs) contains the exact cut points, filters and gain calculations.

Two builds produced identical masters and runtime files. The encoded loop measured −19.31 LUFS and −7.81 dBTP with 0.2 dB of mono cancellation. Three browser-rendered repeats had zero drift. The seven files total 1,686,302 bytes and decoded to 34,375,084 bytes at 48 kHz. The browser check uses the local static build, muted hardware Chromium and isolated storage. Set AUDIO_CAPTURE_DIR to an existing folder to record a preview of the game mix before system output.

## Review

- Technical checks passed in Chromium with desktop and emulated touch input. Physical phone speakers and Safari remain untested.
- The source track, effects, loop transition and a recording of actual gameplay were auditioned. The owner has not reviewed the final mix.
- Provider guidance covers paid-plan use. See [Suno usage rights](https://help.suno.com/en/articles/9601665), [Suno terms](https://suno.com/terms), [ElevenLabs plans](https://elevenlabs.io/pricing) and [ElevenLabs terms](https://elevenlabs.io/terms-of-use). Final rights review and public release approval remain with the owner.
