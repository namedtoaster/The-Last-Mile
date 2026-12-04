# Walking flows on Android: the traps

Measured on a real Expo app in November and December 2026 (an Android emulator, a
release build with the test seed compiled in), except where a line says
otherwise. Each one ruins a walk quietly: the run finishes, and the pictures are
wrong or missing. The capture traps in `references/capture-traps.md` (screen
atlas) apply too, since a walk still starts from a seed link.

## Before the first walk

**Walk a release build, not a development build.** A development build shows its
own overlays (a debugger warning toast, a dev menu hint) that differ between runs
and show up as changes on every screen. A release build made with the test seam
switched on (`EXPO_PUBLIC_E2E=1` or the stack's equivalent) has none of them and
starts in a fraction of the time. Build the store binary again without the seam.

**Point the capture build at a local server, never production.** The walks seed a
demo account and tap through real actions. On Android, a release build talking to
`http://localhost` through `adb reverse` needs cleartext traffic allowed for that
build only; put the manifest back afterwards, whatever happens.

**Turn the emulator's animations off** (Developer options, or
`adb shell settings put global window_animation_scale 0`, and the same for
`transition_animation_scale` and `animator_duration_scale`). Put them back to 1
afterwards.

**Capture on the same device every time.** A different screen size cannot be
compared; the script reports it as a size change rather than painting the whole
screen red, and the version is no use for Changes.

## While walking

**Have the device to yourself for the whole walk (2026-12-04, observed).** A lock
taken per command (the recorder's `--lock`) stops two sessions' commands landing
at once. It does not stop another session bringing its own app forward between
two steps, and a walk run that way photographed the other session's app and
filed it under the walk's first step. If other sessions share the emulator, hold
the lock for the whole run, `flock -o <lock file> node ...`, and then do NOT also
pass `--lock` with the same file, or the recorder waits on itself forever (seen as
`spawnSync flock ETIMEDOUT` on every step).

**`uiautomator` cannot read a screen that never goes idle.** Anything that keeps
animating makes `uiautomator dump` fail with "could not get idle state", about
five times in six on one home screen, even with animations off. Maestro's
`hierarchy` command reads it every time (about 7 seconds), so pass `--maestro
<path>` when a walk keeps saying "never saw" on a screen that is plainly there.

**A swipe that starts on a text box does not scroll.** A screen that is a column
of editable fields took a centre swipe as a touch on the field. The recorder
scrolls down the right edge for this reason; keep a right hand margin free of
inputs or the walk stalls there.

**Sheets decided on mount beat the seed link.** A sign in ask or a one time sheet
can be decided the moment the first screen mounts, before the seed link lands, so
the launch the seed happened on shows the previous state. The recorder seeds,
then cold starts again before step one. A hand rolled capture script needs the
same: one app showed a stale card in every capture until a force stop and
relaunch followed the seed.

**Seed every derived number, not only the rows.** A streak computed from a
separate activity table read 1 when only the meals were seeded. A demo seed has
to write whatever the screen actually reads.

**Labels change between OS versions.** A walk written for Android's Settings tapped
"Display", and the row on that emulator was "Display & touch". Prefer test ids
(`{ id }`) in the app's own walks; use `{ textStarts }` when only a label exists.

## Reading the result

**A stopped walk is a finding, not a flake to hide.** The recorder writes where
each walk stopped and why into `walk.json`, and the page shows the steps it could
not reach as "Not reached in this version". If the path really moved, the walk
is out of date: fix the walk. If the button really disappeared, that is a bug the
history just caught.
